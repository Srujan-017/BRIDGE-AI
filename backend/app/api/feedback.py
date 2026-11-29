"""What people report about the app. Never sent with, or asking for, document content."""

import json
import logging
import re
from datetime import date
from typing import Literal

from fastapi import APIRouter, Request, Response
from pydantic import Field

from app.config import Settings
from app.errors import AppError, ErrorCode
from app.schemas.base import ApiModel
from app.schemas.common import Lang

router = APIRouter(prefix="/api", tags=["feedback"])
logger = logging.getLogger("bridgeai.feedback")

_MAX_FILE_BYTES = 5 * 1024 * 1024
# In case someone types a personal detail anyway: long numbers and email addresses
_PERSONAL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+|\d(?:[ -]?\d){4,}")


class Feedback(ApiModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=500)
    step: Literal["capture", "review", "results", "other"]
    lang: Lang


@router.post("/feedback", status_code=204)
def send_feedback(request: Request, body: Feedback) -> Response:
    settings: Settings = request.app.state.settings
    entry = {
        "day": date.today().isoformat(),  # the day only, so a report is not traceable
        "rating": body.rating,
        "step": body.step,
        "lang": body.lang,
        "comment": _PERSONAL.sub("[removed]", body.comment.strip()),
    }
    path = settings.feedback_file
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        if path.exists() and path.stat().st_size > _MAX_FILE_BYTES:
            raise OSError("full")
        with path.open("a", encoding="utf-8", newline="\n") as file:
            file.write(json.dumps(entry, ensure_ascii=False) + "\n")
    except OSError:
        logger.error("feedback could not be saved")
        raise AppError(
            ErrorCode.INTERNAL_ERROR, "Your report could not be saved.", status_code=500
        ) from None
    logger.info("feedback rating=%d step=%s lang=%s", body.rating, body.step, body.lang)
    return Response(status_code=204)
