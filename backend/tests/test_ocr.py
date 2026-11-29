import subprocess

import pytest

from app.pipeline import ocr


@pytest.fixture(autouse=True)
def clear_cache():
    ocr.available_ocr_languages.cache_clear()
    yield
    ocr.available_ocr_languages.cache_clear()


def test_missing_tesseract_gives_no_languages(monkeypatch):
    monkeypatch.setattr(ocr.shutil, "which", lambda _: None)

    assert ocr.available_ocr_languages() == ()


def test_language_list_is_parsed(monkeypatch):
    output = 'List of available languages in "/usr/share/tessdata/" (4):\nkan\nosd\neng\nhin\n'
    monkeypatch.setattr(ocr.shutil, "which", lambda _: "tesseract")
    monkeypatch.setattr(
        ocr.subprocess,
        "run",
        lambda *a, **k: subprocess.CompletedProcess(a, 0, stdout=output, stderr=""),
    )

    assert ocr.available_ocr_languages() == ("eng", "hin", "kan")


def test_broken_tesseract_gives_no_languages(monkeypatch):
    def fail(*args, **kwargs):
        raise OSError("cannot run")

    monkeypatch.setattr(ocr.shutil, "which", lambda _: "tesseract")
    monkeypatch.setattr(ocr.subprocess, "run", fail)

    assert ocr.available_ocr_languages() == ()
