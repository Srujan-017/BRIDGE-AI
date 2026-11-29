from typing import Literal

from pydantic import Field

from app.schemas.base import ApiModel

Lang = Literal["en", "kn", "hi"]

SEGMENT_ID_PATTERN = r"^p[1-9]\d*-s[1-9]\d*$"


class Segment(ApiModel):
    """A sentence-sized piece of the document that everything else can point back to."""

    id: str = Field(pattern=SEGMENT_ID_PATTERN, examples=["p2-s7"])
    page: int = Field(ge=1)
    text: str


class SourceRef(ApiModel):
    segment_id: str = Field(pattern=SEGMENT_ID_PATTERN)
    quote: str | None = Field(default=None, description="Exact words from the document")
    ok: bool | None = Field(default=None, description="Set by the verifier")
