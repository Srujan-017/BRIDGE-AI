"""Clean-up and limits for text, whether pasted or from a .txt file."""

import unicodedata

from app.errors import AppError, ErrorCode


def normalize_text(text: str) -> str:
    """NFC, Unix line endings, no control characters.

    Joiners (ZWJ/ZWNJ) are format characters, not controls, and stay: they change how
    Kannada and Devanagari letters are shaped.
    """
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = "".join(
        ch for ch in text if ch in "\n\t" or (unicodedata.category(ch) != "Cc" and ch != "﻿")
    )
    return unicodedata.normalize("NFC", text).strip()


def check_text(text: str, max_chars: int) -> str:
    cleaned = normalize_text(text)
    if not any(ch.isalnum() for ch in cleaned):
        raise AppError(
            ErrorCode.EMPTY_TEXT,
            "There is no text to read.",
            hint="Paste or type the words from your document.",
        )
    if len(cleaned) > max_chars:
        raise AppError(
            ErrorCode.TEXT_TOO_LONG,
            f"The text is longer than {max_chars:,} characters.",
            status_code=413,
            hint="Use one document, or only the pages you need.",
        )
    return cleaned
