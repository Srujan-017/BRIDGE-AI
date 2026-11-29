import os

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


@pytest.fixture(autouse=True)
def no_ambient_settings(monkeypatch):
    """Tests must not depend on the developer's own keys or environment."""
    for name in Settings.model_fields:
        monkeypatch.delenv(name.upper(), raising=False)


def make_settings(**overrides) -> Settings:
    return Settings(_env_file=None, **overrides)


@pytest.fixture
def app():
    return create_app(make_settings())


@pytest.fixture
def client(app):
    return TestClient(app)


def pytest_runtest_logreport(report):
    """In CI, show why a real-OCR test failed on the GitHub run page."""
    if os.environ.get("REQUIRE_OCR") and report.failed:
        message = str(report.longrepr).strip().splitlines()
        detail = " / ".join(line for line in message if line.startswith("E "))[:900]
        print(f"\n::error title={report.nodeid}::{detail or message[-1][:900]}")
