"""Settings, read from environment variables and backend/.env."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        env_ignore_empty=True,
        extra="ignore",
    )

    gemini_api_key: SecretStr | None = None
    gemini_model: str | None = None
    # Tried in order when the main model is busy, comma separated
    gemini_fallback_models: str = ""
    # minimal | low | medium | high; empty leaves the model's own default
    gemini_thinking_level: str | None = "minimal"

    allowed_origins: str = "http://localhost:5173"
    log_level: str = "INFO"
    # How many proxies in front of the server add to X-Forwarded-For (0: none)
    trusted_proxy_hops: int = Field(default=0, ge=0, le=5)
    rate_limit: str = Field(default="30/minute", pattern=r"^[1-9]\d*/(second|minute|hour)$")

    max_upload_mb: int = 10
    max_request_mb: int = 40
    max_files: int = 10
    max_pages: int = 15
    max_chars: int = 60_000

    ocr_langs: str = "eng+kan+hin"
    ocr_confidence_threshold: int = 70
    tesseract_cmd: str | None = None

    enable_ai_ocr_fallback: bool = True
    translation_provider: Literal["gemini", "bhashini", "google"] = "gemini"
    tts_provider: Literal["none", "google", "bhashini"] = "none"
    mask_pii_default: bool = True
    feedback_file: Path = BACKEND_DIR / "data" / "feedback.jsonl"

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.allowed_origins.split(",") if o.strip()]

    @property
    def models(self) -> list[str]:
        names = [self.gemini_model or "", *self.gemini_fallback_models.split(",")]
        return list(dict.fromkeys(n.strip() for n in names if n.strip()))

    @property
    def model_configured(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_model)


@lru_cache
def get_settings() -> Settings:
    return Settings()
