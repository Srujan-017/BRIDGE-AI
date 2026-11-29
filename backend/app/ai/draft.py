"""What the model is asked to return. It cannot mark its own work as verified."""

from typing import Literal

from pydantic import Field

from app.schemas.base import ApiModel


class DraftSource(ApiModel):
    segment_id: str = Field(description="An ID from the document, such as p1-s3")
    quote: str | None = Field(default=None, description="Exact words copied from that segment")


class DraftSummary(ApiModel):
    text: str
    sources: list[DraftSource]


class DraftSection(ApiModel):
    heading: str
    simple: str
    sources: list[DraftSource]


class DraftKeyDetail(ApiModel):
    category: Literal[
        "date", "amount", "requirement", "eligibility", "document", "contact", "reference"
    ]
    label: str
    value: str
    normalized: str | None = Field(
        default=None, description="Dates as YYYY-MM-DD, amounts as 'INR 6000'. Otherwise empty."
    )
    sources: list[DraftSource]
    confidence: Literal["high", "medium", "low"]
    note: str | None = None


class DraftUncertainty(ApiModel):
    severity: Literal["info", "warning"]
    message: str
    sources: list[DraftSource]


class DraftGlossary(ApiModel):
    term: str
    meaning: str


class DraftAnalysis(ApiModel):
    document_type: str
    summary: DraftSummary
    sections: list[DraftSection]
    key_details: list[DraftKeyDetail]
    uncertainties: list[DraftUncertainty]
    glossary: list[DraftGlossary]
