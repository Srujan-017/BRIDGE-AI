"""Split reviewed text into sentence-sized segments with stable IDs (p{page}-s{n})."""

import re
from collections.abc import Iterable

from app.schemas.common import Segment

# End punctuation (including the danda), with any closing quotes or brackets
_BOUNDARY = re.compile(r"""[.?!।॥]+["'”’)\]]*""")
_ENDS_SENTENCE = re.compile(r"""[.?!:।॥]["'”’)\]]*$""")

# Words that take a full stop without ending the sentence
_ABBREVIATION_LIST = """
    rs no nos dr mr mrs ms smt shri sri prof st sl sr jr ref govt dept dist addl asst dt viz
    e.g i.e vol fig approx ph tel jan feb mar apr jun jul aug sep sept oct nov dec
    रु सं डॉ श्री क्र दि पं
    ರೂ ಸಂ ಡಾ ಶ್ರೀ ದಿ
"""
_ABBREVIATIONS = frozenset(_ABBREVIATION_LIST.split())
# Single letters with dots: "S. K." or "G.O."
_INITIALS = re.compile(r"^(?:[A-Za-z]\.)*[A-Za-z]$")
# "1." or "a)." at the start of a line is a list marker
_LIST_MARKER = re.compile(r"^\(?(?:\d{1,2}|[A-Za-z])\)?\.$")


def segment_pages(pages: Iterable[tuple[int, str]]) -> list[Segment]:
    """Segments for (page number, text) pairs. Numbering restarts on each page."""
    return [
        Segment(id=f"p{page}-s{index}", page=page, text=sentence)
        for page, text in pages
        for index, sentence in enumerate(split_sentences(text), start=1)
    ]


def split_sentences(text: str) -> list[str]:
    return [sentence for block in _blocks(text) for sentence in _split_block(block)]


def _blocks(text: str) -> Iterable[str]:
    """Lines, with obviously wrapped lines joined back together."""
    block = ""
    for line in text.split("\n"):
        line = line.strip()
        # A lowercase start after an unfinished line means the sentence carried over
        if block and line[:1].isascii() and line[:1].islower() and not _ENDS_SENTENCE.search(block):
            block = f"{block} {line}"
            continue
        if block:
            yield block
        block = line
    if block:
        yield block


def _split_block(block: str) -> Iterable[str]:
    start = 0
    for match in _BOUNDARY.finditer(block):
        if _is_boundary(block, start, match):
            yield from _clean(block[start : match.end()])
            start = match.end()
    yield from _clean(block[start:])


def _is_boundary(block: str, start: int, match: re.Match[str]) -> bool:
    after = block[match.end() :]
    if "।" in match.group() or "॥" in match.group():
        return True
    # "3.5", "31.03.2026" and "www.example" are not sentence ends
    if after and not after[0].isspace():
        return False
    if not match.group().startswith("."):
        return True
    if after.lstrip()[:1].islower():
        return False
    if _LIST_MARKER.match(block[start : match.end()].strip()):
        return False
    words = block[start : match.start()].split()
    last = words[-1].lstrip("([\"'“‘") if words else ""
    return not (last.lower() in _ABBREVIATIONS or _INITIALS.match(last))


def _clean(piece: str) -> Iterable[str]:
    piece = piece.strip()
    # Skip rules and bullets that carry no words or numbers
    if any(ch.isalnum() for ch in piece):
        yield piece
