"""Clean up a page picture before OCR: size, shadows, noise and tilt."""

import cv2
import numpy as np
from PIL import Image

_TARGET_SHORT_SIDE = 1400
_MAX_UPSCALE = 3.0
_MAX_SKEW = 10.0
_SKEW_STEP = 0.5


def prepare_for_ocr(image: Image.Image) -> Image.Image:
    gray = np.asarray(image.convert("L"))
    short = min(gray.shape)
    if short < _TARGET_SHORT_SIDE:
        scale = min(_TARGET_SHORT_SIDE / short, _MAX_UPSCALE)
        gray = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    gray = flatten_lighting(gray)
    gray = cv2.medianBlur(gray, 3)
    angle = estimate_skew(gray)
    if abs(angle) >= _SKEW_STEP:
        gray = rotate(gray, angle)
    return Image.fromarray(gray)


def flatten_lighting(gray: np.ndarray) -> np.ndarray:
    """Divide by the paper's own brightness, which evens out shadows from a phone photo.

    Tesseract does its own black-and-white step, which works better on this than on a
    hard threshold made here.
    """
    small = cv2.resize(gray, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
    # Removing the dark strokes leaves only the paper
    paper = cv2.medianBlur(cv2.dilate(small, np.ones((7, 7), np.uint8)), 21)
    paper = cv2.resize(paper, (gray.shape[1], gray.shape[0]), interpolation=cv2.INTER_LINEAR)
    return cv2.divide(gray, paper, scale=255)


def estimate_skew(gray: np.ndarray) -> float:
    """Degrees to rotate (anticlockwise) so that lines of text lie flat.

    Rows of level text give a sharply uneven row-by-row ink count, so try small angles
    and keep the most uneven.
    """
    scale = min(1.0, 800 / max(gray.shape))
    small = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    _, ink = cv2.threshold(small, 0, 255, cv2.THRESH_BINARY_INV | cv2.THRESH_OTSU)
    if not 0.001 < (ink > 0).mean() < 0.5:  # blank, or not a page of text
        return 0.0

    def score(angle: float) -> float:
        rows = rotate(ink, angle, border=0).sum(axis=1, dtype=np.float64)
        return float(np.square(np.diff(rows)).sum())

    angles = np.arange(-_MAX_SKEW, _MAX_SKEW + _SKEW_STEP, _SKEW_STEP)
    best = max(angles, key=score)
    return float(best) if score(best) > score(0.0) * 1.05 else 0.0


def rotate(image: np.ndarray, angle: float, border: int = 255) -> np.ndarray:
    height, width = image.shape
    matrix = cv2.getRotationMatrix2D((width / 2, height / 2), angle, 1.0)
    return cv2.warpAffine(
        image, matrix, (width, height), flags=cv2.INTER_LINEAR, borderValue=border
    )
