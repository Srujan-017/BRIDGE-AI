# Build stage: turn the app and its dependencies into wheels
FROM python:3.11-slim AS build
ENV PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /build
COPY pyproject.toml ./
COPY app ./app
RUN pip install --no-cache-dir --upgrade setuptools wheel \
 && pip wheel --no-cache-dir --wheel-dir /wheels .

# Runtime stage: Tesseract plus the installed wheels, run by an ordinary user
FROM python:3.11-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PORT=8000

# Tesseract with the three launch languages, plus orientation/script detection
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      tesseract-ocr tesseract-ocr-eng tesseract-ocr-kan tesseract-ocr-hin tesseract-ocr-osd \
 && rm -rf /var/lib/apt/lists/*

COPY --from=build /wheels /wheels
RUN pip install --no-cache-dir --upgrade setuptools \
 && pip install --no-cache-dir --no-index --find-links /wheels bridgeai-backend \
 && rm -rf /wheels

WORKDIR /srv
# Development mounts the source over this copy for hot reload
COPY app ./app
RUN useradd --create-home --uid 10001 bridge && mkdir data && chown bridge data
USER bridge

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ[\"PORT\"]}/api/health', timeout=3)"
# Hosts such as Render and Cloud Run say which port to use in PORT
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --no-access-log"]
