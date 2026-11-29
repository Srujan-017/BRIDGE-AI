"""Small sample files built in code, so no binary fixtures are committed."""

import struct
import zipfile
import zlib
from io import BytesIO

from PIL import Image
from pypdf import PdfWriter

# The start of a Windows program
EXE = b"MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00\xff\xff\x00\x00" + bytes(64)
OLD_WORD = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1" + bytes(64)


def pdf(pages: int = 1, user_password: str | None = None, owner_password: str = "owner") -> bytes:
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=595, height=842)
    if user_password is not None:
        writer.encrypt(user_password=user_password, owner_password=owner_password)
    out = BytesIO()
    writer.write(out)
    return out.getvalue()


def image(fmt: str = "JPEG", size: tuple[int, int] = (40, 20), mode: str = "RGB", **save) -> bytes:
    out = BytesIO()
    Image.new(mode, size, (200, 30, 30, 0)[: len(mode)]).save(out, fmt, **save)
    return out.getvalue()


def photo_with_location(orientation: int = 1) -> bytes:
    exif = Image.Exif()
    exif[0x010F] = "SecretCameraMaker"
    exif[0x0112] = orientation
    exif[0x8825] = {1: "N", 2: (12.0, 58.0, 17.0), 3: "E", 4: (77.0, 35.0, 40.0)}
    return image(size=(40, 20), exif=exif.tobytes())


def png_claiming(width: int, height: int) -> bytes:
    """A tiny file whose header promises a huge picture (a decompression bomb)."""

    def chunk(kind: bytes, data: bytes) -> bytes:
        checksum = struct.pack(">I", zlib.crc32(kind + data))
        return struct.pack(">I", len(data)) + kind + data + checksum

    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(bytes(1024)))
        + chunk(b"IEND", b"")
    )


def zip_with(*names: str, content: bytes = b"<xml/>") -> bytes:
    out = BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as archive:
        for name in names:
            archive.writestr(name, content)
    return out.getvalue()


def docx() -> bytes:
    return zip_with("[Content_Types].xml", "word/document.xml")
