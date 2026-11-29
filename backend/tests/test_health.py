import pytest
from fastapi.testclient import TestClient

from app.api import health as health_api
from app.main import create_app
from tests.conftest import make_settings


@pytest.fixture(autouse=True)
def fake_tesseract(monkeypatch):
    monkeypatch.setattr(health_api, "available_ocr_languages", lambda _: ("eng", "hin", "kan"))


def test_health_reports_status_and_languages(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "version": "0.1.0",
        "ocrLanguages": ["eng", "hin", "kan"],
        "modelConfigured": False,
        "limits": {
            "maxUploadMb": 10,
            "maxRequestMb": 40,
            "maxFiles": 10,
            "maxPages": 15,
            "maxChars": 60000,
        },
    }
    assert response.headers["x-request-id"]


def test_model_is_configured_only_with_key_and_model():
    key_only = TestClient(create_app(make_settings(gemini_api_key="test-key")))
    both = TestClient(
        create_app(make_settings(gemini_api_key="test-key", gemini_model="test-model"))
    )

    assert key_only.get("/api/health").json()["modelConfigured"] is False
    assert both.get("/api/health").json()["modelConfigured"] is True
    assert "test-key" not in both.get("/api/health").text


def test_cors_allows_only_listed_origins(client):
    allowed = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
    other = client.get("/api/health", headers={"Origin": "https://evil.example"})

    assert allowed.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert "access-control-allow-origin" not in other.headers
