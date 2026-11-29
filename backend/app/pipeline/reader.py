"""Turn checked files into pages of text, one page at a time.

A PDF's own text is used when it has some. OCR runs only for scanned pages and photos.
"""

import base64
import logging
from collections.abc import Iterator
from dataclasses import dataclass
from io import BytesIO
from typing import Literal

import pytesseract
from PIL import Image

from app.config import Settings
from app.errors import AppError, ErrorCode
from app.pipeline import ocr
from app.pipeline.docx_text import read_docx
from app.pipeline.pdf import read_text_layer, render_page
from app.pipeline.preprocess import prepare_for_ocr
from app.pipeline.quality import check_quality
from app.pipeline.script_detect import detect_language
from app.pipeline.text import normalize_text
from app.pipeline.validation import CheckedFile, FileKind
from app.schemas import ExtractedPage, ExtractionResult, ExtractionWarning, Lang

logger = logging.getLogger("bridgeai.reader")

_PREVIEW_SIDE = 1100

_MESSAGES = {
    "NO_TEXT": "No text was found on this page.",
    "LOW_CONFIDENCE": "Much of this page was hard to read. Check it carefully or retake it.",
    "OCR_FAILED": "This page could not be read. Retake it, or type the text.",
    "OCR_UNAVAILABLE": "Reading pictures is not available on this server. You can type the text.",
}


@dataclass(frozen=True)
class Progress:
    stage: Literal["reading", "ocr"]
    page: int
    total: int


def read_files(
    files: list[CheckedFile], doc_language: Lang | None, settings: Settings
) -> Iterator[Progress | ExtractionResult]:
    """Yields progress before each slow step, then the finished result."""
    total = sum(file.pages for file in files)
    pages: list[ExtractedPage] = []
    source_types: set[str] = set()
    characters = 0

    for file in files:
        for index in range(file.pages):
            number = len(pages) + 1
            yield Progress("reading", number, total)
            image: Image.Image | None = None
            text = ""

            if file.kind is FileKind.PDF:
                layer = read_text_layer(file.data, index)
                if layer.needs_ocr:
                    image = render_page(file.data, index)
                    source_types.add("pdf_scan")
                else:
                    text = layer.text
                    source_types.add("pdf_text")
            elif file.kind is FileKind.IMAGE:
                image = Image.open(BytesIO(file.data))
                source_types.add("image")
            elif file.kind is FileKind.DOCX:
                text = read_docx(file.data)
                source_types.add("docx")
            else:
                text = file.text or ""
                source_types.add("text")

            if image is not None:
                yield Progress("ocr", number, total)
                # We chose the size of rendered PDF pages, so only judge photos on size
                page = _ocr_page(
                    image, number, doc_language, settings, check_size=file.kind is FileKind.IMAGE
                )
            else:
                text = normalize_text(text)
                page = ExtractedPage(
                    number=number,
                    method="text_layer",
                    text=text,
                    warnings=[] if text else [_warning("NO_TEXT")],
                )

            characters += len(page.text)
            if characters > settings.max_chars:
                raise AppError(
                    ErrorCode.TEXT_TOO_LONG,
                    f"The text is longer than {settings.max_chars:,} characters.",
                    status_code=413,
                    hint="Send fewer pages.",
                )
            pages.append(page)

    yield ExtractionResult(
        source_type=source_types.pop() if len(source_types) == 1 else "mixed",
        detected_language=detect_language("\n".join(page.text for page in pages)),
        pages=pages,
    )


def _ocr_page(
    image: Image.Image,
    number: int,
    doc_language: Lang | None,
    settings: Settings,
    *,
    check_size: bool,
) -> ExtractedPage:
    image = image.convert("RGB")
    warnings = check_quality(image, check_size=check_size)
    text, confidence, uncertain = "", None, []

    if not ocr.available_ocr_languages(settings.tesseract_cmd):
        warnings.append(_warning("OCR_UNAVAILABLE"))
    else:
        orientation = ocr.detect_orientation(image, settings)
        if orientation.rotate:
            image = image.rotate(-orientation.rotate, expand=True, fillcolor="white")
        languages = ocr.choose_languages(doc_language, orientation.script, settings)
        try:
            if not languages:
                raise RuntimeError("language not installed")
            found = ocr.run_ocr(prepare_for_ocr(image), languages, settings)
        except (pytesseract.TesseractError, RuntimeError, OSError) as error:
            logger.warning("ocr failed type=%s", type(error).__name__)
            warnings.append(_warning("OCR_FAILED"))
        else:
            text, confidence, uncertain = found.text, found.confidence, found.uncertain_words
            if not text:
                warnings.append(_warning("NO_TEXT"))
            elif confidence is not None and confidence < settings.ocr_confidence_threshold:
                warnings.append(_warning("LOW_CONFIDENCE"))

    return ExtractedPage(
        number=number,
        method="ocr",
        text=text,
        confidence=confidence,
        uncertain_words=uncertain,
        warnings=warnings,
        preview=_preview(image),
    )


def _preview(image: Image.Image) -> str:
    """A small copy for the review screen. Sent back to the sender only, never stored."""
    small = image.copy()
    small.thumbnail((_PREVIEW_SIDE, _PREVIEW_SIDE))
    out = BytesIO()
    small.save(out, "JPEG", quality=70)
    return "data:image/jpeg;base64," + base64.b64encode(out.getvalue()).decode()


def _warning(code: str) -> ExtractionWarning:
    return ExtractionWarning(code=code, message=_MESSAGES[code])
