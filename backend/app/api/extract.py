"""Phase 1: check what was sent and return the text we can already read.

Reading text out of PDFs, pictures and Word files arrives in Phase 2. Nothing is stored.
"""

from typing import Annotated, Literal

from fastapi import APIRouter, File, Request, UploadFile

from app.config import Settings
from app.errors import AppError, ErrorCode
from app.pipeline.script_detect import detect_language
from app.pipeline.text import check_text
from app.pipeline.validation import CheckedFile, FileKind, check_file
from app.schemas import ExtractedPage, ExtractionResult, ExtractionWarning, PastedText

router = APIRouter(prefix="/api/extract", tags=["extract"])

_SOURCE_TYPES: dict[FileKind, Literal["pdf_text", "image", "docx", "text"]] = {
    FileKind.PDF: "pdf_text",
    FileKind.IMAGE: "image",
    FileKind.DOCX: "docx",
    FileKind.TEXT: "text",
}


@router.post("/text", response_model=ExtractionResult)
def extract_pasted_text(request: Request, body: PastedText) -> ExtractionResult:
    settings: Settings = request.app.state.settings
    text = check_text(body.text, settings.max_chars)
    return ExtractionResult(
        source_type="text",
        detected_language=detect_language(text),
        pages=[ExtractedPage(number=1, method="text_layer", text=text)],
    )


# A plain function, so FastAPI runs the CPU-heavy checks on its thread pool
@router.post("", response_model=ExtractionResult)
def extract_files(request: Request, files: Annotated[list[UploadFile], File()]) -> ExtractionResult:
    settings: Settings = request.app.state.settings
    if len(files) > settings.max_files:
        raise AppError(
            ErrorCode.TOO_MANY_FILES,
            f"You can send up to {settings.max_files} files at once.",
            status_code=413,
            hint="Remove some files and try again.",
        )

    checked = _check_all(files, settings)
    pages: list[ExtractedPage] = []
    for file in checked:
        method = "ocr" if file.kind is FileKind.IMAGE else "text_layer"
        for _ in range(file.pages):
            pages.append(ExtractedPage(number=len(pages) + 1, method=method, text=file.text or ""))

    all_text = "\n".join(page.text for page in pages if page.text)
    if len(all_text) > settings.max_chars:
        raise AppError(
            ErrorCode.TEXT_TOO_LONG,
            f"The text is longer than {settings.max_chars:,} characters.",
            status_code=413,
            hint="Send fewer files.",
        )

    warnings = []
    if any(file.text is None for file in checked):
        warnings.append(
            ExtractionWarning(
                code="TEXT_NOT_READ",
                message="Reading text from PDFs, pictures and Word files is not available yet.",
            )
        )
    kinds = {file.kind for file in checked}
    return ExtractionResult(
        source_type=_SOURCE_TYPES[checked[0].kind] if len(kinds) == 1 else "mixed",
        detected_language=detect_language(all_text),
        pages=pages,
        warnings=warnings,
    )


def _check_all(files: list[UploadFile], settings: Settings) -> list[CheckedFile]:
    checked: list[CheckedFile] = []
    total_pages = 0
    limit = settings.max_upload_mb * 1024 * 1024
    for index, upload in enumerate(files):
        try:
            # One byte over the limit is enough to know it is too big
            result = check_file(upload.file.read(limit + 1), upload.filename, settings)
            total_pages += result.pages
            if total_pages > settings.max_pages:
                raise AppError(
                    ErrorCode.TOO_MANY_PAGES,
                    f"You can send up to {settings.max_pages} pages at once.",
                    status_code=413,
                    hint="Send only the pages you need.",
                )
        except AppError as error:
            error.file_index = index  # so the screen can point at the file
            raise
        checked.append(result)
    return checked
