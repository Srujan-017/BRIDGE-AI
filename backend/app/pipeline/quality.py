"""Is a picture good enough to read? Problems are reported so the person can retake it."""

import cv2
import numpy as np
from PIL import Image

from app.schemas import ExtractionWarning

MIN_SHORT_SIDE = 1000
MIN_SHARPNESS = 100.0  # variance of the Laplacian, measured at a fixed width
MIN_BRIGHTNESS = 80.0  # 0 is black, 255 is white
_MEASURE_WIDTH = 1000

_MESSAGES = {
    "LOW_RES": "The picture is small. Move closer so the page fills the frame.",
    "BLURRY": "The picture is blurry. Hold the phone steady and retake it.",
    "TOO_DARK": "The picture is dark. Retake it in better light.",
}


def sharpness(gray: np.ndarray) -> float:
    height, width = gray.shape
    resized = cv2.resize(
        gray, (_MEASURE_WIDTH, max(1, round(height * _MEASURE_WIDTH / width))), cv2.INTER_AREA
    )
    return float(cv2.Laplacian(resized, cv2.CV_64F).var())


def check_quality(image: Image.Image, *, check_size: bool = True) -> list[ExtractionWarning]:
    gray = np.asarray(image.convert("L"))
    codes = []
    if check_size and min(gray.shape) < MIN_SHORT_SIDE:
        codes.append("LOW_RES")
    if sharpness(gray) < MIN_SHARPNESS:
        codes.append("BLURRY")
    # The paper is the brightest large area, so judge light by the brighter pixels
    if float(np.percentile(gray, 90)) < MIN_BRIGHTNESS * 1.5:
        codes.append("TOO_DARK")
    return [ExtractionWarning(code=code, message=_MESSAGES[code]) for code in codes]
