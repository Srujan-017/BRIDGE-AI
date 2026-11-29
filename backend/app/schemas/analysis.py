"""Result of POST /api/analyze. Drives the Results screen."""

from typing import Literal

from pydantic import Field

from app.schemas.base import ApiModel
from app.schemas.common import Lang, Segment, SourceRef

ReadingLevel = Literal["simple", "very_simple"]


class Summary(ApiModel):
    text: str
    sources: list[SourceRef] = []


class Section(ApiModel):
    id: str
    heading: str
    simple: str
    next: str | None = None
    sources: list[SourceRef] = []


class KeyDetail(ApiModel):
    id: str
    category: Literal[
        "date", "amount", "requirement", "eligibility", "document", "contact", "reference"
    ]
    label: str
    value: str
    normalized: str | None = Field(default=None, examples=["2026-03-31", "INR 25000"])
    sources: list[SourceRef] = []
    confidence: Literal["high", "medium", "low"]
    verified: bool = Field(default=False, description="Set only by the server's verifier")
    note: str | None = None


class ChecklistItem(ApiModel):
    id: str
    order: int = Field(ge=1)
    action: str
    details: str | None = None
    due_date: str | None = Field(default=None, description="Only if stated in the document")
    sources: list[SourceRef] = []
    verified: bool = False
    confirm_note: str | None = None


class Uncertainty(ApiModel):
    id: str
    severity: Literal["info", "warning"]
    message: str
    sources: list[SourceRef] = []


class EligibilityQuestion(ApiModel):
    id: str
    question: str
    sources: list[SourceRef] = []


class GlossaryEntry(ApiModel):
    term: str
    meaning: str


class OtherMentions(ApiModel):
    """Dates and amounts the verifier found that the AI did not mention."""

    dates: list[str] = []
    amounts: list[str] = []


class Analysis(ApiModel):
    lang: Lang
    reading_level: ReadingLevel
    document_type: str
    summary: Summary
    sections: list[Section] = []
    key_details: list[KeyDetail] = []
    checklist: list[ChecklistItem] = []
    eligibility: list[EligibilityQuestion] = []
    uncertainties: list[Uncertainty] = []
    glossary: list[GlossaryEntry] = []
    other_mentions: OtherMentions = OtherMentions()


class AnalyzeResponse(ApiModel):
    segments: list[Segment]
    analysis: Analysis
