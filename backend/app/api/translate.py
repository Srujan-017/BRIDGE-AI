from fastapi import APIRouter, Request

from app.ai.translate import translate
from app.api.analyze import provider_for
from app.config import Settings
from app.errors import AppError, ErrorCode
from app.schemas import Analysis, TranslateRequest

router = APIRouter(prefix="/api", tags=["translate"])


@router.post("/translate", response_model=Analysis)
def translate_analysis(request: Request, body: TranslateRequest) -> Analysis:
    settings: Settings = request.app.state.settings
    # Bound what is passed on to the model; an explanation is never near this long
    if len(body.analysis.model_dump_json()) > settings.max_chars * 4:
        raise AppError(ErrorCode.TEXT_TOO_LONG, "There is too much to translate.", status_code=413)
    return translate(provider_for(request, body.mask_personal), body.analysis, body.target)
