import logging

from fastapi.testclient import TestClient

from app.errors import AppError, ErrorCode

SECRET = "aadhaar-1234-5678-9012"


def app_logs(caplog) -> str:
    return "\n".join(r.getMessage() for r in caplog.records if r.name.startswith("bridgeai"))


def test_unknown_route_uses_the_error_envelope(client):
    response = client.get("/api/nope")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NOT_FOUND"


def test_app_error_is_returned_with_its_code_and_hint(app):
    @app.get("/boom")
    def boom():
        raise AppError(ErrorCode.FILE_TOO_LARGE, "Too big.", status_code=413, hint="Shrink it.")

    response = TestClient(app).get("/boom")

    assert response.status_code == 413
    assert response.json() == {
        "error": {
            "code": "FILE_TOO_LARGE",
            "message": "Too big.",
            "hint": "Shrink it.",
            "fileIndex": None,
        }
    }


def test_validation_error_names_the_field_but_not_the_value(app):
    @app.get("/number")
    def number(count: int):
        return count

    response = TestClient(app).get("/number", params={"count": SECRET})

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "INVALID_REQUEST"
    assert "query.count" in response.json()["error"]["hint"]
    assert SECRET not in response.text


def test_unexpected_errors_never_leak_their_message(app, caplog):
    @app.get("/crash")
    def crash():
        raise RuntimeError(SECRET)

    with caplog.at_level(logging.DEBUG, logger="bridgeai"):
        response = TestClient(app).get("/crash", headers={"Origin": "http://localhost:5173"})

    assert response.status_code == 500
    assert response.json()["error"]["code"] == "INTERNAL_ERROR"
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert SECRET not in response.text
    assert "type=RuntimeError" in app_logs(caplog)
    assert SECRET not in app_logs(caplog)


def test_request_log_has_the_route_but_no_user_input(client, caplog):
    with caplog.at_level(logging.INFO, logger="bridgeai"):
        client.get("/api/health", params={"q": SECRET})
        client.get(f"/{SECRET}")

    assert "route=/api/health status=200" in app_logs(caplog)
    assert "route=<unmatched> status=404" in app_logs(caplog)
    assert SECRET not in app_logs(caplog)
