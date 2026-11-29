import pytest
from pydantic import ValidationError

from app.schemas import Analysis, Segment, SourceRef, Summary
from scripts.export_openapi import build_schema


def test_json_uses_camel_case():
    analysis = Analysis(
        lang="en",
        reading_level="simple",
        document_type="Notice",
        summary=Summary(text="Hello", sources=[SourceRef(segment_id="p1-s1")]),
    )
    data = analysis.model_dump(mode="json")

    assert data["readingLevel"] == "simple"
    assert data["summary"]["sources"][0]["segmentId"] == "p1-s1"
    assert data["otherMentions"] == {"dates": [], "amounts": []}
    assert Analysis.model_validate(data) == analysis


@pytest.mark.parametrize("bad_id", ["s1", "p0-s1", "p1-s0", "p1s1", "p1-s1 "])
def test_segment_ids_must_have_page_and_number(bad_id):
    with pytest.raises(ValidationError):
        Segment(id=bad_id, page=1, text="x")


def test_openapi_includes_contracts_and_error_envelope():
    schemas = build_schema()["components"]["schemas"]

    expected = {"HealthResponse", "ErrorResponse", "ExtractionResult", "AnalyzeResponse", "Answer"}
    assert expected <= schemas.keys()
    assert "segmentId" in schemas["SourceRef"]["properties"]
