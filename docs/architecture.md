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

## Reading pages

- A PDF page's own text is used when it has any, unless it is garbled, or very short and the
  page also has a picture. Only those pages are drawn at 300 DPI and read by OCR.
- OCR pages: quality checks, orientation and script detection, shadow flattening, deskew, then
  Tesseract. Words below `OCR_CONFIDENCE_THRESHOLD` are returned as character ranges.
- Each OCR page comes back with a small preview picture for the review screen.
- Tesseract is given temporary files by `pytesseract`, deleted after each call.
- With `Accept: application/x-ndjson`, `/api/extract` streams `progress` lines, then one
  `result` or `error` line. Files are all checked before streaming starts.

Known limit: PDFs made with old non-Unicode Kannada or Hindi fonts hold text that looks like
random English letters. This is not detected; the person can retake the page as a photo.

## Real-OCR tests

`tests/test_ocr_real.py` is skipped without Tesseract. CI runs it inside the Docker image and
shows each accuracy figure on the run page.

## Explaining and verifying

`POST /api/analyze` splits the reviewed text into segments, asks the model for JSON (schema in
`app/ai/draft.py`, prompt in `app/ai/prompts.py`), then `app/trust/verifier.py` checks it:

- cited segments exist, and quoted words are in them with every number intact;
- every date, amount and number in a key detail appears in the cited words;
- ambiguous (03/04) and past dates are noted;
- dates and amounts in the document but not in any detail are listed;
- dates or amounts in the summary that the document never gives raise a warning;
- a deadline with no date and no period raises a warning.

"Verified" means the words and numbers match the document. It does not mean the explanation of
them is right, which is why the app still tells people to check the original.

## Questions, voice and saving

- `POST /api/ask` streams the reply, then sends the checked `Answer`. Citations, dates and
  numbers must match the cited sentences, or the app shows a warning. Words appear before they
  are checked.
- Read-aloud uses the browser's voices, one sentence per utterance. Which languages work
  depends on the device. Voice questions use the browser's recognition, which may send audio
  to the browser maker; the app says so.
- Saved explanations live in IndexedDB on the device, only after consent. Page pictures are
  left out unless ticked.
- The service worker stores the app's own files only, never `/api` replies.

## Privacy and security

- `app/trust/pii.py` wraps the model: Aadhaar, PAN, phone, email and account numbers become
  tokens in the prompt and are restored in the reply. Names and addresses are not hidden. On by
  default (`maskPersonal`, `MASK_PII_DEFAULT`).
- Every API reply has `no-store`, `nosniff`, a deny-all Content-Security-Policy and related
  headers. Built web pages carry their own policy allowing only the app's files and its API.
- CI runs `pip-audit` and `npm audit --omit=dev`.
- Problem reports: `backend/data/feedback.jsonl` (`FEEDBACK_FILE`).
