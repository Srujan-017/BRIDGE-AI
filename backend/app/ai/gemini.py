"""Gemini through Google's SDK. The API key stays on the server."""

import logging
from collections.abc import Callable, Iterator

from google import genai
from google.genai import errors, types

from app.config import Settings
from app.errors import AppError, ErrorCode

logger = logging.getLogger("bridgeai.ai")

_TIMEOUT_MS = 60_000


class GeminiProvider:
    def __init__(self, settings: Settings, client=None):
        if not settings.model_configured:
            raise AppError(
                ErrorCode.AI_UNAVAILABLE,
                "The AI model is not set up on this server.",
                status_code=503,
                hint="Add GEMINI_API_KEY and GEMINI_MODEL to backend/.env.",
            )
        models = settings.models
        # With nothing to fall back to, try the one model twice
        self.models = models if len(models) > 1 else models * 2
        self.thinking_level = settings.gemini_thinking_level
        self.client = client or genai.Client(
            api_key=settings.gemini_api_key.get_secret_value(),
            http_options=types.HttpOptions(timeout=_TIMEOUT_MS),
        )

    def _config(self, system: str, **extra) -> types.GenerateContentConfig:
        return types.GenerateContentConfig(
            system_instruction=system,
            temperature=0.2,
            thinking_config=types.ThinkingConfig(thinking_level=self.thinking_level)
            if self.thinking_level
            else None,
            **extra,
        )

    def _first_that_works(self, call: Callable[[str], object]):
        """Run `call` with each model in turn until one answers."""
        busy = False
        for attempt, model in enumerate(self.models, start=1):
            try:
                return call(model)
            except errors.APIError as error:
                # Only the status: the message could quote the request
                logger.warning("model error status=%s attempt=%d", error.code, attempt)
                busy = error.code == 429
                # A wrong key or request will not fix itself. A busy or missing model might
                # be covered by the next one.
                if error.code not in (404, 429) and error.code < 500:
                    break
                # Asking the same busy model again straight away only wastes quota
                if error.code in (404, 429) and len(set(self.models)) == 1:
                    break
            except Exception as error:  # timeouts and network faults
                logger.warning(
                    "model call failed type=%s attempt=%d", type(error).__name__, attempt
                )
        if busy:
            raise AppError(
                ErrorCode.RATE_LIMITED,
                "The AI service is busy.",
                status_code=429,
                hint="Wait a minute, then try again.",
            )
        raise _unavailable()

    def generate_json(self, *, system: str, prompt: str, schema: dict) -> str:
        config = self._config(
            system, response_mime_type="application/json", response_json_schema=schema
        )
        response = self._first_that_works(
            lambda model: self.client.models.generate_content(
                model=model, contents=prompt, config=config
            )
        )
        if not response.text:
            raise _no_answer()
        return response.text

    def stream_text(self, *, system: str, prompt: str) -> Iterator[str]:
        config = self._config(system)

        def start(model: str):
            stream = iter(
                self.client.models.generate_content_stream(
                    model=model, contents=prompt, config=config
                )
            )
            # Errors only surface with the first piece, while another model can still be tried
            return next(stream, None), stream

        first, rest = self._first_that_works(start)
        if first is None:
            raise _no_answer()
        if first.text:
            yield first.text
        try:
            for chunk in rest:
                if chunk.text:
                    yield chunk.text
        except Exception as error:
            logger.warning("model stream broke type=%s", type(error).__name__)
            raise _unavailable() from None


def _no_answer() -> AppError:
    return AppError(ErrorCode.AI_BAD_OUTPUT, "The AI gave no answer.", status_code=502)


def _unavailable() -> AppError:
    return AppError(
        ErrorCode.AI_UNAVAILABLE,
        "The AI service could not be reached.",
        status_code=503,
        hint="Try again in a few minutes.",
    )
