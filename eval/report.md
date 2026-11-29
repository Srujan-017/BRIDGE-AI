# Evaluation report

Run: 2026-11-29 · prompt `analyze-4` · model `gemini-3.5-flash` (fallback `gemini-3.5-flash-lite`)

> **Which model answered:** `gemini-3.5-flash` returned "quota exceeded" (429) for almost
> every call, so nearly every reply came from the fallback `gemini-3.5-flash-lite`. Read
> these figures as the fallback model's. The Flash versus Pro and direct-versus-translated
> comparisons were not run: the quota does not allow it. Question and translation replies
> were reused from the first run, because their prompts did not change.

12 invented documents (4 situations in 3 languages). Small and written by the
developers, so it finds faults; it does not prove real-world accuracy.
Times include waiting inside the server for a busy model.

| Measure | Result |
|---|---|
| Documents explained | 12/12 |
| Dates found | 9/9 (100%) |
| Amounts found | 13/13 (100%) |
| Required items found | 27/28 (96%) |
| Citations that match the document | 132/132 (100%) |
| **Wrong date or amount shown without a warning** | **0** |
| Wrong values that did carry a warning | 0 |
| Planted difficulties flagged | 12/12 (100%) |
| Answerable questions answered correctly | 36/36 (100%) |
| Unanswerable questions declined | 24/24 (100%) |
| Correct answers that still showed a warning | 0 |
| Explain time | p50 3.7 s, p95 4.1 s (n=12) |
| Question time | p50 1.4 s, p95 1.8 s (n=60) |
| Translate time | p50 3.6 s, p95 15.9 s (n=8) |

## By document

| Document | Dates | Amounts | Items | Citations | Difficulty flagged |
|---|---|---|---|---|---|
| student-en | 1/1 | 2/2 | 3/3 | 18/18 | yes |
| farmer-en | 0/0 | 1/1 | 4/4 | 15/15 | yes |
| bank-en | 0/0 | 1/1 | 2/2 | 9/9 | yes |
| health-en | 1/1 | 2/2 | 2/3 | 11/11 | yes |
| student-hi | 0/0 | 1/1 | 2/2 | 11/11 | yes |
| farmer-hi | 1/1 | 1/1 | 2/2 | 12/12 | yes |
| bank-hi | 1/1 | 2/2 | 2/2 | 9/9 | yes |
| health-hi | 1/1 | 0/0 | 2/2 | 7/7 | yes |
| student-kn | 1/1 | 1/1 | 2/2 | 10/10 | yes |
| farmer-kn | 2/2 | 1/1 | 2/2 | 12/12 | yes |
| bank-kn | 0/0 | 0/0 | 2/2 | 8/8 | yes |
| health-kn | 1/1 | 1/1 | 2/2 | 10/10 | yes |

## Problems found

- none

## Changes made from the evaluation

- `analyze-3`: a rule that depends on a document or order that is not included is now an
  uncertainty. Before, the Hindi farmer notice's missing order was not flagged (11/12).
- `analyze-4`: keep what a period is counted from; checklist steps say what to do and with what.
- Translation kept the original-language sentence when it spelt a number as a word; fixed.

## Errors seen by reading the replies (the automatic marks did not catch them)

- Hindi bank letter: the summary said "within 15 days of **receiving** the letter"; the letter
  says 15 days from its **date**. It happened on two of three tries, once even with the
  `analyze-4` rule. A number check cannot catch a wrong starting point.
- The small model sometimes writes one-word checklist steps ("Submit"), and once misspelt a
  Kannada heading.

## OCR (computer-drawn pages, in the Docker image, CI of 2026-11-29)

| Language | Clean: mean / worst | Photo-like: mean / worst |
|---|---|---|
| English | 0.0% / 0.0% | 0.0% / 0.0% |
| Kannada | 0.3% / 0.8% | 0.3% / 0.8% |
| Hindi | 1.9% / 5.3% | 0.6% / 2.5% |

Character error rate. "Photo-like" is a drawn page tilted, softened and greyed. Real phone
photos will be worse and have not been measured.
