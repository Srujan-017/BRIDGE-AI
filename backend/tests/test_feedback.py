import json
import logging

from fastapi.testclient import TestClient

from app.main import create_app
from tests.conftest import make_settings

REPORT = {
    "rating": 2,
    "comment": "Wrong date. Call 98765 43210 or me@example.com. Page 2 was fine.",
    "step": "results",
    "lang": "kn",
}


def test_a_report_is_saved_without_personal_numbers_or_addresses(tmp_path, caplog):
    path = tmp_path / "data" / "feedback.jsonl"
    client = TestClient(create_app(make_settings(feedback_file=path)))

    with caplog.at_level(logging.INFO, logger="bridgeai"):
        response = client.post("/api/feedback", json=REPORT)

    assert response.status_code == 204
    saved = json.loads(path.read_text(encoding="utf-8"))
    assert saved["comment"] == "Wrong date. Call [removed] or [removed] Page 2 was fine."
    assert (saved["rating"], saved["step"], saved["lang"]) == (2, "results", "kn")
    logged = "\n".join(r.getMessage() for r in caplog.records if r.name.startswith("bridgeai"))
    assert "rating=2" in logged
    assert "Wrong date" not in logged


def test_bad_reports_are_refused(tmp_path):
    client = TestClient(create_app(make_settings(feedback_file=tmp_path / "f.jsonl")))

    for change in [{"rating": 6}, {"comment": "x" * 501}, {"step": "elsewhere"}]:
        assert client.post("/api/feedback", json=REPORT | change).status_code == 422
    assert not (tmp_path / "f.jsonl").exists()


def test_when_it_cannot_be_saved_the_person_is_told(tmp_path):
    (tmp_path / "blocked").write_text("a file where the folder should be")
    client = TestClient(create_app(make_settings(feedback_file=tmp_path / "blocked" / "f.jsonl")))

    response = client.post("/api/feedback", json=REPORT)

    assert response.json()["error"]["code"] == "INTERNAL_ERROR"
