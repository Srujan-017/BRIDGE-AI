"""Check everything the model said against the document before anyone sees it.

Nothing is hidden or rewritten. What cannot be confirmed is flagged.
"""

import re
from datetime import date

from rapidfuzz import fuzz

from app.ai.draft import DraftAnalysis, DraftChecklistItem, DraftKeyDetail, DraftSource
from app.schemas import (
    Analysis,
    ChecklistItem,
    EligibilityQuestion,
    GlossaryEntry,
    KeyDetail,
    Lang,
    OtherMentions,
    ReadingLevel,
    Section,
    Segment,
    SourceRef,
    Summary,
    Uncertainty,
)
from app.schemas.common import SEGMENT_ID_PATTERN
from app.trust.values import (
    find_amounts,
    find_dates,
    find_numbers,
    normalize,
    without_dates,
)

QUOTE_SCORE = 90

_DEADLINE_WORDS = [
    normalize(word)
    for word in [
        "deadline",
        "last date",
        "due date",
        "अंतिम तिथि",
        "आखिरी तारीख",
        "अंतिम तारीख",
        "ಕೊನೆಯ ದಿನ",
        "ಅಂತಿಮ ದಿನ",
    ]
]
_PERIOD = re.compile(r"\d+ ?(?:days?|weeks?|months?|hours?|दिन|घंटे|महीने|ದಿನ|ಗಂಟೆ|ತಿಂಗಳ)")


class _Document:
    def __init__(self, segments: list[Segment]):
        self.order = [s.id for s in segments]
        self.text = {s.id: normalize(s.text) for s in segments}
        self.full = " ".join(self.text.values())
        self.dates = find_dates(self.full)
        self.amounts = find_amounts(self.full)
        self.numbers = find_numbers(without_dates(self.full))

    def holds_quote(self, segment_id: str, quote: str) -> bool:
        """Is the quote in this segment, or running on from or into a neighbour?"""
        wanted = normalize(quote)
        if not wanted:
            return False
        at = self.order.index(segment_id)
        windows = [
            self.order[at : at + 1],
            self.order[at : at + 2],
            self.order[max(at - 1, 0) : at + 1],
        ]
        for window in windows:
            text = " ".join(self.text[i] for i in window)
            # Close wording is allowed (OCR, punctuation), but every number must be there
            if (
                len(text) >= len(wanted) * 0.9
                and find_numbers(wanted) <= find_numbers(text)
                and fuzz.partial_ratio(wanted, text) >= QUOTE_SCORE
            ):
                return True
        return False

    def sources(self, drafts: list[DraftSource]) -> list[SourceRef]:
        refs = []
        for draft in drafts:
            # A made-up ID that is not even shaped like one is dropped
            if not re.match(SEGMENT_ID_PATTERN, draft.segment_id):
                continue
            ok = draft.segment_id in self.text
            if ok and draft.quote:
                ok = self.holds_quote(draft.segment_id, draft.quote)
            refs.append(SourceRef(segment_id=draft.segment_id, quote=draft.quote, ok=ok))
        return refs

    def cited_text(self, refs: list[SourceRef]) -> str:
        return " ".join(self.text.get(ref.segment_id, "") for ref in refs)

    def unsupported_values(self, text: str) -> bool:
        """Does free text mention a date or amount the document never gives?"""
        said = normalize(text)
        for found in find_dates(said):
            year = found.year
            if not any(
                (d.month, d.day) in {(found.month, found.day), (found.day, found.month)}
                and (year is None or d.year in (None, year))
                for d in self.dates
            ):
                return True
        values = {a.value for a in self.amounts}
        return any(
            a.value not in values and a.value not in self.numbers for a in find_amounts(said)
        )


def verify(
    draft: DraftAnalysis,
    segments: list[Segment],
    lang: Lang,
    reading_level: ReadingLevel,
    today: date,
) -> Analysis:
    document = _Document(segments)
    details = [
        _check_detail(f"d{n}", item, document, today)
        for n, item in enumerate(draft.key_details, start=1)
    ]
    uncertainties = [
        Uncertainty(
            id=f"u{n}",
            severity=item.severity,
            message=item.message,
            sources=document.sources(item.sources),
        )
        for n, item in enumerate(draft.uncertainties, start=1)
    ]

    summary = Summary(text=draft.summary.text, sources=document.sources(draft.summary.sources))
    sections = [
        Section(
            id=f"s{n}",
            heading=item.heading,
            simple=item.simple,
            next=item.next,
            sources=document.sources(item.sources),
        )
        for n, item in enumerate(draft.sections, start=1)
    ]

    def warn(code: str, message: str, sources: list[SourceRef]) -> None:
        uncertainties.append(
            Uncertainty(
                id=f"u{len(uncertainties) + 1}",
                severity="warning",
                code=code,
                message=message,
                sources=sources,
            )
        )

    explanations = [(summary.text, summary.sources)] + [
        (f"{s.heading}. {s.simple} {s.next or ''}", s.sources) for s in sections
    ]
    checklist = [_check_step(n, item, document) for n, item in enumerate(draft.checklist, start=1)]
    eligibility = [
        EligibilityQuestion(
            id=f"e{n}", question=item.question, sources=document.sources(item.sources)
        )
        for n, item in enumerate(draft.eligibility, start=1)
    ]
    explanations += [(q.question, q.sources) for q in eligibility]
    for text, sources in explanations:
        if document.unsupported_values(text):
            warn(
                "EXPLANATION_VALUE",
                "The explanation mentions a date or amount that is not in the document.",
                sources,
            )
            break

    mentions_deadline = [
        i for i in document.order if any(w in document.text[i] for w in _DEADLINE_WORDS)
    ]
    # Not repeated when the model has already raised a point about the same sentence
    already = {ref.segment_id for item in uncertainties for ref in item.sources}
    if (
        mentions_deadline
        and not already & set(mentions_deadline)
        and not document.dates
        and not _PERIOD.search(document.full)
    ):
        warn(
            "DEADLINE_NOT_STATED",
            "A deadline is mentioned, but no date is given.",
            [SourceRef(segment_id=i, ok=True) for i in mentions_deadline[:3]],
        )

    return Analysis(
        lang=lang,
        reading_level=reading_level,
        document_type=draft.document_type,
        summary=summary,
        sections=sections,
        key_details=details,
        checklist=checklist,
        eligibility=eligibility,
        uncertainties=uncertainties,
        glossary=[GlossaryEntry(term=g.term, meaning=g.meaning) for g in draft.glossary],
        other_mentions=_other_mentions(document, details),
    )


def _check_detail(
    detail_id: str, item: DraftKeyDetail, document: _Document, today: date
) -> KeyDetail:
    sources = document.sources(item.sources)
    flags: list[str] = []
    if not sources or not all(ref.ok for ref in sources) or not any(r.quote for r in sources):
        flags.append("QUOTE_NOT_FOUND")

    cited = document.cited_text(sources)
    cited_dates = find_dates(cited)
    value = normalize(item.value)

    # Every date and number in the value must appear in the cited words
    supported = all(
        any(c.matches(date(d.year or c.year or 2000, d.month, d.day)) for c in cited_dates)
        for d in find_dates(value)
    )
    amounts = {a.value for a in find_amounts(cited)}
    numbers = find_numbers(without_dates(cited)) | amounts
    stated = {a.value for a in find_amounts(value)}
    plain = find_numbers(without_dates(value))
    for amount in find_amounts(value):
        plain -= find_numbers(amount.text)  # "2.5 lakh" is checked as an amount
    supported = supported and stated <= numbers and plain <= numbers

    normalized = item.normalized or None
    stated_dates = []
    if item.category == "date" and normalized:
        try:
            day = date.fromisoformat(normalized)
        except ValueError:
            supported = False
        else:
            stated_dates = [d for d in cited_dates if d.matches(day)]
            supported = supported and bool(stated_dates)
            if day < today:
                flags.append("DATE_PASSED")
    elif item.category == "amount" and normalized:
        found = find_numbers(normalize(normalized))
        # "No fee" is normalized to zero without any zero being written
        nothing_to_pay = found == {0} and not plain and not stated
        supported = supported and (nothing_to_pay or (bool(found) and found <= numbers))

    if not supported:
        flags.append("VALUE_NOT_IN_SOURCE")
    if item.category == "date":
        relevant = stated_dates or cited_dates
        if any(d.ambiguous for d in relevant):
            flags.append("AMBIGUOUS_DATE")

    return KeyDetail(
        id=detail_id,
        category=item.category,
        label=item.label,
        value=item.value,
        normalized=normalized,
        sources=sources,
        confidence=item.confidence,
        verified=not {"QUOTE_NOT_FOUND", "VALUE_NOT_IN_SOURCE"} & set(flags),
        flags=flags,
        note=item.note,
    )


def _check_step(order: int, item: DraftChecklistItem, document: _Document) -> ChecklistItem:
    sources = document.sources(item.sources)
    flags: list[str] = []
    if not sources or not all(ref.ok for ref in sources):
        flags.append("QUOTE_NOT_FOUND")

    cited = document.cited_text(sources)
    said = normalize(f"{item.action} {item.details or ''}")
    # A step may summarise, so check its dates and amounts against the whole document
    if document.unsupported_values(said):
        flags.append("VALUE_NOT_IN_SOURCE")

    due = None
    if item.due_date:
        try:
            day = date.fromisoformat(item.due_date)
        except ValueError:
            day = None
        # A date the cited words do not give is removed, not shown on a to-do list
        if day and any(d.matches(day) for d in find_dates(cited) or document.dates):
            due = day.isoformat()
        else:
            flags.append("DUE_DATE_REMOVED")

    return ChecklistItem(
        id=f"c{order}",
        order=order,
        action=item.action,
        details=item.details,
        due_date=due,
        sources=sources,
        verified=not flags,
        flags=flags,
        confirm_note=item.confirm_note,
    )


def _other_mentions(document: _Document, details: list[KeyDetail]) -> OtherMentions:
    """Dates and amounts in the document that none of the key details cover."""
    covered = " ".join(
        normalize(f"{d.value} {d.normalized or ''} " + " ".join(s.quote or "" for s in d.sources))
        for d in details
    )
    covered_dates = {(d.month, d.day) for d in find_dates(covered)}
    covered_numbers = find_numbers(without_dates(covered)) | {
        a.value for a in find_amounts(covered)
    }
    dates = [
        d.text
        for d in document.dates
        if not {(d.month, d.day), (d.day, d.month) if d.ambiguous else (d.month, d.day)}
        & covered_dates
    ]
    amounts = [a.text for a in document.amounts if a.value not in covered_numbers]
    return OtherMentions(dates=list(dict.fromkeys(dates)), amounts=list(dict.fromkeys(amounts)))
