# BridgeAI

**Understand anything. Take the next step.**

BridgeAI turns complex documents into plain-language explanations, source-linked key details and
a checklist of next steps, in English, Kannada and Hindi. Built by Team Aeternex.

The full feature list and roadmap are in [MASTER_PLAN.md](MASTER_PLAN.md).
**Current status:** all features are built (Phases 1 to 8 of the plan). It is **not deployed
yet**, and usability sessions, a native-speaker review and screen-reader checks are still to do.

![Verify screen](docs/screenshots/4-verify.png)

- Try it without a key: run the app and add `?demo=1` to the address, then open a sample.
- [Putting it online](docs/deploy.md) · [Demo script](docs/demo-script.md) ·
  [Accuracy](eval/report.md) · [Privacy](docs/privacy.md)

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | 26 LTS (22.22+ works) | With nvm-windows: `nvm use 26.5.0` |
| Python | 3.11+ | Only needed to run the backend without Docker |
| Docker Desktop | recent | Includes Tesseract with Kannada and Hindi |
| Git | any recent | |

On Windows, clone into a **short path** such as `C:\dev\BRIDGE-AI`. Deeply nested folders break
Python and Node installs.

## Run it (Windows PowerShell)

Backend, with Docker (recommended, it can read scans):

```powershell
docker compose up backend
```

Or without Docker (no text scanning unless you install Tesseract yourself):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -e ".[dev]"
.\.venv\Scripts\python -m uvicorn app.main:app --reload --no-access-log
```

Frontend, in a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. In development, a status card at the bottom of the home screen
should say **Service is ready**.

## Run it (macOS and Linux)

Same steps, with these commands:

```bash
docker compose up backend            # terminal 1
cd frontend && npm install && npm run dev   # terminal 2
```

Without Docker:

```bash
cd backend && python3 -m venv .venv && .venv/bin/pip install -e ".[dev]"
.venv/bin/uvicorn app.main:app --reload --no-access-log
```

## Try the camera on a phone

Browsers allow the live camera only over HTTPS (or on `localhost`). With the backend running,
start the frontend like this, with the phone on the same Wi-Fi as the computer:

```powershell
npm run dev:phone
```

Open the `https://` **Network** address it prints and accept the certificate warning (the
certificate is made on your computer). Windows may ask to allow Node through the firewall.
Stop the server when you finish, because anyone on the same network can reach it.

## Configuration

Copy the example file, then edit `backend/.env`:

```powershell
Copy-Item .env.example backend/.env
```

The AI features (from Phase 3) need a Gemini API key from
[Google AI Studio](https://aistudio.google.com/apikey). `backend/.env` is git-ignored.
**This repository is public: never commit a key.**

## Using the real AI

Put these in `backend/.env`, then restart the backend:

```
GEMINI_API_KEY=your-key
GEMINI_MODEL=gemini-3.5-flash
GEMINI_FALLBACK_MODELS=gemini-3.5-flash-lite
```

Model names change; check Google AI Studio for current ones. When you press
**Looks good, explain it**, the reviewed text is sent to Google. On Gemini's free tier Google
may use it to improve its products, so do not send real personal documents until you have read
[Google's terms](https://ai.google.dev/gemini-api/terms).

To test the model itself (uses your key and quota), inside `backend`:

```powershell
$env:RUN_LLM_TESTS=1; .\.venv\Scripts\python -m pytest -k live_model; Remove-Item Env:RUN_LLM_TESTS
```

## Checks

Backend (inside `backend`, with the virtual environment):

```powershell
.\.venv\Scripts\ruff check .
.\.venv\Scripts\ruff format --check .
.\.venv\Scripts\python -m pytest
```

Frontend (inside `frontend`):

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm run e2e   # whole journey and accessibility, uses your installed Chrome
```

## API types

The Pydantic models in `backend/app/schemas/` are the source of truth. After changing them:

```powershell
cd backend; .\.venv\Scripts\python -m scripts.export_openapi; cd ..
cd frontend; npm run gen:types; cd ..
```

Commit `frontend/openapi.json` and `frontend/src/api/types.gen.ts` with your change.

## Layout

```
backend/    FastAPI service (document pipeline, AI, verification)
frontend/   React web app
eval/       Accuracy test set (Phase 6)
docs/       Notes
```
