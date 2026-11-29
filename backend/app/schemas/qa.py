from app.schemas.base import ApiModel
from app.schemas.common import Lang, SourceRef


class Answer(ApiModel):
    """Final event of POST /api/ask."""

    text: str
    lang: Lang
    found_in_document: bool
    sources: list[SourceRef] = []
    verified: bool = False
