"""Decide what a file really is (from its bytes, not its name) and whether to accept it."""

import zipfile
from dataclasses import dataclass
from enum import StrEnum
from io import BytesIO

from app.config import Settings
from app.errors import AppError, ErrorCode
from app.pipeline.images import sanitize_image
from app.pipeline.pdf import count_pdf_pages
from app.pipeline.text import check_text


class FileKind(StrEnum):
    PDF = "pdf"
    IMAGE = "image"
    DOCX = "docx"
    TEXT = "text"


@dataclass(frozen=True)
class CheckedFile:
    kind: FileKind
    pages: int = 1
    text: str | None = None  # text files are decoded while being checked
    data: bytes = b""  # what to read later; pictures are already cleaned


_HEIF_BRANDS = {b"heic", b"heix", b"hevc", b"hevx", b"heim", b"heis", b"mif1", b"msf1"}
_EXECUTABLES = (b"MZ", b"\x7fELF", b"\xcf\xfa\xed\xfe", b"\xca\xfe\xba\xbe", b"#!")
_OLE = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"  # old .doc, or a password-protected Office file

# A Word file is a zip, so guard against archives that expand enormously
_DOCX_MAX_ENTRIES = 2_000
_DOCX_MAX_UNPACKED = 100 * 1024 * 1024

_SUPPORTED_HINT = "Use a PDF, a photo (JPG, PNG, WebP, HEIC), a Word file (.docx) or a .txt file."


def check_file(data: bytes, filename: str | None, settings: Settings) -> CheckedFile:
    if not data:
        raise AppError(ErrorCode.CORRUPT_FILE, "This file is empty.", hint="Choose another file.")
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise AppError(
            ErrorCode.FILE_TOO_LARGE,
            f"This file is larger than {settings.max_upload_mb} MB.",
            status_code=413,
            hint="Send fewer pages, or a smaller photo.",
        )

    kind = _sniff(data, filename or "")
    if kind is FileKind.PDF:
        return CheckedFile(kind, pages=count_pdf_pages(data), data=data)
    if kind is FileKind.IMAGE:
        return CheckedFile(kind, data=sanitize_image(data).data)
    if kind is FileKind.DOCX:
        _check_docx(data)
        return CheckedFile(kind, data=data)
    return CheckedFile(kind, text=check_text(_decode(data), settings.max_chars))


def _sniff(data: bytes, filename: str) -> FileKind:
    if data.startswith(_EXECUTABLES):
        raise _unsupported("This is a program, not a document.")
    if data.startswith(b"%PDF-"):
        return FileKind.PDF
    if (
        data.startswith(b"\xff\xd8\xff")
        or data.startswith(b"\x89PNG\r\n\x1a\n")
        or (data[:4] == b"RIFF" and data[8:12] == b"WEBP")
        or (data[4:8] == b"ftyp" and data[8:12] in _HEIF_BRANDS)
    ):
        return FileKind.IMAGE
    if data.startswith(b"PK\x03\x04"):
        return FileKind.DOCX
    if data.startswith(_OLE):
        raise _unsupported("Old or password-protected Word files cannot be read.")
    # Plain text has no signature, so it must also be named like a text file
    if filename.lower().endswith(".txt"):
        return FileKind.TEXT
    raise _unsupported("This type of file cannot be read.")


def _check_docx(data: bytes) -> None:
    try:
        with zipfile.ZipFile(BytesIO(data)) as archive:
            entries = archive.infolist()
    except (zipfile.BadZipFile, OSError, NotImplementedError):
        raise AppError(
            ErrorCode.CORRUPT_FILE,
            "This Word file could not be opened.",
            hint="Open it and save it again, or save it as a PDF.",
        ) from None
    if (
        len(entries) > _DOCX_MAX_ENTRIES
        or sum(entry.file_size for entry in entries) > _DOCX_MAX_UNPACKED
    ):
        raise AppError(
            ErrorCode.FILE_TOO_LARGE,
            "This Word file is too large when unpacked.",
            status_code=413,
            hint="Save it as a PDF and try again.",
        )
    if "word/document.xml" not in {entry.filename for entry in entries}:
        raise _unsupported("This is not a Word document.")


def _decode(data: bytes) -> str:
    # Notepad's "Unicode" option writes UTF-16 with a byte-order mark
    encoding = "utf-16" if data.startswith((b"\xff\xfe", b"\xfe\xff")) else "utf-8-sig"
    try:
        text = data.decode(encoding)
    except UnicodeDecodeError:
        raise _unsupported("This text file is not in a readable encoding.") from None
    if "\x00" in text:
        raise _unsupported("This does not look like a text file.")
    return text


def _unsupported(message: str) -> AppError:
    return AppError(ErrorCode.UNSUPPORTED_TYPE, message, status_code=415, hint=_SUPPORTED_HINT)
