"""Hide personal numbers from the AI, and put them back in its reply.

The model sees tokens such as [PHONE_1]. The mapping lives only for one request.
"""

import re
from collections.abc import Iterator

from app.ai.provider import LLMProvider
from app.trust.values import ascii_digits

# Order matters: the more specific patterns come first
_PATTERNS = [
    ("EMAIL", re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")),
    ("PAN", re.compile(r"(?<![A-Za-z0-9])[A-Z]{5}\d{4}[A-Z](?![A-Za-z0-9])")),
    ("PHONE", re.compile(r"(?<![\d,./-])(?:\+91[ -]?)?[6-9]\d{4}[ -]?\d{5}(?![\d,./-]\d|\d)")),
    ("AADHAAR", re.compile(r"(?<![\d,./-])\d{4}[ -]?\d{4}[ -]?\d{4}(?![\d,./-]\d|\d)")),
    ("ACCOUNT", re.compile(r"(?<![\d,./-])\d{9,18}(?![\d,./-]\d|\d)")),
]
# A long number written as money is an amount, not an account
_MONEY_BEFORE = re.compile(r"(?:₹|Rs\.?|INR|रु\.?|ರೂ\.?)\s*$")
_TOKEN = re.compile(r"\[(?:EMAIL|PAN|PHONE|AADHAAR|ACCOUNT)_\d+\]")

NOTE = (
    "\nWords in square brackets such as [PHONE_1] or [ACCOUNT_1] stand for private details. "
    "Copy them exactly where needed and never guess what they hide.\n"
)


class Masker:
    def __init__(self) -> None:
        self.originals: dict[str, str] = {}
        self._tokens: dict[str, str] = {}

    def mask(self, text: str) -> str:
        for kind, pattern in _PATTERNS:
            # Kannada and Devanagari digits match too: the swap keeps every position
            plain = ascii_digits(text)
            pieces, last = [], 0
            for match in pattern.finditer(plain):
                if kind not in ("EMAIL", "PAN") and _MONEY_BEFORE.search(plain[: match.start()]):
                    continue
                original = text[match.start() : match.end()]
                token = self._tokens.get(original)
                if token is None:
                    number = sum(t.startswith(f"[{kind}_") for t in self.originals) + 1
                    token = f"[{kind}_{number}]"
                    self._tokens[original] = token
                    self.originals[token] = original
                pieces += [text[last : match.start()], token]
                last = match.end()
            text = "".join(pieces) + text[last:]
        return text

    def unmask(self, text: str) -> str:
        return _TOKEN.sub(lambda m: self.originals.get(m.group(), m.group()), text)


class MaskingProvider:
    """Wraps a model so that every prompt is masked and every reply restored."""

    def __init__(self, inner: LLMProvider):
        self.inner = inner

    def generate_json(self, *, system: str, prompt: str, schema: dict) -> str:
        masker = Masker()
        masked = masker.mask(prompt)
        if masker.originals:
            system += NOTE
        reply = self.inner.generate_json(system=system, prompt=masked, schema=schema)
        # Originals hold only letters, digits and punctuation that are safe inside JSON
        return masker.unmask(reply)

    def stream_text(self, *, system: str, prompt: str) -> Iterator[str]:
        masker = Masker()
        masked = masker.mask(prompt)
        if masker.originals:
            system += NOTE
        held = ""
        for piece in self.inner.stream_text(system=system, prompt=masked):
            held += piece
            # Keep back a token that has only half arrived
            cut = held.rfind("[")
            if cut == -1 or "]" in held[cut:] or len(held) - cut > 20:
                cut = len(held)
            if cut:
                yield masker.unmask(held[:cut])
                held = held[cut:]
        if held:
            yield masker.unmask(held)
