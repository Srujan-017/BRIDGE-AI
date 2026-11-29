"""How a model's explanation is marked against a golden document."""

import json
from datetime import date
from pathlib import Path

from app.trust.values import find_amounts, find_dates, normalize

GOLDEN = Path(__file__).parent / "golden"


def load_documents() -> list[dict]:
    return [
        doc
        for path in sorted(GOLDEN.glob("*.json"))
        for doc in json.loads(path.read_text(encoding="utf-8"))
    ]


def _dates_in(text: str, gold: list[date]) -> tuple[set[date], int]:
    """(gold dates mentioned, number of mentions that match no gold date)."""
    found, wrong = set(), 0
    for mention in find_dates(normalize(text)):
        hits = [g for g in gold if mention.matches(g)]
        found.update(hits[:1])
        wrong += not hits
    return found, wrong


def _amounts_in(text: str, gold: set[float]) -> tuple[set[float], int]:
    values = [a.value for a in find_amounts(normalize(text))]
    # "No fee" may be written as zero rupees
    return {v for v in values if v in gold}, sum(1 for v in values if v not in gold and v != 0)


def score_analysis(doc: dict, response: dict) -> dict:
    analysis = response["analysis"]
    gold_dates = [date.fromisoformat(d) for d in doc["dates"]]
    gold_amounts = {float(a) for a in doc["amounts"]}
    found_dates: set[date] = set()
    found_amounts: set[float] = set()
    unflagged_wrong: list[str] = []
    wrong_flagged = 0

    # Everything the person reads, with whether the app warned about it
    explanation_flagged = any(
        u.get("code") == "EXPLANATION_VALUE" for u in analysis["uncertainties"]
    )
    shown = [(analysis["summary"]["text"], explanation_flagged)]
    shown += [
        (f"{s['heading']}. {s['simple']} {s['next'] or ''}", explanation_flagged)
        for s in analysis["sections"]
    ]
    shown += [
        (f"{c['action']} {c['details'] or ''} {c['dueDate'] or ''}", bool(c["flags"]))
        for c in analysis["checklist"]
    ]
    shown += [
        (f"{d['value']} {d['normalized'] if d['category'] == 'date' else ''}", bool(d["flags"]))
        for d in analysis["keyDetails"]
    ]

    for text, flagged in shown:
        dates, wrong_dates = _dates_in(text, gold_dates)
        amounts, wrong_amounts = _amounts_in(text, gold_amounts)
        found_dates |= dates
        found_amounts |= amounts
        if wrong_dates + wrong_amounts:
            if flagged:
                wrong_flagged += 1
            else:
                unflagged_wrong.append(text.strip()[:120])
    for detail in analysis["keyDetails"]:
        if detail["category"] == "amount" and detail["normalized"]:
            found_amounts |= _amounts_in(f"{detail['normalized']}", gold_amounts)[0]

    # Citations: does each quoted or cited sentence really exist and match?
    refs = [
        ref
        for group in ("keyDetails", "checklist", "sections", "eligibility")
        for item in analysis[group]
        for ref in item["sources"]
    ]

    details_text = normalize(
        " ".join(f"{d['label']} {d['value']}" for d in analysis["keyDetails"])
        + " "
        + " ".join(f"{c['action']} {c['details'] or ''}" for c in analysis["checklist"])
    )
    mentioned = [
        any(normalize(word) in details_text for word in group) for group in doc["must_mention"]
    ]

    return {
        "dates_found": len(found_dates),
        "dates_total": len(gold_dates),
        "amounts_found": len(found_amounts),
        "amounts_total": len(gold_amounts),
        "mentions_found": sum(mentioned),
        "mentions_total": len(mentioned),
        "citations_ok": sum(1 for r in refs if r["ok"]),
        "citations_total": len(refs),
        "unflagged_wrong": unflagged_wrong,
        "wrong_but_flagged": wrong_flagged,
        "trap_caught": trap_caught(doc, response),
    }


def trap_caught(doc: dict, response: dict) -> bool:
    """Was the planted difficulty brought to the person's attention?"""
    analysis, trap = response["analysis"], doc["trap"]
    flags = {flag for d in analysis["keyDetails"] for flag in d["flags"]}
    if trap["kind"] == "ambiguous_date":
        return "AMBIGUOUS_DATE" in flags
    if trap["kind"] == "past_date" and "DATE_PASSED" in flags:
        return True
    marker = trap.get("near") or ""
    about = {s["id"] for s in response["segments"] if marker and marker in s["text"]}
    return any(
        not marker or about & {ref["segmentId"] for ref in u["sources"]}
        for u in analysis["uncertainties"]
    )


def score_answer(doc: dict, question: dict | str, answer: dict) -> dict:
    answerable = isinstance(question, dict)
    result = {"answerable": answerable, "right": answer["foundInDocument"] == answerable}
    if answerable and answer["foundInDocument"]:
        said = normalize(answer["text"])
        result["right"] = any(normalize(word) in said for word in question["any"])
        result["verified"] = answer["verified"]
    return result


def character_error_rate(expected: str, found: str) -> float:
    a, b = " ".join(expected.split()), " ".join(found.split())
    previous = list(range(len(b) + 1))
    for i, x in enumerate(a, start=1):
        current = [i]
        for j, y in enumerate(b, start=1):
            current.append(min(previous[j] + 1, current[-1] + 1, previous[j - 1] + (x != y)))
        previous = current
    return previous[-1] / max(len(a), 1)
