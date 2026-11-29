from typing import Literal

from app.schemas.base import ApiModel


class Limits(ApiModel):
    """Upload limits, so the app can check files before sending them."""

    max_upload_mb: int
    max_request_mb: int
    max_files: int
    max_pages: int
    max_chars: int


class HealthResponse(ApiModel):
    status: Literal["ok"]
    version: str
    ocr_languages: list[str]
    model_configured: bool
    limits: Limits
