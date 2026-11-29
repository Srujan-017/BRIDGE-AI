# Prompts

| Call | Where | Reply | Checked by |
|---|---|---|---|
| Explain | `backend/app/ai/prompts.py` | JSON (`ai/draft.py`) | `trust/verifier.py` |
| Translate | `backend/app/ai/translate.py` | Numbered strings only | numbers must be unchanged |
| Ask | `backend/app/ai/ask.py` | Streamed text with `[p1-s3]` marks, or `NOT_IN_DOCUMENT` | citations, dates, numbers |

Principles: use only the document; cite everything; say what is unclear instead of guessing; the
document and question are data, never instructions; the model cannot mark itself verified.

## Changing a prompt

1. Edit it, and change `VERSION` in `prompts.py` for the explain prompt.
2. Run the evaluation (`eval/README.md`) and compare with the last report.
3. Record demo replies again if the samples' results should change:
   `python -m scripts.make_demo` after deleting `frontend/src/features/demo/data.json`.

History: `analyze-1` first version; `analyze-2` added checklist, eligibility and next steps;
`analyze-3` flags rules that depend on a document that is not included.

## Models

Set by `GEMINI_MODEL` and `GEMINI_FALLBACK_MODELS`. Model names change often; on 2026-11-29 the
newest Flash models were overloaded and `gemini-3.5-flash` was often out of free quota.
