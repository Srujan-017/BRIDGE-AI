import logging
from collections.abc import Iterator

from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse

from app.ai.ask import ask
from app.api.analyze import provider_for
from app.api.events import AnswerEvent, ErrorEvent, TokenEvent
from app.config import Settings
from app.errors import AppError, ErrorBody, ErrorCode
from app.schemas import AskRequest

router = APIRouter(prefix="/api", tags=["ask"])
logger = logging.getLogger("bridgeai.ask")


@router.post("/ask")
def ask_document(request: Request, body: AskRequest) -> StreamingResponse:
    """Streams `token` lines, then one `answer` or `error` line."""
    settings: Settings = request.app.state.settings
    if sum(len(s.text) for s in body.segments) > settings.max_chars * 1.1:
        raise AppError(ErrorCode.TEXT_TOO_LONG, "The document is too long.", status_code=413)
    # A missing key fails here, as an ordinary error, before the stream starts
    events = ask(
        provider_for(request, body.mask_personal),
        body.segments,
        body.question,
        body.lang,
        body.history,
    )

    def lines() -> Iterator[str]:
        def line(event: TokenEvent | AnswerEvent | ErrorEvent) -> str:
            return event.model_dump_json() + "\n"

        try:
            for event in events:
                if isinstance(event, str):
                    yield line(TokenEvent(type="token", text=event))
                else:
                    yield line(AnswerEvent(type="answer", answer=event))
        except AppError as error:
            failed = ErrorBody(code=error.code, message=error.message, hint=error.hint)
            yield line(ErrorEvent(type="error", error=failed))
        except Exception as error:
            logger.error("unhandled while answering type=%s", type(error).__name__)
            failed = ErrorBody(code=ErrorCode.INTERNAL_ERROR, message="Something went wrong.")
            yield line(ErrorEvent(type="error", error=failed))

    return StreamingResponse(
        lines(),
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )
