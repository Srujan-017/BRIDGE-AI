from fastapi import APIRouter, Request

from app.ai.analyze import analyze
from app.ai.gemini import GeminiProvider
from app.ai.provider import LLMProvider
from app.config import Settings
from app.pipeline.segment import segment_pages
from app.pipeline.text import check_text
from app.schemas import AnalyzeRequest, AnalyzeResponse
from app.trust.pii import MaskingProvider

router = APIRouter(prefix="/api", tags=["analyze"])


def provider_for(request: Request, mask_personal: bool | None) -> LLMProvider:
    """The model, with personal numbers hidden from it unless turned off."""
    settings: Settings = request.app.state.settings
    # Tests put a stand-in on app.state
    provider = getattr(request.app.state, "llm", None) or GeminiProvider(settings)
    mask = settings.mask_pii_default if mask_personal is None else mask_personal
    return MaskingProvider(provider) if mask else provider


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze_document(request: Request, body: AnalyzeRequest) -> AnalyzeResponse:
    settings: Settings = request.app.state.settings
    # The same clean-up and limits as pasted text, applied to the whole reviewed document
    check_text("\n".join(page.text for page in body.pages), settings.max_chars)
    segments = segment_pages((page.number, page.text) for page in body.pages)
    analysis = analyze(
        provider_for(request, body.mask_personal),
        segments,
        body.lang,
        body.reading_level,
        body.user_context,
    )
    return AnalyzeResponse(segments=segments, analysis=analysis)
