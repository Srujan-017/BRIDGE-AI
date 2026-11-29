"""Find dates, amounts and numbers in English, Kannada and Hindi text.

These are deliberately plain rules: they check the model, so they must not depend on one.
"""

import re
import unicodedata
from dataclasses import dataclass
from datetime import date

# Kannada and Devanagari digits to ASCII
_DIGITS = str.maketrans("೦೧೨೩೪೫೬೭೮೯०१२३४५६७८९", "01234567890123456789")

_MONTH_NAMES = [
    "january jan जनवरी ಜನವರಿ",
    "february feb फरवरी फ़रवरी ಫೆಬ್ರವರಿ ಫೆಬ್ರುವರಿ",
    "march mar मार्च ಮಾರ್ಚ್",
    "april apr अप्रैल ಏಪ್ರಿಲ್",
    "may मई ಮೇ",
    "june jun जून ಜೂನ್",
    "july jul जुलाई ಜುಲೈ",
    "august aug अगस्त ಆಗಸ್ಟ್",
    "september sep sept सितंबर सितम्बर ಸೆಪ್ಟೆಂಬರ್",
    "october oct अक्टूबर अक्तूबर ಅಕ್ಟೋಬರ್",
    "november nov नवंबर नवम्बर ನವೆಂಬರ್",
    "december dec दिसंबर दिसम्बर ಡಿಸೆಂಬರ್",
]


def ascii_digits(text: str) -> str:
    """Kannada and Devanagari digits as 0-9; the length does not change."""
    return text.translate(_DIGITS)


def normalize(text: str) -> str:
    """NFC, ASCII digits, single spaces, lower case."""
    text = unicodedata.normalize("NFC", text).translate(_DIGITS)
    return " ".join(text.split()).casefold()


MONTHS = {
    normalize(name): number
    for number, names in enumerate(_MONTH_NAMES, start=1)
    for name in names.split()
}
_MONTH = "|".join(sorted(map(re.escape, MONTHS), key=len, reverse=True))

_ISO = re.compile(r"(?<!\d)(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)")
_NUMERIC = re.compile(r"(?<![\d./-])(\d{1,2})([./-])(\d{1,2})\2(\d{4}|\d{2})(?![\d./-]*\d)")
# Month names must stand alone; \b does not work after Indian vowel signs
_END = r"(?![a-zऀ-ॿಀ-೿])"
_DAY_MONTH = re.compile(
    rf"(?<!\d)(\d{{1,2}})(?:st|nd|rd|th)?[ -]({_MONTH}){_END}\.?,?(?:[ -](\d{{4}}))?"
)
_MONTH_DAY = re.compile(
    rf"(?<![a-z])({_MONTH}){_END}\.? (\d{{1,2}})(?!\d)(?:st|nd|rd|th)?,?(?: (\d{{4}}))?"
)


@dataclass(frozen=True)
class FoundDate:
    text: str
    start: int
    end: int
    month: int
    day: int
    year: int | None
    ambiguous: bool = False  # 03/04 could be 3 April or 4 March

    def matches(self, other: date) -> bool:
        if self.year not in (None, other.year):
            return False
        if (self.month, self.day) == (other.month, other.day):
            return True
        return self.ambiguous and (self.day, self.month) == (other.month, other.day)


def _valid(month: int, day: int, year: int | None) -> bool:
    try:
        date(year or 2000, month, day)
    except ValueError:
        return False
    return True


def find_dates(text: str) -> list[FoundDate]:
    """Dates in already-normalized text. Numeric dates are read day first, as in India."""
    found: list[FoundDate] = []

    def add(match, month, day, year, ambiguous=False):
        overlaps = any(match.start() < d.end and d.start < match.end() for d in found)
        if not overlaps and _valid(month, day, year):
            found.append(
                FoundDate(
                    match.group().strip(" ,."),
                    match.start(),
                    match.end(),
                    month,
                    day,
                    year,
                    ambiguous,
                )
            )

    for m in _ISO.finditer(text):
        add(m, int(m[2]), int(m[3]), int(m[1]))
    for m in _NUMERIC.finditer(text):
        day, month = int(m[1]), int(m[3])
        year = int(m[4]) + (2000 if len(m[4]) == 2 else 0)
        if month > 12 >= day:  # written month first
            day, month = month, day
        add(m, month, day, year, ambiguous=day <= 12 and month <= 12 and day != month)
    for m in _DAY_MONTH.finditer(text):
        add(m, MONTHS[m[2]], int(m[1]), int(m[3]) if m[3] else None)
    for m in _MONTH_DAY.finditer(text):
        add(m, MONTHS[m[1]], int(m[2]), int(m[3]) if m[3] else None)
    return sorted(found, key=lambda d: d.start)


_NUMBER = r"\d+(?:,\d+)*(?:\.\d+)?"
_SCALES = {
    "thousand": 1_000,
    "lakh": 100_000,
    "lakhs": 100_000,
    "lac": 100_000,
    "crore": 10_000_000,
    "crores": 10_000_000,
    "हज़ार": 1_000,
    "हजार": 1_000,
    "लाख": 100_000,
    "करोड़": 10_000_000,
    "ಸಾವಿರ": 1_000,
    "ಲಕ್ಷ": 100_000,
    "ಕೋಟಿ": 10_000_000,
}
_SCALES = {normalize(word): value for word, value in _SCALES.items()}
_SCALE = "|".join(sorted(map(re.escape, _SCALES), key=len, reverse=True))
_CURRENCY = "|".join(
    re.escape(normalize(w)) for w in ["₹", "rs.", "rs", "inr", "रु.", "रु", "ರೂ.", "ರೂ"]
)
_UNIT = "|".join(re.escape(normalize(w)) for w in ["rupees", "रुपये", "रुपए", "ರೂಪಾಯಿ"])
_AMOUNT = re.compile(
    rf"(?<![a-z])(?:{_CURRENCY}) ?({_NUMBER})(?: ?({_SCALE}))?"
    rf"|({_NUMBER})(?: ?({_SCALE}))? ?(?:{_UNIT})"
)


@dataclass(frozen=True)
class FoundAmount:
    text: str
    value: float


def find_amounts(text: str) -> list[FoundAmount]:
    """Rupee amounts in already-normalized text, including lakh and crore wording."""
    amounts = []
    for m in _AMOUNT.finditer(text):
        number, scale = (m[1], m[2]) if m[1] else (m[3], m[4])
        value = float(number.replace(",", "")) * _SCALES.get(scale or "", 1)
        amounts.append(FoundAmount(m.group().strip(" ,."), value))
    return amounts


def find_numbers(text: str) -> set[float]:
    """Every number in already-normalized text, with grouping commas removed."""
    return {float(n.replace(",", "")) for n in re.findall(_NUMBER, text)}


def without_dates(text: str) -> str:
    for found in reversed(find_dates(text)):
        text = f"{text[: found.start]} {text[found.end :]}"
    return text
