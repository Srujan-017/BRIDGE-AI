"""Text from a Word document: paragraphs and tables, in the order they appear."""

from io import BytesIO

from docx import Document
from docx.table import Table
from docx.text.paragraph import Paragraph

from app.errors import AppError, ErrorCode


def read_docx(data: bytes) -> str:
    try:
        document = Document(BytesIO(data))
        lines = list(_lines(document.iter_inner_content()))
    except Exception:  # python-docx raises many different types for broken files
        raise AppError(
            ErrorCode.CORRUPT_FILE,
            "This Word file could not be opened.",
            hint="Open it and save it again, or save it as a PDF.",
        ) from None
    return "\n".join(lines)


def _lines(blocks):
    for block in blocks:
        if isinstance(block, Paragraph):
            yield block.text
        elif isinstance(block, Table):
            for row in block.rows:
                # A merged cell is reported once per column it spans
                cells = []
                seen = set()
                for cell in row.cells:
                    if cell._tc not in seen:
                        seen.add(cell._tc)
                        cells.append(" ".join(cell.text.split()))
                yield " | ".join(cells)
