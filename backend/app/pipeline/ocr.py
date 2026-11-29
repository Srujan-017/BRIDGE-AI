"""Tesseract: which languages exist, which way up a page is, and what it says.

pytesseract hands pictures to Tesseract through temporary files, which it deletes after
each call.
"""

import shutil
import subprocess
import unicodedata
from dataclasses import dataclass, field
from functools import lru_cache

import pytesseract
from PIL import Image

from app.config import Settings
from app.schemas import Lang, UncertainWord

_TIMEOUT_SECONDS = 60
_LANG_CODES: dict[Lang, str] = {"en": "eng", "kn": "kan", "hi": "hin"}
# Official documents mix English into Kannada and Hindi, so keep English alongside
_SCRIPT_LANGS = {"Kannada": ["kan", "eng"], "Devanagari": ["hin", "eng"], "Latin": ["eng"]}
_MIN_ORIENTATION_CONFIDENCE = 2.0


@dataclass(frozen=True)
class OcrText:
    text: str
    confidence: float | None  # mean word confidence, 0-100
    uncertain_words: list[UncertainWord] = field(default_factory=list)


@dataclass(frozen=True)
class Orientation:
    rotate: int  # degrees clockwise needed to stand the page up
    script: str | None


@lru_cache
def available_ocr_languages(tesseract_cmd: str | None = None) -> tuple[str, ...]:
    """Installed Tesseract languages, or an empty tuple if Tesseract is not available."""
    executable = shutil.which(tesseract_cmd or "tesseract")
    if not executable:
        return ()
    try:
        result = subprocess.run(
            [executable, "--list-langs"], capture_output=True, text=True, timeout=10, check=True
        )
    except (OSError, subprocess.SubprocessError):
        return ()
    # Tesseract 4 prints the list on stderr, Tesseract 5 on stdout
    lines = (result.stdout or result.stderr).splitlines()
    names = (line.strip() for line in lines)
    # "osd" is orientation detection, not a language
    return tuple(sorted(n for n in names if n and n != "osd" and not n.startswith("List of")))


def choose_languages(doc_language: Lang | None, script: str | None, settings: Settings) -> str:
    """Tesseract's language string, limited to what is installed. "" means none."""
    installed = available_ocr_languages(settings.tesseract_cmd)
    if doc_language:
        wanted = [_LANG_CODES[doc_language]] + ([] if doc_language == "en" else ["eng"])
    else:
        wanted = _SCRIPT_LANGS.get(script or "") or settings.ocr_langs.split("+")
    return "+".join(code for code in wanted if code in installed)


def detect_orientation(image: Image.Image, settings: Settings) -> Orientation:
    _configure(settings)
    try:
        found = pytesseract.image_to_osd(
            image, output_type=pytesseract.Output.DICT, timeout=_TIMEOUT_SECONDS
        )
    except (pytesseract.TesseractError, RuntimeError, OSError):
        return Orientation(0, None)  # too little text to tell
    confident = float(found.get("orientation_conf", 0)) >= _MIN_ORIENTATION_CONFIDENCE
    return Orientation(int(found.get("rotate", 0)) if confident else 0, found.get("script"))


def run_ocr(image: Image.Image, languages: str, settings: Settings) -> OcrText:
    _configure(settings)
    data = pytesseract.image_to_data(
        image,
        lang=languages,
        config="--oem 1 --psm 3",
        output_type=pytesseract.Output.DICT,
        timeout=_TIMEOUT_SECONDS,
    )
    return assemble(data, settings.ocr_confidence_threshold)


def assemble(data: dict, threshold: int) -> OcrText:
    """Rebuild lines and paragraphs from Tesseract's word table, noting doubtful words.

    Offsets count characters of the returned text.
    """
    parts: list[str] = []
    length = 0
    uncertain: list[UncertainWord] = []
    weighted = weight = 0.0
    previous: tuple[int, int, int] | None = None

    for index, raw in enumerate(data["text"]):
        word = unicodedata.normalize("NFC", raw).strip()
        confidence = float(data["conf"][index])
        if not word or confidence < 0:  # layout rows carry no word
            continue
        line = (data["block_num"][index], data["par_num"][index], data["line_num"][index])
        if previous is not None:
            gap = " " if line == previous else "\n" if line[:2] == previous[:2] else "\n\n"
            parts.append(gap)
            length += len(gap)
        previous = line
        if confidence < threshold:
            uncertain.append(
                UncertainWord(start=length, end=length + len(word), confidence=confidence)
            )
        parts.append(word)
        length += len(word)
        weighted += confidence * len(word)
        weight += len(word)

    mean = round(weighted / weight, 1) if weight else None
    return OcrText("".join(parts), mean, uncertain)


def _configure(settings: Settings) -> None:
    if settings.tesseract_cmd:
        pytesseract.pytesseract.tesseract_cmd = settings.tesseract_cmd
