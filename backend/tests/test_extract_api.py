import logging

from fastapi.testclient import TestClient

from app.main import create_app
from tests import files
from tests.conftest import make_settings


def client_with(**settings) -> TestClient:
    return TestClient(create_app(make_settings(**settings)))


def upload(client: TestClient, *items: tuple[str, bytes]):
    return client.post("/api/extract", files=[("files", (name, data)) for name, data in items])


def test_pasted_text_is_cleaned_and_its_language_detected(client):
    response = client.post("/api/extract/text", json={"text": "  ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.\r\n\x07 "})

    assert response.status_code == 200
    body = response.json()
    assert body["sourceType"] == "text"
    assert body["detectedLanguage"] == "kn"
    assert body["pages"][0]["text"] == "ಅರ್ಜಿ ಸಲ್ಲಿಸಿ."
    assert body["warnings"] == []


def test_empty_and_overlong_text_are_rejected():
    client = client_with(max_chars=20)

    empty = client.post("/api/extract/text", json={"text": " \n "})
    long = client.post("/api/extract/text", json={"text": "a" * 21})
    exact = client.post("/api/extract/text", json={"text": "a" * 20})

    assert (empty.status_code, empty.json()["error"]["code"]) == (400, "EMPTY_TEXT")
    assert (long.status_code, long.json()["error"]["code"]) == (413, "TEXT_TOO_LONG")
    assert exact.status_code == 200


def test_pages_are_numbered_across_files(client):
    response = upload(client, ("a.pdf", files.pdf(pages=2)), ("b.jpg", files.image()))

    body = response.json()
    assert [(p["number"], p["method"]) for p in body["pages"]] == [
        (1, "text_layer"),
        (2, "text_layer"),
        (3, "ocr"),
    ]
    assert body["sourceType"] == "mixed"
    assert [w["code"] for w in body["warnings"]] == ["TEXT_NOT_READ"]


def test_a_text_file_is_read_straight_away(client):
    body = upload(client, ("a.txt", b"Submit the form.")).json()

    assert body["pages"][0]["text"] == "Submit the form."
    assert body["detectedLanguage"] == "en"
    assert body["warnings"] == []


def test_the_error_says_which_file_failed(client):
    response = upload(client, ("ok.pdf", files.pdf()), ("bad.pdf", files.EXE))

    assert response.status_code == 415
    assert response.json()["error"]["code"] == "UNSUPPORTED_TYPE"
    assert response.json()["error"]["fileIndex"] == 1


def test_too_many_files():
    response = upload(client_with(max_files=2), *[("a.jpg", files.image())] * 3)

    assert response.json()["error"]["code"] == "TOO_MANY_FILES"


def test_too_many_pages_counts_every_file():
    client = client_with(max_pages=3)

    response = upload(client, ("a.pdf", files.pdf(pages=3)), ("b.jpg", files.image()))

    assert response.json()["error"]["code"] == "TOO_MANY_PAGES"
    assert response.json()["error"]["fileIndex"] == 1


def test_a_request_over_the_total_limit_is_refused_with_the_usual_error_shape():
    client = client_with(max_request_mb=1)

    response = client.post(
        "/api/extract",
        files=[("files", ("a.pdf", bytes(2 * 1024 * 1024)))],
        headers={"Origin": "http://localhost:5173"},
    )

    assert response.status_code == 413
    assert response.json()["error"]["code"] == "FILE_TOO_LARGE"
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_the_total_limit_also_applies_when_no_size_is_declared():
    client = client_with(max_request_mb=1)

    def chunks():
        yield b'--x\r\nContent-Disposition: form-data; name="files"; filename="a.pdf"\r\n\r\n'
        for _ in range(3):
            yield bytes(1024 * 1024)
        yield b"\r\n--x--\r\n"

    response = client.post(
        "/api/extract",
        content=chunks(),
        headers={"Content-Type": "multipart/form-data; boundary=x"},
    )

    assert "content-length" not in response.request.headers
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "FILE_TOO_LARGE"


def test_no_files_is_an_invalid_request(client):
    response = client.post("/api/extract")

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "INVALID_REQUEST"


def test_document_text_and_file_names_are_never_logged(client, caplog):
    secret = "Account 998877665544 belongs to Lakshmi"
    with caplog.at_level(logging.DEBUG, logger="bridgeai"):
        client.post("/api/extract/text", json={"text": secret})
        upload(client, ("lakshmi-account.txt", secret.encode()))
        upload(client, ("lakshmi-account.pdf", secret.encode()))

    logged = "\n".join(r.getMessage() for r in caplog.records if r.name.startswith("bridgeai"))
    assert "route=/api/extract" in logged
    assert "998877665544" not in logged
    assert "lakshmi" not in logged.lower()
