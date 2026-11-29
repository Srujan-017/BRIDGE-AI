"""Lines of the streamed replies of /api/extract and /api/ask (one JSON object per line)."""

from typing import Literal

from app.errors import ErrorBody
from app.schemas.base import ApiModel
from app.schemas.extraction import ExtractionResult
from app.schemas.qa import Answer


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


class TokenEvent(ApiModel):
    type: Literal["token"]
    text: str


class AnswerEvent(ApiModel):
    type: Literal["answer"]
    answer: Answer


EVENT_MODELS = (ProgressEvent, ResultEvent, ErrorEvent, TokenEvent, AnswerEvent)
