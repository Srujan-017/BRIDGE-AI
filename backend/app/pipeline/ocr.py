"""Tesseract access. Phase 0 only needs to know which languages are installed."""

import shutil
import subprocess
from functools import lru_cache


@lru_cache
def available_ocr_languages(tesseract_cmd: str | None = None) -> tuple[str, ...]:
    """Installed Tesseract languages, or an empty tuple if Tesseract is not available."""
    executable = shutil.which(tesseract_cmd or "tesseract")
    if not executable:
        return ()
    try:
        result = subprocess.run(
            [executable, "--list-langs"], capture_output=True, text=True, timeout=10, check=True
        )
    except (OSError, subprocess.SubprocessError):
        return ()
    # Tesseract 4 prints the list on stderr, Tesseract 5 on stdout
    lines = (result.stdout or result.stderr).splitlines()
    names = (line.strip() for line in lines)
    # "osd" is orientation detection, not a language
    return tuple(sorted(n for n in names if n and n != "osd" and not n.startswith("List of")))
