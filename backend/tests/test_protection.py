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


@pytest.mark.parametrize(
    ("hops", "second_status"),
    [(0, 429), (1, 200)],  # without a trusted proxy the header is ignored
)
def test_behind_a_proxy_each_caller_has_their_own_limit(hops, second_status):
    app = create_app(make_settings(rate_limit="1/minute", trusted_proxy_hops=hops))
    client = TestClient(app)

    def post(forwarded):
        return client.post(
            "/api/extract/text", json={"text": "x"}, headers={"X-Forwarded-For": forwarded}
        ).status_code

    assert post("1.1.1.1") == 200
    assert post("2.2.2.2") == second_status


def test_a_made_up_forwarded_address_does_not_reset_the_limit():
    client = TestClient(create_app(make_settings(rate_limit="1/minute", trusted_proxy_hops=1)))
    body = {"text": "x"}

    first = client.post(
        "/api/extract/text", json=body, headers={"X-Forwarded-For": "9.9.9.9, 5.5.5.5"}
    )
    again = client.post(
        "/api/extract/text", json=body, headers={"X-Forwarded-For": "8.8.8.8, 5.5.5.5"}
    )

    assert (first.status_code, again.status_code) == (200, 429)
