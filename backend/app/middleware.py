"""Metadata-only request logging and the last-resort error handler.

Document text must never reach the logs, so this records no query strings, bodies or
exception messages. It is plain ASGI so that it does not buffer streamed responses.
"""

import logging
import time
import traceback
from pathlib import Path
from uuid import uuid4

from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.errors import ErrorCode, error_response

logger = logging.getLogger("bridgeai.request")


def _location(exc: BaseException) -> str:
    frames = traceback.extract_tb(exc.__traceback__)
    if not frames:
        return "unknown"
    return f"{Path(frames[-1].filename).name}:{frames[-1].lineno}"


class RequestLogMiddleware:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request_id = uuid4().hex[:12]
        started_at = time.perf_counter()
        status = 500
        response_started = False

        async def send_with_id(message: Message) -> None:
            nonlocal status, response_started
            if message["type"] == "http.response.start":
                response_started = True
                status = message["status"]
                MutableHeaders(scope=message)["X-Request-ID"] = request_id
            await send(message)

        try:
            await self.app(scope, receive, send_with_id)
        except Exception as exc:
            logger.error(
                "unhandled id=%s type=%s at=%s", request_id, type(exc).__name__, _location(exc)
            )
            if response_started:
                raise
            response = error_response(
                500,
                ErrorCode.INTERNAL_ERROR,
                "Something went wrong on our side.",
                "Please try again.",
            )
            await response(scope, receive, send_with_id)
        finally:
            # The route template, not the raw path, so user input is never logged
            route = getattr(scope.get("route"), "path", "<unmatched>")
            logger.info(
                "request id=%s method=%s route=%s status=%d ms=%.0f",
                request_id,
                scope["method"],
                route,
                status,
                (time.perf_counter() - started_at) * 1000,
            )
