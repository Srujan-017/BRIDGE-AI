"""One error shape for the whole API: {"error": {"code", "message", "hint"}}."""

from enum import StrEnum

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import Field
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.schemas.base import ApiModel


class ErrorCode(StrEnum):
    UNSUPPORTED_TYPE = "UNSUPPORTED_TYPE"
    FILE_TOO_LARGE = "FILE_TOO_LARGE"
    TOO_MANY_FILES = "TOO_MANY_FILES"
    TOO_MANY_PAGES = "TOO_MANY_PAGES"
    ENCRYPTED_PDF = "ENCRYPTED_PDF"
    CORRUPT_FILE = "CORRUPT_FILE"
    EMPTY_TEXT = "EMPTY_TEXT"
    TEXT_TOO_LONG = "TEXT_TOO_LONG"
    OCR_FAILED = "OCR_FAILED"
    AI_UNAVAILABLE = "AI_UNAVAILABLE"
    AI_BAD_OUTPUT = "AI_BAD_OUTPUT"
    RATE_LIMITED = "RATE_LIMITED"
    INVALID_REQUEST = "INVALID_REQUEST"
    NOT_FOUND = "NOT_FOUND"
    INTERNAL_ERROR = "INTERNAL_ERROR"


class ErrorBody(ApiModel):
    code: ErrorCode
    message: str
    hint: str | None = None
    file_index: int | None = Field(default=None, description="Which file failed, from 0")


class ErrorResponse(ApiModel):
    error: ErrorBody


class AppError(Exception):
    """Raise for any failure the user should be told about."""

    def __init__(
        self, code: ErrorCode, message: str, *, status_code: int = 400, hint: str | None = None
    ):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.hint = hint
        self.file_index: int | None = None


def error_response(
    status_code: int,
    code: ErrorCode,
    message: str,
    hint: str | None = None,
    headers: dict[str, str] | None = None,
    file_index: int | None = None,
) -> JSONResponse:
    error = ErrorBody(code=code, message=message, hint=hint, file_index=file_index)
    body = ErrorResponse(error=error)
    return JSONResponse(body.model_dump(mode="json"), status_code=status_code, headers=headers)


async def _handle_app_error(_: Request, exc: AppError) -> JSONResponse:
    return error_response(
        exc.status_code, exc.code, exc.message, exc.hint, file_index=exc.file_index
    )


async def _handle_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    # Report where the problem is, never the submitted values (they may be document text)
    fields = sorted({".".join(str(part) for part in err["loc"]) for err in exc.errors()})
    return error_response(
        422,
        ErrorCode.INVALID_REQUEST,
        "The request is missing something or has an invalid value.",
        f"Check: {', '.join(fields)}",
    )


async def _handle_http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
    message, hint = str(exc.detail), None
    if exc.status_code == 413:
        # Raised by BodySizeLimitMiddleware for uploads that did not declare their size
        code = ErrorCode.FILE_TOO_LARGE
        message, hint = "What you sent is too large.", "Send fewer or smaller files."
    elif exc.status_code == 404:
        code = ErrorCode.NOT_FOUND
    elif exc.status_code >= 500:
        code = ErrorCode.INTERNAL_ERROR
    else:
        code = ErrorCode.INVALID_REQUEST
    return error_response(exc.status_code, code, message, hint, headers=exc.headers)


def register_error_handlers(app: FastAPI) -> None:
    # Unexpected exceptions are handled in app.middleware, so they are never logged in full
    app.add_exception_handler(AppError, _handle_app_error)
    app.add_exception_handler(RequestValidationError, _handle_validation_error)
    app.add_exception_handler(StarletteHTTPException, _handle_http_error)
