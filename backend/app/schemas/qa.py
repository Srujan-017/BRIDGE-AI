from pydantic import Field

from app.schemas.base import ApiModel
from app.schemas.common import Lang, Segment, SourceRef


class Turn(ApiModel):
    question: str = Field(max_length=500)
    answer: str = Field(max_length=3000)


class AskRequest(ApiModel):
    """Body of POST /api/ask. The document is sent each time; the server keeps nothing."""

    segments: list[Segment] = Field(min_length=1, max_length=3000)
    question: str = Field(min_length=1, max_length=500)
    lang: Lang
    history: list[Turn] = Field(default=[], max_length=6)
    mask_personal: bool | None = Field(default=None, description="Hide personal numbers")


class Answer(ApiModel):
    """Final event of POST /api/ask."""

    text: str
    lang: Lang
    found_in_document: bool
    sources: list[SourceRef] = []
    verified: bool = False
