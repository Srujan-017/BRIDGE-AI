from app.schemas.analysis import (
    Analysis,
    AnalyzeRequest,
    AnalyzeResponse,
    ChecklistItem,
    EligibilityQuestion,
    GlossaryEntry,
    KeyDetail,
    OtherMentions,
    PageText,
    ReadingLevel,
    Section,
    Summary,
    TranslateRequest,
    Uncertainty,
)
from app.schemas.common import Lang, Segment, SourceRef
from app.schemas.extraction import (
    ExtractedPage,
    ExtractionResult,
    ExtractionWarning,
    PastedText,
    UncertainWord,
)
from app.schemas.health import HealthResponse, Limits
from app.schemas.qa import Answer, AskRequest, Turn

# Contracts the frontend needs types for, even before an endpoint returns them.
CONTRACT_MODELS = (ExtractionResult, AnalyzeResponse, Answer)

__all__ = [
    "CONTRACT_MODELS",
    "Analysis",
    "AnalyzeRequest",
    "PageText",
    "ReadingLevel",
    "AnalyzeResponse",
    "Answer",
    "AskRequest",
    "Turn",
    "ChecklistItem",
    "EligibilityQuestion",
    "ExtractedPage",
    "ExtractionResult",
    "ExtractionWarning",
    "GlossaryEntry",
    "HealthResponse",
    "KeyDetail",
    "Lang",
    "Limits",
    "OtherMentions",
    "PastedText",
    "Section",
    "Segment",
    "SourceRef",
    "Summary",
    "TranslateRequest",
    "UncertainWord",
    "Uncertainty",
]
