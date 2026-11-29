"""Result of POST /api/extract. Drives the Review screen."""

from typing import Literal

from pydantic import Field

from app.schemas.base import ApiModel
from app.schemas.common import Lang


class PastedText(ApiModel):
    """Body of POST /api/extract/text."""

    text: str


class ExtractionWarning(ApiModel):
    code: str = Field(examples=["BLURRY", "LOW_RES", "TOO_DARK", "LOW_CONFIDENCE", "NO_TEXT"])
    message: str


class UncertainWord(ApiModel):
    start: int = Field(ge=0, description="Character offset in the page text")
    end: int = Field(ge=0)
    confidence: float = Field(ge=0, le=100)


class ExtractedPage(ApiModel):
    number: int = Field(ge=1)
    method: Literal["text_layer", "ocr", "ai_ocr"]
    text: str
    confidence: float | None = Field(default=None, ge=0, le=100)
    uncertain_words: list[UncertainWord] = []
    warnings: list[ExtractionWarning] = []
    preview: str | None = Field(default=None, description="Small JPEG data URL, never stored")


class ExtractionResult(ApiModel):
    source_type: Literal["pdf_text", "pdf_scan", "image", "docx", "text", "mixed"]
    detected_language: Lang | Literal["other"]
    pages: list[ExtractedPage]
    warnings: list[ExtractionWarning] = []
