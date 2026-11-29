"""PDF access through PDFium (permissively licensed)."""

import threading

import pypdfium2 as pdfium
import pypdfium2.raw as pdfium_c

from app.errors import AppError, ErrorCode

# PDFium is not thread-safe, and requests are handled on a thread pool
_PDFIUM_LOCK = threading.Lock()


def count_pdf_pages(data: bytes) -> int:
    """Number of pages. Raises AppError for password-protected or damaged files."""
    with _PDFIUM_LOCK:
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
            pages = len(document)
        finally:
            document.close()
    if pages < 1:
        raise _damaged()
    return pages


def _damaged() -> AppError:
    return AppError(
        ErrorCode.CORRUPT_FILE,
        "This PDF could not be opened.",
        hint="Download it again, or take photos of the pages.",
    )
