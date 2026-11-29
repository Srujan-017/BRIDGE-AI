# Evaluation

Measures BridgeAI on `golden/`: 12 invented documents (student, farmer, banking, health care in
English, Kannada and Hindi), each with its true dates, amounts and required items, one planted
difficulty and five questions.

Run from the `backend` folder:

```powershell
.\.venv\Scripts\python ..\eval\run_eval.py ai       # calls Gemini with your key
.\.venv\Scripts\python ..\eval\run_eval.py report   # re-marks saved replies, free
```

Results go to [report.md](report.md). Replies are cached in `.cache/` (not committed) so a run
that hits your quota can be started again. Change `VERSION` in `app/ai/prompts.py` to get fresh
replies after changing a prompt.

OCR error rates need Tesseract, so they are measured in the Docker image by CI and shown on the
run page.

`language-review/` holds Kannada and Hindi replies for a native speaker to read.

Only invented or public documents belong here. Never commit real personal documents.
