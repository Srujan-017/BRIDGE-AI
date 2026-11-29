# BridgeAI: notes for Claude

Read [MASTER_PLAN.md](MASTER_PLAN.md) first. It defines features, contracts, phases and the
"Done when" checks. Work phase by phase, tick the boxes, update the progress tracker, and record
any scope or design change in its decision log before building it.

## Git

- After each completed piece of work, commit and push to `origin` (the owner asked for this).
- The repository is public: no keys, `.env` files, personal documents or machine paths.

## Commands

- Backend (in `backend/`): `ruff check .`, `ruff format --check .`, `python -m pytest`,
  `python -m scripts.export_openapi`
- Frontend (in `frontend/`): `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
  `npm run gen:types`
- API with Tesseract: `docker compose up backend`

## Rules

- Never log document text, questions, answers, query strings or exception messages.
- Every interface string goes in `en.json`, `kn.json` and `hi.json` (a test enforces parity).
- Pydantic models are the contract. Never edit `types.gen.ts` by hand.
- Errors use the envelope in `backend/app/errors.py`.
- Accessibility: 44px touch targets, status never by colour alone, set `lang` on content.
- Render AI output as text only, never as HTML.

## Windows long paths

Installs fail if the project path is very long. If so, keep the source where it is and run
installs and checks from a copy in a short path.
