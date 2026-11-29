"""Limits that protect the server: request rate and request size."""

import math
import time
from collections import deque
from collections.abc import Callable

from starlette.datastructures import Headers
from starlette.exceptions import HTTPException
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.errors import ErrorCode, error_response

_PERIODS = {"second": 1, "minute": 60, "hour": 3600}
_MAX_TRACKED_CLIENTS = 10_000
_TOO_LARGE = ("What you sent is too large.", "Send fewer or smaller files.")


def parse_rate_limit(value: str) -> tuple[int, int]:
    """Turn "30/minute" into (30, 60)."""
    count, _, period = value.partition("/")
    if not count.isdigit() or int(count) < 1 or period not in _PERIODS:
        raise ValueError(f"RATE_LIMIT must look like 30/minute, got {value!r}")
    return int(count), _PERIODS[period]


class RateLimitMiddleware:
    """Sliding window, kept in memory: each running instance counts on its own.

    Runs before the body is read, so a refused upload costs almost nothing.
    """

    def __init__(
        self,
        app: ASGIApp,
        limit: str,
        clock: Callable[[], float] = time.monotonic,
        proxy_hops: int = 0,
    ) -> None:
        self.app = app
        self.proxy_hops = proxy_hops
        self.max_requests, self.window = parse_rate_limit(limit)
        self.clock = clock
        self.hits: dict[str, deque[float]] = {}

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if (
            scope["type"] != "http"
            or scope["method"] != "POST"
            or not scope["path"].startswith("/api/")
        ):
            await self.app(scope, receive, send)
            return

        client = self._client(scope)
        wait = self._wait_time(client)
        if wait > 0:
            response = error_response(
                429,
                ErrorCode.RATE_LIMITED,
                "Too many requests.",
                "Wait a little, then try again.",
                headers={"Retry-After": str(math.ceil(wait))},
            )
            await response(scope, receive, send)
            return
        await self.app(scope, receive, send)

    def _client(self, scope: Scope) -> str:
        """The caller's address. Behind proxies, only the entries they added are trusted:
        anything further left in X-Forwarded-For can be made up by the caller."""
        if self.proxy_hops:
            forwarded = Headers(scope=scope).get("x-forwarded-for", "").split(",")
            if len(forwarded) >= self.proxy_hops and forwarded[-self.proxy_hops].strip():
                return forwarded[-self.proxy_hops].strip()
        return scope["client"][0] if scope.get("client") else "unknown"

    def _wait_time(self, client: str) -> float:
        """Record a request, or return how many seconds until one is allowed."""
        now = self.clock()
        if len(self.hits) > _MAX_TRACKED_CLIENTS:
            self.hits = {k: v for k, v in self.hits.items() if v and v[-1] > now - self.window}
        hits = self.hits.setdefault(client, deque())
        while hits and hits[0] <= now - self.window:
            hits.popleft()
        if len(hits) >= self.max_requests:
            return hits[0] + self.window - now
        hits.append(now)
        return 0


class BodySizeLimitMiddleware:
    """Cap the whole request body, whether or not its size is declared up front.

    Not FastAPI's max_body_size: that answers with plain text, not our error shape.
    """

    def __init__(self, app: ASGIApp, max_bytes: int) -> None:
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        declared = Headers(scope=scope).get("content-length", "")
        if declared.isdigit() and int(declared) > self.max_bytes:
            response = error_response(413, ErrorCode.FILE_TOO_LARGE, *_TOO_LARGE)
            await response(scope, receive, send)
            return

        received = 0

        async def counted_receive() -> Message:
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > self.max_bytes:
                    # FastAPI passes HTTPException through to our handler while reading
                    raise HTTPException(status_code=413)
            return message

        await self.app(scope, counted_receive, send)
