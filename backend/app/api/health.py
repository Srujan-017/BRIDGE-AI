from fastapi import APIRouter, Request

from app import __version__
from app.config import Settings
from app.pipeline.ocr import available_ocr_languages
from app.schemas import HealthResponse, Limits

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health(request: Request) -> HealthResponse:
    settings: Settings = request.app.state.settings
    return HealthResponse(
        status="ok",
        version=__version__,
        ocr_languages=list(available_ocr_languages(settings.tesseract_cmd)),
        model_configured=settings.model_configured,
        limits=Limits.model_validate(settings, from_attributes=True),
    )
