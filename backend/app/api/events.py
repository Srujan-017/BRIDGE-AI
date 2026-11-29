"""Lines of the streamed form of POST /api/extract (one JSON object per line)."""

from typing import Literal

from app.errors import ErrorBody
from app.schemas.base import ApiModel
from app.schemas.extraction import ExtractionResult


class ProgressEvent(ApiModel):
    type: Literal["progress"]
    stage: Literal["reading", "ocr"]
    page: int
    total: int


class ResultEvent(ApiModel):
    type: Literal["result"]
    result: ExtractionResult


class ErrorEvent(ApiModel):
    type: Literal["error"]
    error: ErrorBody


EVENT_MODELS = (ProgressEvent, ResultEvent, ErrorEvent)
