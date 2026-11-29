from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import __version__
from app.api import analyze, ask, extract, feedback, health, translate
from app.config import Settings, get_settings
from app.errors import ErrorResponse, register_error_handlers
from app.headers import SecurityHeadersMiddleware
from app.logging_setup import configure_logging
from app.middleware import RequestLogMiddleware
from app.protection import BodySizeLimitMiddleware, RateLimitMiddleware


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    configure_logging(settings.log_level)

    app = FastAPI(
        title="BridgeAI API",
        version=__version__,
        # The schema is exported by a script; nothing needs to browse it on a live server
        docs_url=None,
        redoc_url=None,
        responses={
            code: {"model": ErrorResponse} for code in (400, 413, 415, 422, 429, 500, 502, 503)
        },
    )
    app.state.settings = settings

    # The middleware added last runs first: CORS must wrap everything, including errors
    app.add_middleware(BodySizeLimitMiddleware, max_bytes=settings.max_request_mb * 1024 * 1024)
    app.add_middleware(
        RateLimitMiddleware, limit=settings.rate_limit, proxy_hops=settings.trusted_proxy_hops
    )
    app.add_middleware(RequestLogMiddleware)
    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
        expose_headers=["X-Request-ID"],
    )
    register_error_handlers(app)
    app.include_router(health.router)
    app.include_router(extract.router)
    app.include_router(analyze.router)
    app.include_router(translate.router)
    app.include_router(ask.router)
    app.include_router(feedback.router)
    return app


app = create_app()
