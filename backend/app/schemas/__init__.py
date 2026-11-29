from app.schemas.analysis import (
    Analysis,
    AnalyzeResponse,
    ChecklistItem,
    EligibilityQuestion,
    GlossaryEntry,
    KeyDetail,
    OtherMentions,
    Section,
    Summary,
    Uncertainty,
)
from app.schemas.common import Lang, Segment, SourceRef
from app.schemas.extraction import (
    ExtractedPage,
    ExtractionResult,
    ExtractionWarning,
    UncertainWord,
)
from app.schemas.health import HealthResponse
from app.schemas.qa import Answer

# Contracts the frontend needs types for, even before an endpoint returns them.
CONTRACT_MODELS = (ExtractionResult, AnalyzeResponse, Answer)

__all__ = [
    "CONTRACT_MODELS",
    "Analysis",
    "AnalyzeResponse",
    "Answer",
    "ChecklistItem",
    "EligibilityQuestion",
    "ExtractedPage",
    "ExtractionResult",
    "ExtractionWarning",
    "GlossaryEntry",
    "HealthResponse",
    "KeyDetail",
    "Lang",
    "OtherMentions",
    "Section",
    "Segment",
    "SourceRef",
    "Summary",
    "UncertainWord",
    "Uncertainty",
]
