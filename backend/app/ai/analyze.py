"""Reviewed text in, checked explanation out."""

import logging
from datetime import date

from pydantic import ValidationError

from app.ai.draft import DraftAnalysis
from app.ai.prompts import SYSTEM, VERSION, analyze_prompt
from app.ai.provider import LLMProvider
from app.errors import AppError, ErrorCode
from app.schemas import Analysis, Lang, ReadingLevel, Segment
from app.trust.verifier import verify

logger = logging.getLogger("bridgeai.ai")


def analyze(
    provider: LLMProvider,
    segments: list[Segment],
    lang: Lang,
    reading_level: ReadingLevel,
    about: str | None = None,
    today: date | None = None,
) -> Analysis:
    prompt = analyze_prompt(segments, lang, reading_level, about)
    schema = DraftAnalysis.model_json_schema()
    # A model sometimes returns broken JSON once, so ask a second time
    for attempt in (1, 2):
        reply = provider.generate_json(system=SYSTEM, prompt=prompt, schema=schema)
        try:
            draft = DraftAnalysis.model_validate_json(reply)
        except ValidationError as error:
            # Count the problems only: the details would contain document text
            logger.warning(
                "bad model output prompt=%s problems=%d attempt=%d",
                VERSION,
                error.error_count(),
                attempt,
            )
            continue
        return verify(draft, segments, lang, reading_level, today or date.today())
    raise AppError(
        ErrorCode.AI_BAD_OUTPUT,
        "The explanation did not come out properly.",
        status_code=502,
        hint="Try again.",
    )
