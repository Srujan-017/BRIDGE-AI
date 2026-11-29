from typing import Literal

from app.schemas.base import ApiModel


class HealthResponse(ApiModel):
    status: Literal["ok"]
    version: str
    ocr_languages: list[str]
    model_configured: bool
