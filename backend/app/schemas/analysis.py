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
    flags: list[str] = Field(
        default=[], examples=[["AMBIGUOUS_DATE", "DATE_PASSED", "QUOTE_NOT_FOUND"]]
    )
    note: str | None = None


class ChecklistItem(ApiModel):
    id: str
    order: int = Field(ge=1)
    action: str
    details: str | None = None
    due_date: str | None = Field(default=None, description="Only if stated in the document")
    sources: list[SourceRef] = []
    verified: bool = False
    flags: list[str] = []
    confirm_note: str | None = None


class Uncertainty(ApiModel):
    id: str
    severity: Literal["info", "warning"]
    code: str | None = Field(default=None, description="Set when the server raised it")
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


class PageText(ApiModel):
    number: int = Field(ge=1, le=100)
    text: str


class AnalyzeRequest(ApiModel):
    """Body of POST /api/analyze: the text after the person has checked it."""

    pages: list[PageText] = Field(min_length=1, max_length=100)
    lang: Lang
    reading_level: ReadingLevel = "simple"
    user_context: str | None = Field(default=None, max_length=300, description="Not stored")
    mask_personal: bool | None = Field(default=None, description="Hide personal numbers")


class AnalyzeResponse(ApiModel):
    segments: list[Segment]
    analysis: Analysis


class TranslateRequest(ApiModel):
    """Body of POST /api/translate."""

    analysis: Analysis
    target: Lang
    mask_personal: bool | None = Field(default=None, description="Hide personal numbers")
