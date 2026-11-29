"""Sample pages built in code: pictures of text, and PDFs with and without a text layer."""

from io import BytesIO

from docx import Document
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from pypdf import PdfReader, PdfWriter

LINES = [
    "Applicants must submit the completed form and the required",
    "supporting documents before the stated deadline.",
    "The scholarship amount is Rs. 6000 per year.",
    "Attach the income certificate and the marks card.",
    "Late applications will not be accepted by the office.",
]


def picture(
    lines: list[str] = LINES,
    size: tuple[int, int] = (1400, 1800),
    font: str | None = None,
    font_size: int = 44,
    paper: int = 255,
) -> Image.Image:
    image = Image.new("RGB", size, (paper, paper, paper))
    draw = ImageDraw.Draw(image)
    face = ImageFont.truetype(font, font_size) if font else ImageFont.load_default(font_size)
    for repeat in range(4):
        for index, line in enumerate(lines):
            y = 100 + (repeat * len(lines) + index) * font_size * 1.7
            draw.text((80, y), line, fill=(0, 0, 0), font=face)
    return image


def blurred() -> Image.Image:
    return picture().filter(ImageFilter.GaussianBlur(7))


def encode(image: Image.Image, fmt: str = "JPEG") -> bytes:
    out = BytesIO()
    image.save(out, fmt)
    return out.getvalue()


def text_pdf(*lines: str) -> bytes:
    """A one-page PDF with a real text layer, written by hand."""
    shown = " ".join(f"({line}) Tj T*" for line in lines)
    content = f"BT /F1 12 Tf 14 TL 40 780 Td {shown} ET"
    objects = [
        "<</Type/Catalog/Pages 2 0 R>>",
        "<</Type/Pages/Kids[3 0 R]/Count 1>>",
        "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R"
        "/Resources<</Font<</F1 5 0 R>>>>>>",
        f"<</Length {len(content)}>>stream\n{content}\nendstream",
        "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += f"{number} 0 obj{body}endobj\n".encode("latin-1")
    start = len(out)
    out += f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode()
    out += "".join(f"{offset:010d} 00000 n \n" for offset in offsets).encode()
    out += f"trailer<</Size {len(objects) + 1}/Root 1 0 R>>\nstartxref\n{start}\n%%EOF".encode()
    return bytes(out)


def scanned_pdf(image: Image.Image | None = None) -> bytes:
    """A PDF whose only content is a picture, like the output of a scanner."""
    out = BytesIO()
    (image or picture()).save(out, "PDF", resolution=170)
    return out.getvalue()


def join_pdfs(*documents: bytes) -> bytes:
    writer = PdfWriter()
    for document in documents:
        for page in PdfReader(BytesIO(document)).pages:
            writer.add_page(page)
    out = BytesIO()
    writer.write(out)
    return out.getvalue()


def word_document() -> bytes:
    document = Document()
    document.add_paragraph("Fee notice")
    table = document.add_table(rows=2, cols=2)
    for row, values in zip(table.rows, [("Item", "Amount"), ("Tuition", "Rs. 500")], strict=True):
        for cell, value in zip(row.cells, values, strict=True):
            cell.text = value
    document.add_paragraph("Pay at the office.")
    out = BytesIO()
    document.save(out)
    return out.getvalue()
