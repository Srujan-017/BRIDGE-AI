"""End-to-end reading with a real Tesseract, in English, Kannada and Hindi.

Runs in the Docker image (see CI). Skipped elsewhere, unless REQUIRE_OCR is set, in
which case anything missing is a failure.
"""

import os
from difflib import SequenceMatcher
from pathlib import Path

import pytest
from PIL import features

from app.pipeline.ocr import available_ocr_languages
from tests import pages

pytestmark = pytest.mark.ocr

REQUIRED = bool(os.environ.get("REQUIRE_OCR"))
FONTS = Path("/usr/share/fonts/truetype/noto")

TEXTS = {
    "en": (None, pages.LINES),
    "kn": (
        FONTS / "NotoSansKannada-Regular.ttf",
        ["ರೈತರು ಅರ್ಜಿಯನ್ನು ಕೃಷಿ ಕಚೇರಿಗೆ ಸಲ್ಲಿಸಬೇಕು.", "ಅಗತ್ಯ ದಾಖಲೆಗಳನ್ನು ಲಗತ್ತಿಸಿ."],
    ),
    "hi": (
        FONTS / "NotoSansDevanagari-Regular.ttf",
        ["सभी आवेदक अपना फ़ॉर्म कार्यालय में जमा करें।", "आवश्यक दस्तावेज़ साथ लगाएँ।"],
    ),
}


def need(condition: bool, what: str) -> None:
    if not condition:
        if REQUIRED:
            pytest.fail(f"missing: {what}")
        pytest.skip(f"missing: {what}")


def page_for(lang: str):
    font, lines = TEXTS[lang]
    need({"eng", "kan", "hin"} <= set(available_ocr_languages()), "Tesseract languages")
    if font:
        need(font.exists(), f"font {font.name}")
        need(features.check("raqm"), "complex text shaping (libfribidi)")
    return pages.picture(lines, font=str(font) if font else None), lines


def similarity(found: str, lines: list[str]) -> float:
    expected = " ".join(lines * 4)
    return SequenceMatcher(None, " ".join(found.split()), expected, autojunk=False).ratio()


def read(client, image, data: dict | None = None) -> dict:
    response = client.post(
        "/api/extract", files=[("files", ("a.jpg", pages.encode(image)))], data=data or {}
    )
    assert response.status_code == 200, response.text
    return response.json()


def report(name: str, score: float) -> None:
    # Shown on the GitHub run page
    print(f"\n::notice title=OCR accuracy::{name}: {score:.1%}")


@pytest.mark.parametrize("lang", ["en", "kn", "hi"])
def test_reads_a_page_and_detects_its_language(client, lang):
    image, lines = page_for(lang)

    body = read(client, image)

    score = similarity(body["pages"][0]["text"], lines)
    report(lang, score)
    assert score > 0.85, body["pages"][0]["text"][:200]
    assert body["detectedLanguage"] == lang


@pytest.mark.parametrize("turn", [90, 180, 270])
def test_turned_pages_are_stood_up(client, turn):
    image, lines = page_for("en")

    body = read(client, image.rotate(turn, expand=True, fillcolor="white"))

    score = similarity(body["pages"][0]["text"], lines)
    report(f"turned {turn}", score)
    assert score > 0.85, body["pages"][0]["text"][:200]


def test_tilted_and_shadowed_photo(client):
    image, lines = page_for("en")
    tilted = image.rotate(4, expand=True, fillcolor="white")
    shade = tilted.copy()
    width, height = shade.size
    for x in range(0, width, 20):
        factor = 1.0 - 0.5 * x / width
        box = (x, 0, min(x + 20, width), height)
        shade.paste(shade.crop(box).point(lambda v, f=factor: int(v * f)), box)

    body = read(client, shade)

    score = similarity(body["pages"][0]["text"], lines)
    report("tilted and shadowed", score)
    assert score > 0.8, body["pages"][0]["text"][:200]


def test_a_scanned_pdf_is_read(client):
    image, lines = page_for("en")

    response = client.post("/api/extract", files=[("files", ("a.pdf", pages.scanned_pdf(image)))])

    page = response.json()["pages"][0]
    score = similarity(page["text"], lines)
    report("scanned PDF", score)
    assert page["method"] == "ocr"
    assert score > 0.85, page["text"][:200]
