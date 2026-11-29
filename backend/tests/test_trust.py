"""The verifier: it must catch what a model gets wrong."""

from datetime import date

import pytest

from app.ai.draft import DraftAnalysis
from app.pipeline.segment import segment_pages
from app.trust.values import find_amounts, find_dates, normalize
from app.trust.verifier import verify

TODAY = date(2026, 11, 29)
NOTICE = (
    "The scholarship amount is Rs. 6,000 per year.\n"
    "Family income must not exceed Rs. 2,50,000.\n"
    "Last date: 03/01/2027. Late forms are rejected."
)


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("by 31/07/2027.", [(7, 31, 2027, False)]),
        ("on 31-07-27", [(7, 31, 2027, False)]),
        ("2027-07-31", [(7, 31, 2027, False)]),
        ("03.01.2027", [(1, 3, 2027, True)]),
        ("07/31/2027", [(7, 31, 2027, False)]),
        ("31st March 2027", [(3, 31, 2027, False)]),
        ("March 31, 2027", [(3, 31, 2027, False)]),
        ("15 aug", [(8, 15, None, False)]),
        ("३१ मार्च २०२७ तक", [(3, 31, 2027, False)]),
        ("೩೧ ಜುಲೈ ೨೦೨೭ ರೊಳಗೆ", [(7, 31, 2027, False)]),
        ("version 1.2.3, 5 marches, 45/13/2027", []),
    ],
)
def test_dates(text, expected):
    found = find_dates(normalize(text))

    assert [(d.month, d.day, d.year, d.ambiguous) for d in found] == expected


@pytest.mark.parametrize(
    ("text", "values"),
    [
        ("Rs. 6,000 and ₹2,50,000", [6000, 250000]),
        ("INR 500", [500]),
        ("Rs 2.5 lakh", [250000]),
        ("रु. ५०० और 2 करोड़ रुपये", [500, 20000000]),
        ("ರೂ. 450 ಮತ್ತು 3 ಲಕ್ಷ ರೂಪಾಯಿ", [450, 300000]),
        ("Class 9 to 12, hours 5", []),
    ],
)
def test_amounts(text, values):
    assert [a.value for a in find_amounts(normalize(text))] == values


def detail(category, value, segment, quote, normalized=None):
    return {
        "category": category,
        "label": "x",
        "value": value,
        "normalized": normalized,
        "sources": [{"segmentId": segment, "quote": quote}],
        "confidence": "high",
    }


def check(*details, text=NOTICE, summary="A notice.", uncertainties=(), checklist=()):
    draft = DraftAnalysis.model_validate(
        {
            "documentType": "Notice",
            "summary": {"text": summary, "sources": [{"segmentId": "p1-s1"}]},
            "sections": [],
            "keyDetails": list(details),
            "checklist": list(checklist),
            "eligibility": [],
            "uncertainties": list(uncertainties),
            "glossary": [],
        }
    )
    return verify(draft, segment_pages([(1, text)]), "en", "simple", TODAY)


def test_a_correct_amount_is_verified():
    result = check(detail("amount", "₹6,000 a year", "p1-s1", "amount is Rs. 6,000", "INR 6000"))

    assert result.key_details[0].verified
    assert result.key_details[0].flags == []


@pytest.mark.parametrize(
    ("value", "quote", "normalized"),
    [
        ("₹8,000 a year", "amount is Rs. 6,000", "INR 8000"),  # wrong value
        ("₹6,000", "amount is Rs. 8,000", "INR 6000"),  # altered quote
        ("₹6,000", "the government will pay you", "INR 6000"),  # invented quote
        ("₹6,000 for 2 years", "amount is Rs. 6,000", None),  # added number
    ],
)
def test_wrong_amounts_are_flagged(value, quote, normalized):
    result = check(detail("amount", value, "p1-s1", quote, normalized))

    assert not result.key_details[0].verified


def test_lakh_wording_matches_grouped_digits():
    result = check(
        detail("eligibility", "Income up to Rs. 2.5 lakh", "p1-s2", "exceed Rs. 2,50,000")
    )

    assert result.key_details[0].verified


@pytest.mark.parametrize("segment", ["p9-s9", "paragraph 2"])
def test_citations_must_exist(segment):
    result = check(detail("amount", "₹6,000", segment, "Rs. 6,000"))

    assert not result.key_details[0].verified


def test_an_ambiguous_date_is_noted():
    result = check(detail("date", "3 January 2027", "p1-s3", "Last date: 03/01/2027", "2027-01-03"))

    assert result.key_details[0].verified
    assert result.key_details[0].flags == ["AMBIGUOUS_DATE"]


def test_a_date_that_is_not_there_is_flagged():
    result = check(detail("date", "5 May 2027", "p1-s3", "Last date: 03/01/2027", "2027-05-05"))

    assert "VALUE_NOT_IN_SOURCE" in result.key_details[0].flags


def test_a_past_date_is_noted():
    text = "Apply by 31/03/2025."
    result = check(detail("date", text, "p1-s1", "by 31/03/2025", "2025-03-31"), text=text)

    assert result.key_details[0].flags == ["DATE_PASSED"]


def test_dates_and_amounts_the_model_skipped_are_listed():
    result = check(detail("amount", "₹6,000", "p1-s1", "Rs. 6,000"))

    assert result.other_mentions.dates == ["03/01/2027"]
    assert result.other_mentions.amounts == ["rs. 2,50,000"]


def test_an_invented_value_in_the_explanation_raises_a_warning():
    result = check(summary="You will get Rs. 50,000.")

    assert [u.code for u in result.uncertainties] == ["EXPLANATION_VALUE"]


def test_the_decks_sentence_is_flagged_as_having_no_deadline_date():
    text = (
        "Applicants must submit the completed form and the required supporting documents "
        "before the stated deadline."
    )

    result = check(text=text)

    assert [u.code for u in result.uncertainties] == ["DEADLINE_NOT_STATED"]
    assert result.uncertainties[0].sources[0].segment_id == "p1-s1"


@pytest.mark.parametrize(
    "text", ["The deadline is 31/03/2027.", "Meet the deadline of 30 days from receipt."]
)
def test_a_stated_deadline_is_not_flagged(text):
    assert check(text=text).uncertainties == []


def test_the_same_deadline_point_is_not_shown_twice():
    from_model = {"severity": "warning", "message": "No date.", "sources": [{"segmentId": "p1-s1"}]}

    result = check(text="Apply before the deadline.", uncertainties=[from_model])

    assert [u.message for u in result.uncertainties] == ["No date."]
