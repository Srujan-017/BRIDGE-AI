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
