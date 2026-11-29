"""Gemini through Google's SDK. The API key stays on the server."""

import logging

from google import genai
from google.genai import errors, types

from app.config import Settings
from app.errors import AppError, ErrorCode

logger = logging.getLogger("bridgeai.ai")

_TIMEOUT_MS = 90_000
_ATTEMPTS = 2


class GeminiProvider:
    def __init__(self, settings: Settings, client=None):
        if not settings.model_configured:
            raise AppError(
                ErrorCode.AI_UNAVAILABLE,
                "The AI model is not set up on this server.",
                status_code=503,
                hint="Add GEMINI_API_KEY and GEMINI_MODEL to backend/.env.",
            )
        self.model = settings.gemini_model
        self.client = client or genai.Client(
            api_key=settings.gemini_api_key.get_secret_value(),
            http_options=types.HttpOptions(timeout=_TIMEOUT_MS),
        )

    def generate_json(self, *, system: str, prompt: str, schema: dict) -> str:
        config = types.GenerateContentConfig(
            system_instruction=system,
            temperature=0.2,
            response_mime_type="application/json",
            response_json_schema=schema,
        )
        for attempt in range(1, _ATTEMPTS + 1):
            try:
                response = self.client.models.generate_content(
                    model=self.model, contents=prompt, config=config
                )
            except errors.APIError as error:
                # Only the status: the message could quote the request
                logger.warning("model error status=%s attempt=%d", error.code, attempt)
                if error.code == 429:
                    raise AppError(
                        ErrorCode.RATE_LIMITED,
                        "The AI service is busy.",
                        status_code=429,
                        hint="Wait a minute, then try again.",
                    ) from None
                # A wrong key or model name will not fix itself; a server fault might
                if error.code < 500 or attempt == _ATTEMPTS:
                    break
            except Exception as error:  # timeouts and network faults
                logger.warning(
                    "model call failed type=%s attempt=%d", type(error).__name__, attempt
                )
            else:
                if response.text:
                    return response.text
                raise AppError(ErrorCode.AI_BAD_OUTPUT, "The AI gave no answer.", status_code=502)
        raise AppError(
            ErrorCode.AI_UNAVAILABLE,
            "The AI service could not be reached.",
            status_code=503,
            hint="Try again in a few minutes.",
        )
