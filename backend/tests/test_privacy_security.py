"""Personal numbers never reach the model, content never reaches the logs, hostile files fail."""

import json
import logging

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.pipeline.segment import segment_pages
from app.trust.pii import Masker, MaskingProvider
from tests import files, pages
from tests.conftest import make_settings

PRIVATE = [
    "1234 5678 9012",
    "ABCDE1234F",
    "98765 43210",
    "name@example.com",
    "123456789012345",
]
TEXT = (
    f"Aadhaar {PRIVATE[0]}, PAN {PRIVATE[1]}, call {PRIVATE[2]} or write {PRIVATE[3]}. "
    f"Account {PRIVATE[4]}. Pay Rs. 2,50,000 by 31/03/2027 for 2026-27."
)


def test_each_kind_of_personal_detail_is_replaced_and_restored():
    masker = Masker()

    masked = masker.mask(TEXT)

    for value in PRIVATE:
        assert value not in masked
    assert "[AADHAAR_1]" in masked and "[PAN_1]" in masked and "[PHONE_1]" in masked
    assert "Rs. 2,50,000 by 31/03/2027 for 2026-27." in masked
    assert masker.unmask(masked) == TEXT


@pytest.mark.parametrize(
    "text",
    [
        "Rs. 123456789 and ₹ 9876543210",
        "Notice EX/2026/000123, 10,00,00,000 rupees",
        "[p1-s12] 60% of 2027",
    ],
)
def test_amounts_dates_and_references_are_left_alone(text):
    assert Masker().mask(text) == text


def test_indian_digits_are_hidden_too_and_repeats_share_a_token():
    masker = Masker()

    masked = masker.mask("ಕರೆ ೯೮೭೬೫೪೩೨೧೦. ಮತ್ತೆ ೯೮೭೬೫೪೩೨೧೦.")

    assert masked.count("[PHONE_1]") == 2
    assert "೯೮೭" in masker.unmask(masked)


class Echo:
    """Stands in for the model and remembers what it was sent."""

    def __init__(self):
        self.sent = ""

    def generate_json(self, *, system, prompt, schema):
        self.sent, self.system = prompt, system
        return json.dumps({"echo": prompt})

    def stream_text(self, *, system, prompt):
        self.sent = prompt
        for index in range(0, len(prompt), 3):  # tokens split across pieces
            yield prompt[index : index + 3]


def test_the_model_sees_tokens_and_the_reader_sees_the_details():
    inner = Echo()
    provider = MaskingProvider(inner)

    reply = provider.generate_json(system="s", prompt=TEXT, schema={})

    assert PRIVATE[0] not in inner.sent and "[PHONE_1]" in inner.system
    assert json.loads(reply)["echo"] == TEXT
    pieces = list(provider.stream_text(system="s", prompt=TEXT))
    assert "".join(pieces) == TEXT
    assert not any("_1]" in piece for piece in pieces)


def ask_body(**extra):
    segments = [s.model_dump(by_alias=True) for s in segment_pages([(1, TEXT)])]
    return {"segments": segments, "question": f"Is {PRIVATE[2]} right?", "lang": "en", **extra}


@pytest.mark.parametrize(("extra", "hidden"), [({}, True), ({"maskPersonal": False}, False)])
def test_hiding_is_on_by_default_and_can_be_turned_off(extra, hidden):
    app = create_app(make_settings())
    app.state.llm = model = Echo()

    TestClient(app).post("/api/ask", json=ask_body(**extra))

    assert (PRIVATE[2] not in model.sent) is hidden


def test_no_endpoint_logs_what_it_was_given(caplog, tmp_path):
    app = create_app(make_settings(feedback_file=tmp_path / "f.jsonl", rate_limit="100/minute"))
    app.state.llm = Echo()
    client = TestClient(app)
    secret = "Lakshmi owes 998877665544"
    segment = {"id": "p1-s1", "page": 1, "text": secret}

    with caplog.at_level(logging.DEBUG, logger="bridgeai"):
        client.post("/api/extract/text", json={"text": secret})
        client.post("/api/extract", files=[("files", ("lakshmi.txt", secret.encode()))])
        client.post("/api/extract", files=[("files", ("lakshmi.pdf", pages.text_pdf(secret)))])
        client.post("/api/analyze", json={"pages": [{"number": 1, "text": secret}], "lang": "en"})
        client.post("/api/ask", json={"segments": [segment], "question": secret, "lang": "en"})
        client.post("/api/translate", json={"analysis": {"bad": secret}, "target": "kn"})
        client.post(
            "/api/feedback",
            json={"rating": 1, "comment": secret, "step": "other", "lang": "en"},
        )
        client.get(f"/api/{secret}")

    logged = "\n".join(r.getMessage() for r in caplog.records if r.name.startswith("bridgeai"))
    assert logged.count("request id=") == 8
    assert "998877665544" not in logged
    assert "lakshmi" not in logged.lower()


def test_every_reply_carries_security_headers(client):
    for response in [client.get("/api/health"), client.get("/api/nope")]:
        assert response.headers["x-content-type-options"] == "nosniff"
        assert response.headers["x-frame-options"] == "DENY"
        assert response.headers["cache-control"] == "no-store"
        assert "default-src 'none'" in response.headers["content-security-policy"]


def test_interactive_api_docs_are_off(client):
    assert client.get("/docs").status_code == 404


def upload(client, data: bytes, name: str):
    return client.post("/api/extract", files=[("files", (name, data))])


@pytest.mark.parametrize(
    ("data", "name", "code"),
    [
        (b"%PDF-1.7\n" + files.EXE, "a.pdf", "CORRUPT_FILE"),
        (b"\xff\xd8\xff" + b"%PDF-1.7", "a.jpg", "CORRUPT_FILE"),
        (b"PK\x03\x04" + files.EXE, "a.docx", "CORRUPT_FILE"),
        (b"\x7fELF\x02\x01", "a.txt", "UNSUPPORTED_TYPE"),
        (files.pdf(pages=500), "a.pdf", "TOO_MANY_PAGES"),
    ],
)
def test_disguised_and_oversized_files_are_refused(client, data, name, code):
    assert upload(client, data, name).json()["error"]["code"] == code


def test_a_word_file_cannot_expand_entities(client):
    bomb = (
        '<?xml version="1.0"?><!DOCTYPE d [<!ENTITY a "aaaaaaaaaa">'
        '<!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">]>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        "<w:body><w:p><w:r><w:t>&b;</w:t></w:r></w:p></w:body></w:document>"
    )
    document = files.zip_with("word/document.xml", content=bomb.encode())

    response = upload(client, document, "a.docx")

    assert "aaaaaaaaaaaa" not in response.text
