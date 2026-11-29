"""The one thing features need from a language model, so providers can be swapped."""

from collections.abc import Iterator
from typing import Protocol


class LLMProvider(Protocol):
    def generate_json(self, *, system: str, prompt: str, schema: dict) -> str:
        """Return the model's reply as JSON text that should match `schema`.

        Raises AppError (AI_UNAVAILABLE, RATE_LIMITED or AI_BAD_OUTPUT).
        """
        ...

    def stream_text(self, *, system: str, prompt: str) -> Iterator[str]:
        """The reply as plain text, in pieces. Raises the same errors."""
        ...
