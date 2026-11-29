"""The golden set must agree with itself, and the marking must catch what it claims to."""

import sys
from datetime import date
from pathlib import Path

import pytest

EVAL = Path(__file__).resolve().parents[2] / "eval"
if not EVAL.exists():
    pytest.skip("the eval folder is not here (Docker image)", allow_module_level=True)
sys.path.insert(0, str(EVAL))

from scoring import (  # noqa: E402
    character_error_rate,
    load_documents,
    score_analysis,
    score_answer,
)

from app.pipeline.script_detect import detect_language  # noqa: E402
from app.trust.values import find_amounts, find_dates, normalize  # noqa: E402

DOCUMENTS = load_documents()


def test_the_set_covers_every_situation_in_every_language():
    pairs = {(d["persona"], d["lang"]) for d in DOCUMENTS}

    assert len(DOCUMENTS) == len(pairs) == 12


@pytest.mark.parametrize("doc", DOCUMENTS, ids=lambda d: d["id"])
def test_each_documents_facts_are_in_its_text(doc):
    text = normalize(doc["text"])

    dates = {(d.year, d.month, d.day) for d in find_dates(text)}
    assert dates == {tuple(map(int, d.split("-"))) for d in doc["dates"]}
    assert {a.value for a in find_amounts(text)} == set(map(float, doc["amounts"]))
    assert detect_language(doc["text"]) == doc["lang"]
    for group in doc["must_mention"]:
        assert any(normalize(word) in text for word in group), group
    if marker := doc["trap"].get("near"):
        assert marker in doc["text"]


def response(value="₹500", flags=(), uncertainties=(), found_quote=True):
    ref = {"segmentId": "p1-s1", "quote": "x", "ok": found_quote}
    return {
        "segments": [{"id": "p1-s1", "page": 1, "text": "Pay before the deadline."}],
        "analysis": {
            "summary": {"text": "Pay.", "sources": []},
            "sections": [],
            "checklist": [],
            "eligibility": [],
            "uncertainties": list(uncertainties),
            "keyDetails": [
                {
                    "category": "amount",
                    "label": "Fee",
                    "value": value,
                    "normalized": None,
                    "flags": list(flags),
                    "sources": [ref],
                }
            ],
        },
    }


DOC = {
    "dates": [],
    "amounts": [500],
    "must_mention": [["fee"]],
    "trap": {"kind": "deadline_not_stated", "near": "deadline"},
}


def test_a_right_value_scores_and_a_wrong_one_is_reported():
    good = score_analysis(DOC, response())
    bad = score_analysis(DOC, response("₹900"))
    warned = score_analysis(DOC, response("₹900", flags=["VALUE_NOT_IN_SOURCE"]))

    assert (good["amounts_found"], good["unflagged_wrong"], good["mentions_found"]) == (1, [], 1)
    assert len(bad["unflagged_wrong"]) == 1
    assert (warned["unflagged_wrong"], warned["wrong_but_flagged"]) == ([], 1)


def test_the_planted_difficulty_must_be_raised_about_the_right_sentence():
    about = {"code": None, "message": "no date", "sources": [{"segmentId": "p1-s1"}]}
    elsewhere = {"code": None, "message": "other", "sources": [{"segmentId": "p1-s9"}]}

    assert score_analysis(DOC, response(uncertainties=[about]))["trap_caught"]
    assert not score_analysis(DOC, response(uncertainties=[elsewhere]))["trap_caught"]


def test_answers_are_marked():
    question = {"q": "Fee?", "any": ["500"]}
    said = {"foundInDocument": True, "text": "It is ५०० rupees.", "verified": True}
    silent = {"foundInDocument": False, "text": "", "verified": True}

    assert score_answer(DOC, question, said)["right"]
    assert not score_answer(DOC, question, silent)["right"]
    assert score_answer(DOC, "Weather?", silent)["right"]
    assert not score_answer(DOC, "Weather?", said)["right"]


def test_character_error_rate():
    assert character_error_rate("abcd", "abcd") == 0
    assert character_error_rate("abcd", "abed") == 0.25
    assert character_error_rate("abcd", "") == 1


def test_the_past_date_in_the_set_is_still_past():
    for doc in DOCUMENTS:
        if doc["trap"]["kind"] == "past_date":
            assert date.fromisoformat(doc["dates"][0]) < date.today()
