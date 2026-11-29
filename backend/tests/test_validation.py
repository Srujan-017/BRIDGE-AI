from io import BytesIO

import pytest
from PIL import Image

from app.errors import AppError, ErrorCode
from app.pipeline import validation
from app.pipeline.images import sanitize_image
from app.pipeline.validation import FileKind, check_file
from tests import files
from tests.conftest import make_settings

SETTINGS = make_settings(max_upload_mb=1)


def rejected(data: bytes, name: str) -> ErrorCode:
    with pytest.raises(AppError) as error:
        check_file(data, name, SETTINGS)
    assert error.value.hint, "every rejection should say what to do next"
    return error.value.code


@pytest.mark.parametrize(
    ("data", "name", "kind"),
    [
        (files.pdf(), "a.pdf", FileKind.PDF),
        (files.image("JPEG"), "a.jpg", FileKind.IMAGE),
        (files.image("PNG"), "a.png", FileKind.IMAGE),
        (files.image("WEBP"), "a.webp", FileKind.IMAGE),
        (files.docx(), "a.docx", FileKind.DOCX),
        (b"Submit the form.", "a.txt", FileKind.TEXT),
    ],
)
def test_supported_files_are_accepted(data, name, kind):
    assert check_file(data, name, SETTINGS).kind is kind


def test_the_name_does_not_decide_the_type():
    assert check_file(files.image("PNG"), "scan.pdf", SETTINGS).kind is FileKind.IMAGE


def test_oversize_file():
    assert rejected(b"%PDF-" + bytes(1024 * 1024), "big.pdf") is ErrorCode.FILE_TOO_LARGE


def test_program_renamed_to_pdf():
    assert rejected(files.EXE, "invoice.pdf") is ErrorCode.UNSUPPORTED_TYPE


def test_encrypted_pdf():
    assert rejected(files.pdf(user_password="pw"), "locked.pdf") is ErrorCode.ENCRYPTED_PDF


def test_pdf_that_only_restricts_editing_is_readable():
    assert check_file(files.pdf(pages=3, user_password=""), "a.pdf", SETTINGS).pages == 3


def test_empty_file():
    assert rejected(b"", "empty.pdf") is ErrorCode.CORRUPT_FILE


@pytest.mark.filterwarnings("ignore::PIL.Image.DecompressionBombWarning")
@pytest.mark.parametrize("size", [(10_000, 7_000), (50_000, 50_000)])
def test_huge_image(size):
    assert rejected(files.png_claiming(*size), "huge.png") is ErrorCode.FILE_TOO_LARGE


@pytest.mark.parametrize(
    ("data", "name"),
    [
        (b"%PDF-1.7\nnothing useful", "a.pdf"),
        (files.image("JPEG")[:100], "a.jpg"),
        (b"PK\x03\x04 broken", "a.docx"),
    ],
)
def test_damaged_files(data, name):
    assert rejected(data, name) is ErrorCode.CORRUPT_FILE


@pytest.mark.parametrize(
    ("data", "name"),
    [
        (b"\x01\x02\x03 random bytes", "a.pdf"),
        (b"<html><script>x()</script></html>", "page.html"),
        (files.OLD_WORD, "a.doc"),
        (files.zip_with("xl/workbook.xml"), "a.docx"),
        (b"text\x00with nulls", "a.txt"),
        (b"\xff\xfe\xfa not utf8 \x80".replace(b"\xff\xfe", b"\x80\x81"), "a.txt"),
    ],
)
def test_unsupported_files(data, name):
    assert rejected(data, name) is ErrorCode.UNSUPPORTED_TYPE


def test_word_file_that_unpacks_too_large(monkeypatch):
    monkeypatch.setattr(validation, "_DOCX_MAX_UNPACKED", 1000)
    bomb = files.zip_with("word/document.xml", content=bytes(5000))

    assert rejected(bomb, "a.docx") is ErrorCode.FILE_TOO_LARGE


@pytest.mark.parametrize("encoding", ["utf-8", "utf-8-sig", "utf-16"])
def test_text_files_in_common_encodings(encoding):
    data = "ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.\r\nಕೊನೆಯ ದಿನ.".encode(encoding)

    assert check_file(data, "a.txt", SETTINGS).text == "ಅರ್ಜಿ ಸಲ್ಲಿಸಿ.\nಕೊನೆಯ ದಿನ."


def test_text_file_with_no_words():
    assert rejected(b"  \n\n  ", "a.txt") is ErrorCode.EMPTY_TEXT


def test_photos_lose_location_and_camera_details():
    original = files.photo_with_location()
    assert Image.open(BytesIO(original)).getexif().get_ifd(0x8825), "fixture has GPS"

    clean = sanitize_image(original)

    result = Image.open(BytesIO(clean.data))
    assert not dict(result.getexif())
    assert b"SecretCameraMaker" not in clean.data


def test_photos_are_turned_upright_before_the_tag_is_removed():
    clean = sanitize_image(files.photo_with_location(orientation=6))  # rotated 90 degrees

    assert (clean.width, clean.height) == (20, 40)


def test_transparent_areas_become_white():
    clean = sanitize_image(files.image("PNG", mode="RGBA"))

    assert Image.open(BytesIO(clean.data)).getpixel((5, 5)) == (255, 255, 255)


def test_heic_photos_are_read():
    from pi_heif import register_heif_opener

    register_heif_opener()
    # pi-heif only decodes, so check recognition: a damaged HEIC is "damaged", not "unsupported"
    assert rejected(b"\x00\x00\x00\x18ftypheic" + bytes(32), "a.heic") is ErrorCode.CORRUPT_FILE
