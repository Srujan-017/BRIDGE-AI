import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.main import create_app
from app.protection import RateLimitMiddleware, parse_rate_limit
from tests.conftest import make_settings


def test_posting_too_often_is_refused_with_a_wait_time():
    client = TestClient(create_app(make_settings(rate_limit="2/minute")))
    body = {"text": "Submit the form."}

    statuses = [client.post("/api/extract/text", json=body).status_code for _ in range(2)]
    refused = client.post(
        "/api/extract/text", json=body, headers={"Origin": "http://localhost:5173"}
    )

    assert statuses == [200, 200]
    assert refused.status_code == 429
    assert refused.json()["error"]["code"] == "RATE_LIMITED"
    assert 0 < int(refused.headers["retry-after"]) <= 60
    assert refused.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert client.get("/api/health").status_code == 200  # reading is not limited


def test_the_window_slides():
    now = [100.0]
    limiter = RateLimitMiddleware(app=None, limit="2/minute", clock=lambda: now[0])

    assert limiter._wait_time("a") == 0
    now[0] += 30
    assert limiter._wait_time("a") == 0
    assert limiter._wait_time("a") == 30
    assert limiter._wait_time("b") == 0  # each client has its own count
    now[0] += 31
    assert limiter._wait_time("a") == 0


def test_rate_limit_format():
    assert parse_rate_limit("30/minute") == (30, 60)
    for bad in ["30", "0/minute", "many/minute", "5/day"]:
        with pytest.raises(ValueError):
            parse_rate_limit(bad)
    with pytest.raises(ValidationError):
        make_settings(rate_limit="lots")
