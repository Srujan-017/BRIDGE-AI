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
    next: str | None = Field(default=None, description="What to do about this part")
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


class DraftChecklistItem(ApiModel):
    action: str = Field(description="One thing to do, starting with a verb")
    details: str | None = None
    due_date: str | None = Field(
        default=None, description="YYYY-MM-DD, only if the document gives it"
    )
    sources: list[DraftSource]
    confirm_note: str | None = None


class DraftEligibility(ApiModel):
    question: str = Field(description="A yes/no question where yes means the rule is met")
    sources: list[DraftSource]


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
    checklist: list[DraftChecklistItem]
    eligibility: list[DraftEligibility]
    uncertainties: list[DraftUncertainty]
    glossary: list[DraftGlossary]
