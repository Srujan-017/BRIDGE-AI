"""Which of the three languages a text is mostly written in, judged by its script."""

import unicodedata
from typing import Literal

from app.schemas.common import Lang


def detect_language(text: str) -> Lang | Literal["other"]:
    kannada = devanagari = latin = total = 0
    for ch in text:
        # Letters and vowel signs only: digits and punctuation say nothing about language
        if unicodedata.category(ch)[0] not in "LM":
            continue
        total += 1
        if "ಀ" <= ch <= "೿":
            kannada += 1
        elif "ऀ" <= ch <= "ॿ":
            devanagari += 1
        elif ch.isascii():
            latin += 1

    if total == 0:
        return "other"
    # Indian official documents mix in many English words, so a smaller share is enough
    if max(kannada, devanagari) / total >= 0.3:
        return "kn" if kannada >= devanagari else "hi"
    return "en" if latin / total >= 0.6 else "other"
