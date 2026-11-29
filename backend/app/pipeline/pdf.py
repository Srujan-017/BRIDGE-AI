"""PDF access through PDFium (permissively licensed)."""

import threading
import unicodedata
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass

import pypdfium2 as pdfium
import pypdfium2.raw as pdfium_c
from PIL import Image

from app.errors import AppError, ErrorCode

# PDFium is not thread-safe, and requests are handled on a thread pool
_PDFIUM_LOCK = threading.Lock()

# A page with fewer letters than this, and a picture on it, is treated as a scan
MIN_TEXT_CHARS = 50
# Share of unreadable characters above which a text layer is not trusted
MAX_GARBAGE_SHARE = 0.2
RENDER_DPI = 300
_MAX_RENDER_SIDE = 3500


@dataclass(frozen=True)
class PdfPage:
    text: str  # the text layer, or "" when the page has to be read by OCR
    needs_ocr: bool


@contextmanager
def _open(data: bytes) -> Iterator[pdfium.PdfDocument]:
    try:
        document = pdfium.PdfDocument(data)
    except pdfium.PdfiumError as exc:
        if getattr(exc, "err_code", None) == pdfium_c.FPDF_ERR_PASSWORD:
            raise AppError(
                ErrorCode.ENCRYPTED_PDF,
                "This PDF is protected with a password.",
                hint="Save a copy without a password, or take photos of the pages.",
            ) from None
        raise _damaged() from None
    try:
        yield document
    finally:
        document.close()


def count_pdf_pages(data: bytes) -> int:
    """Number of pages. Raises AppError for password-protected or damaged files."""
    with _PDFIUM_LOCK, _open(data) as document:
        pages = len(document)
    if pages < 1:
        raise _damaged()
    return pages


def read_text_layer(data: bytes, index: int) -> PdfPage:
    """The page's own text if it is usable; otherwise say that it needs OCR."""
    with _PDFIUM_LOCK, _open(data) as document:
        page = document[index]
        textpage = page.get_textpage()
        text = textpage.get_text_bounded()
        has_picture = any(True for _ in page.get_objects(filter=[pdfium_c.FPDF_PAGEOBJ_IMAGE]))
        textpage.close()
        page.close()

    text = text.replace("\r\n", "\n").replace("\r", "\n")
    visible = [ch for ch in text if not ch.isspace()]
    garbage = sum(1 for ch in visible if _is_garbage(ch))
    if not visible or garbage / len(visible) > MAX_GARBAGE_SHARE:
        return PdfPage("", needs_ocr=True)
    # A short page with no picture really is short: there is nothing for OCR to add
    if len(visible) < MIN_TEXT_CHARS and has_picture:
        return PdfPage("", needs_ocr=True)
    return PdfPage(text, needs_ocr=False)


def render_page(data: bytes, index: int) -> Image.Image:
    with _PDFIUM_LOCK, _open(data) as document:
        page = document[index]
        width, height = page.get_size()  # in points, 72 to the inch
        scale = min(RENDER_DPI / 72, _MAX_RENDER_SIDE / max(width, height))
        bitmap = page.render(scale=scale)
        image = bitmap.to_pil().convert("RGB")  # a copy that outlives the document
        bitmap.close()
        page.close()
    return image


def _is_garbage(ch: str) -> bool:
    # Replacement, private-use, unassigned and control characters mean a broken font map
    return ch == "�" or unicodedata.category(ch) in {"Co", "Cn", "Cc"}


def _damaged() -> AppError:
    return AppError(
        ErrorCode.CORRUPT_FILE,
        "This PDF could not be opened.",
        hint="Download it again, or take photos of the pages.",
    )
