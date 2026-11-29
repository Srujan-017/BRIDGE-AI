"""Safe image decoding: size checks first, then a copy with no metadata."""

from dataclasses import dataclass
from io import BytesIO

from pi_heif import register_heif_opener
from PIL import Image, ImageOps, UnidentifiedImageError

from app.errors import AppError, ErrorCode

# Above any normal phone photo, far below what would exhaust memory
MAX_IMAGE_PIXELS = 60_000_000
Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS
register_heif_opener()

_DECODERS = ["JPEG", "PNG", "WEBP", "HEIF"]


@dataclass(frozen=True)
class CleanImage:
    data: bytes  # JPEG, upright, without EXIF (so no camera or location data)
    width: int
    height: int


def sanitize_image(data: bytes) -> CleanImage:
    try:
        with Image.open(BytesIO(data), formats=_DECODERS) as image:
            # The header is enough to know the size, so check before decoding pixels
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise _too_large()
            image.load()
            upright = ImageOps.exif_transpose(image)
            clean = _flatten(upright)
    except Image.DecompressionBombError:
        raise _too_large() from None
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError):
        raise AppError(
            ErrorCode.CORRUPT_FILE,
            "This picture could not be opened.",
            hint="Take the photo again, or save it as JPG or PNG.",
        ) from None

    output = BytesIO()
    clean.save(output, "JPEG", quality=90)
    return CleanImage(output.getvalue(), clean.width, clean.height)


def _flatten(image: Image.Image) -> Image.Image:
    """An RGB copy of the pixels only. Transparent areas become white, like paper."""
    canvas = Image.new("RGB", image.size, "white")
    if image.has_transparency_data:
        rgba = image.convert("RGBA")
        canvas.paste(rgba, mask=rgba.getchannel("A"))
    else:
        canvas.paste(image.convert("RGB"))
    return canvas


def _too_large() -> AppError:
    return AppError(
        ErrorCode.FILE_TOO_LARGE,
        "This picture has too many pixels.",
        status_code=413,
        hint="Use a smaller photo (under 60 megapixels).",
    )
