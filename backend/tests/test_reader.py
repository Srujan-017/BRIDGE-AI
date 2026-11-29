"""Reading files into pages, with a stand-in for Tesseract."""

import base64
import json
from io import BytesIO

import numpy as np
import pytesseract
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.main import create_app
from app.pipeline import ocr
from app.pipeline.preprocess import estimate_skew, rotate
from app.pipeline.segment import segment_pages
from app.schemas import UncertainWord
from tests import pages
from tests.conftest import make_settings

TEXT_PAGE = pages.text_pdf(*pages.LINES)


class FakeOcr:
    def __init__(self, monkeypatch):
        self.calls: list[str] = []  # the languages of each OCR run
        self.result = ocr.OcrText("Read by OCR.", 96.0)
        self.orientation = ocr.Orientation(0, "Latin")
        monkeypatch.setattr(ocr, "available_ocr_languages", lambda _: ("eng", "hin", "kan"))
        monkeypatch.setattr(ocr, "detect_orientation", lambda *_: self.orientation)
        monkeypatch.setattr(ocr, "run_ocr", self._run)

    def _run(self, image, languages, settings):
        self.calls.append(languages)
        if isinstance(self.result, Exception):
            raise self.result
        return self.result


@pytest.fixture
def fake(monkeypatch):
    return FakeOcr(monkeypatch)


def send(client, content: bytes, name: str = "a.pdf", **kwargs):
    return client.post("/api/extract", files=[("files", (name, content))], **kwargs)


def codes(page) -> list[str]:
    return [warning["code"] for warning in page["warnings"]]


def test_a_digital_pdf_never_uses_ocr(client, fake):
    body = send(client, pages.join_pdfs(TEXT_PAGE, TEXT_PAGE)).json()

    assert fake.calls == []
    assert body["sourceType"] == "pdf_text"
    assert [p["method"] for p in body["pages"]] == ["text_layer", "text_layer"]
    assert "before the stated deadline." in body["pages"][0]["text"]
    assert body["detectedLanguage"] == "en"


def test_a_mixed_pdf_reads_only_its_picture_pages_with_ocr(client, fake):
    document = pages.join_pdfs(TEXT_PAGE, pages.scanned_pdf(), TEXT_PAGE)

    body = send(client, document).json()

    assert [p["method"] for p in body["pages"]] == ["text_layer", "ocr", "text_layer"]
    assert body["pages"][1]["text"] == "Read by OCR."
    assert fake.calls == ["eng"]
    assert body["sourceType"] == "mixed"


def test_a_short_digital_page_is_not_mistaken_for_a_scan(client, fake):
    body = send(client, pages.text_pdf("Signature")).json()

    assert fake.calls == []
    assert body["pages"][0]["text"] == "Signature"


def test_scanned_pages_come_with_a_preview(client, fake):
    page = send(client, pages.scanned_pdf()).json()["pages"][0]

    assert page["preview"].startswith("data:image/jpeg;base64,")
    picture = Image.open(BytesIO(base64.b64decode(page["preview"].split(",")[1])))
    assert max(picture.size) <= 1100
    assert page["confidence"] == 96.0


@pytest.mark.parametrize(
    ("image", "code"),
    [
        (pages.blurred(), "BLURRY"),
        (pages.picture(paper=70), "TOO_DARK"),
        (pages.picture(size=(700, 900), font_size=20), "LOW_RES"),
    ],
)
def test_poor_photos_ask_to_be_retaken(client, fake, image, code):
    page = send(client, pages.encode(image), "a.jpg").json()["pages"][0]

    assert code in codes(page)


def test_a_good_photo_has_no_warnings(client, fake):
    page = send(client, pages.encode(pages.picture()), "a.jpg").json()["pages"][0]

    assert codes(page) == []


def test_doubtful_reading_is_flagged_with_the_words(client, fake):
    fake.result = ocr.OcrText("Pay now", 41.0, [UncertainWord(start=0, end=3, confidence=30)])

    page = send(client, pages.encode(pages.picture()), "a.jpg").json()["pages"][0]

    assert codes(page) == ["LOW_CONFIDENCE"]
    assert page["uncertainWords"] == [{"start": 0, "end": 3, "confidence": 30.0}]


@pytest.mark.parametrize(
    ("result", "code"),
    [
        (ocr.OcrText("", None), "NO_TEXT"),
        (pytesseract.TesseractError(1, "boom"), "OCR_FAILED"),
        (RuntimeError("timeout"), "OCR_FAILED"),
    ],
)
def test_pages_that_cannot_be_read_say_so_without_failing(client, fake, result, code):
    fake.result = result

    response = send(client, pages.encode(pages.picture()), "a.jpg")

    assert response.status_code == 200
    assert codes(response.json()["pages"][0]) == [code]


def test_without_tesseract_the_page_is_left_for_typing(client, monkeypatch):
    monkeypatch.setattr(ocr, "available_ocr_languages", lambda _: ())

    page = send(client, pages.encode(pages.picture()), "a.jpg").json()["pages"][0]

    assert codes(page) == ["OCR_UNAVAILABLE"]
    assert page["text"] == ""
    assert page["preview"]


@pytest.mark.parametrize(
    ("script", "chosen", "languages"),
    [
        ("Kannada", None, "kan+eng"),
        ("Devanagari", None, "hin+eng"),
        ("Latin", None, "eng"),
        (None, None, "eng+kan+hin"),
        ("Latin", "kn", "kan+eng"),  # the person's choice wins
        ("Kannada", "en", "eng"),
    ],
)
def test_ocr_language_choice(client, fake, script, chosen, languages):
    fake.orientation = ocr.Orientation(0, script)
    data = {"docLanguage": chosen} if chosen else {}

    send(client, pages.encode(pages.picture()), "a.jpg", data=data)

    assert fake.calls == [languages]


def test_word_documents_keep_their_order_and_tables(client, fake):
    body = send(client, pages.word_document(), "a.docx").json()

    assert body["sourceType"] == "docx"
    assert body["pages"][0]["text"] == (
        "Fee notice\nItem | Amount\nTuition | Rs. 500\nPay at the office."
    )
    assert fake.calls == []


def test_progress_is_streamed_before_the_result(client, fake):
    response = send(
        client,
        pages.join_pdfs(TEXT_PAGE, pages.scanned_pdf()),
        headers={"Accept": "application/x-ndjson"},
    )

    events = [json.loads(line) for line in response.text.splitlines()]
    assert response.headers["content-type"].startswith("application/x-ndjson")
    assert [(e["type"], e.get("stage"), e.get("page"), e.get("total")) for e in events[:-1]] == [
        ("progress", "reading", 1, 2),
        ("progress", "reading", 2, 2),
        ("progress", "ocr", 2, 2),
    ]
    assert events[-1]["type"] == "result"
    assert len(events[-1]["result"]["pages"]) == 2


def test_a_failure_while_streaming_arrives_as_an_event(fake):
    client = TestClient(create_app(make_settings(max_chars=20)))

    response = send(client, TEXT_PAGE, headers={"Accept": "application/x-ndjson"})

    last = json.loads(response.text.splitlines()[-1])
    assert (last["type"], last["error"]["code"]) == ("error", "TEXT_TOO_LONG")


def test_a_bad_file_is_an_ordinary_error_even_when_streaming_was_asked_for(client, fake):
    response = send(client, b"MZ\x00", headers={"Accept": "application/x-ndjson"})

    assert response.status_code == 415
    assert response.json()["error"]["code"] == "UNSUPPORTED_TYPE"


def test_words_are_put_back_into_lines_with_offsets():
    data = {
        "text": ["", "Pay", "Rs.", "500", "today", "Thanks"],
        "conf": [-1, 95, 40, 95, 55, 95],
        "block_num": [1, 1, 1, 1, 1, 2],
        "par_num": [1, 1, 1, 1, 1, 1],
        "line_num": [0, 1, 1, 1, 2, 1],
    }

    result = ocr.assemble(data, threshold=70)

    assert result.text == "Pay Rs. 500\ntoday\n\nThanks"
    assert [result.text[w.start : w.end] for w in result.uncertain_words] == ["Rs.", "today"]
    assert 70 < result.confidence < 90


@pytest.mark.parametrize("tilt", [-6.0, -2.0, 0.0, 3.0, 7.0])
def test_tilted_pages_are_straightened(tilt):
    gray = np.asarray(pages.picture().convert("L"))

    assert estimate_skew(rotate(gray, tilt)) == pytest.approx(-tilt, abs=0.6)


def test_edited_text_gets_new_segments():
    before = segment_pages([(1, "Pay the fee. Bring the form.")])
    after = segment_pages([(1, "Pay the fee today.\nBring the form. Sign it.")])

    assert [s.id for s in before] == ["p1-s1", "p1-s2"]
    assert [s.text for s in after] == ["Pay the fee today.", "Bring the form.", "Sign it."]
