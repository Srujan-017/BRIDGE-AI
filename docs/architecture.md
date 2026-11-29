# Architecture notes

The system design lives in [MASTER_PLAN.md](../MASTER_PLAN.md), section 3. This file records
details discovered while building.

## Data contracts

Pydantic models in `backend/app/schemas/` are the source of truth.

```
backend/app/schemas/  ->  backend/scripts/export_openapi.py  ->  frontend/openapi.json
                      ->  npm run gen:types                  ->  frontend/src/api/types.gen.ts
```

Both generated files are committed. CI fails if they are out of date.

## Logging

Only metadata is logged: request ID, method, route template, status and duration. Query
strings, bodies, document text and exception messages are never logged. Run uvicorn with
`--no-access-log`, because its default access log includes query strings.

## Checking uploads

In order, for every `POST /api/...`:

1. **Rate limit** per client address (`RATE_LIMIT`), before the body is read.
2. **Total size** of the request (`MAX_REQUEST_MB`), declared or counted while reading.
3. For each file: not empty, within `MAX_UPLOAD_MB`, and identified by its **content**, not its
   name. Programs and old or locked Word files are refused.
4. PDFs must open without a password. Pictures are checked for size from the header before
   decoding, then copied pixel by pixel so camera and location data are gone.
5. Page count across all files (`MAX_PAGES`).

Nothing is stored. While a request is being handled, the web framework may hold an upload
larger than 1 MB in a temporary file, which is deleted when the request ends. The privacy page
(Phase 7) should say so.

The rate limit counts per running instance. Behind a proxy, start uvicorn with
`--proxy-headers` so the limit applies to the real client (Phase 8).
