"""Check what was sent and return its text. Nothing is stored.

Send `Accept: application/x-ndjson` to get progress lines while pages are read.
"""

import logging
from collections.abc import Iterator
from dataclasses import asdict
from typing import Annotated

from fastapi import APIRouter, File, Form, Request, UploadFile
from fastapi.responses import StreamingResponse

from app.api.events import ErrorEvent, ProgressEvent, ResultEvent
from app.config import Settings
from app.errors import AppError, ErrorBody, ErrorCode
from app.pipeline.reader import Progress, read_files
from app.pipeline.script_detect import detect_language
from app.pipeline.text import check_text
from app.pipeline.validation import CheckedFile, check_file
from app.schemas import ExtractedPage, ExtractionResult, Lang, PastedText

router = APIRouter(prefix="/api/extract", tags=["extract"])
logger = logging.getLogger("bridgeai.extract")

STREAM_TYPE = "application/x-ndjson"


@router.post("/text", response_model=ExtractionResult)
def extract_pasted_text(request: Request, body: PastedText) -> ExtractionResult:
    settings: Settings = request.app.state.settings
    text = check_text(body.text, settings.max_chars)
    return ExtractionResult(
        source_type="text",
        detected_language=detect_language(text),
        pages=[ExtractedPage(number=1, method="text_layer", text=text)],
    )


# A plain function, so FastAPI runs the CPU-heavy work on its thread pool
@router.post("", response_model=ExtractionResult)
def extract_files(
    request: Request,
    files: Annotated[list[UploadFile], File()],
    doc_language: Annotated[Lang | None, Form(alias="docLanguage")] = None,
):
    settings: Settings = request.app.state.settings
    if len(files) > settings.max_files:
        raise AppError(
            ErrorCode.TOO_MANY_FILES,
            f"You can send up to {settings.max_files} files at once.",
            status_code=413,
            hint="Remove some files and try again.",
        )
    # Every file is checked before any is read, so a bad one fails with a normal error
    events = read_files(_check_all(files, settings), doc_language, settings)

    if STREAM_TYPE in request.headers.get("accept", ""):
        return StreamingResponse(
            _lines(events),
            media_type=STREAM_TYPE,
            headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
        )
    return next(event for event in events if isinstance(event, ExtractionResult))


def _lines(events: Iterator[Progress | ExtractionResult]) -> Iterator[str]:
    def line(event: ProgressEvent | ResultEvent | ErrorEvent) -> str:
        return event.model_dump_json() + "\n"

    try:
        for event in events:
            if isinstance(event, Progress):
                yield line(ProgressEvent(type="progress", **asdict(event)))
            else:
                yield line(ResultEvent(type="result", result=event))
    except AppError as error:
        body = ErrorBody(code=error.code, message=error.message, hint=error.hint)
        yield line(ErrorEvent(type="error", error=body))
    except Exception as error:
        # The response has started, so report it as a line. Never log the message.
        logger.error("unhandled while reading type=%s", type(error).__name__)
        body = ErrorBody(code=ErrorCode.INTERNAL_ERROR, message="Something went wrong on our side.")
        yield line(ErrorEvent(type="error", error=body))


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
