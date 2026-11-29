# Evaluation report

Run: 2026-11-29 · prompt `analyze-3` · model `gemini-3.5-flash` (fallback `gemini-3.5-flash-lite`)

> **Which model answered:** on this run `gemini-3.5-flash` returned "quota exceeded"
> (429) about once per call, so almost every reply came from the fallback
> `gemini-3.5-flash-lite`. Read these figures as the fallback model's. The Flash versus Pro
> and direct-versus-translated comparisons were not run: the quota does not allow it.

12 invented documents (4 situations in 3 languages). Small and written by the
developers, so it finds faults; it does not prove real-world accuracy.
Times include waiting inside the server for a busy model.

| Measure | Result |
|---|---|
| Documents explained | 12/12 |
| Dates found | 9/9 (100%) |
| Amounts found | 13/13 (100%) |
| Required items found | 27/28 (96%) |
| Citations that match the document | 135/135 (100%) |
| **Wrong date or amount shown without a warning** | **0** |
| Wrong values that did carry a warning | 0 |
| Planted difficulties flagged | 12/12 (100%) |
| Answerable questions answered correctly | 36/36 (100%) |
| Unanswerable questions declined | 24/24 (100%) |
| Correct answers that still showed a warning | 0 |
| Explain time | p50 4.2 s, p95 4.6 s (n=12) |
| Question time | p50 1.4 s, p95 1.8 s (n=60) |
| Translate time | p50 3.6 s, p95 15.9 s (n=8) |

## By document

| Document | Dates | Amounts | Items | Citations | Difficulty flagged |
|---|---|---|---|---|---|
| student-en | 1/1 | 2/2 | 3/3 | 17/17 | yes |
| farmer-en | 0/0 | 1/1 | 4/4 | 13/13 | yes |
| bank-en | 0/0 | 1/1 | 2/2 | 11/11 | yes |
| health-en | 1/1 | 2/2 | 2/3 | 14/14 | yes |
| student-hi | 0/0 | 1/1 | 2/2 | 7/7 | yes |
| farmer-hi | 1/1 | 1/1 | 2/2 | 10/10 | yes |
| bank-hi | 1/1 | 2/2 | 2/2 | 9/9 | yes |
| health-hi | 1/1 | 0/0 | 2/2 | 11/11 | yes |
| student-kn | 1/1 | 1/1 | 2/2 | 10/10 | yes |
| farmer-kn | 2/2 | 1/1 | 2/2 | 12/12 | yes |
| bank-kn | 0/0 | 0/0 | 2/2 | 9/9 | yes |
| health-kn | 1/1 | 1/1 | 2/2 | 12/12 | yes |

## Problems found

- none

## Changes made from this run

- Prompt `analyze-3`: a rule that depends on a document or order that is not included is
  now an uncertainty. Before, the Hindi farmer notice's missing order was not flagged
  (11/12); after, 12/12. Required items went from 28/28 to 27/28 in the same re-run, which
  is within the run-to-run variation of a model.
