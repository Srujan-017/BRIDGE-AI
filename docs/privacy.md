# What happens to data

The version shown to users is the in-app Privacy page (`/privacy`), in three languages.

| Data | Where it goes | Kept? |
|---|---|---|
| Photos and files | Our server, to read their text | No. Uploads over 1 MB and OCR input pass through temporary files that are deleted at once |
| Reviewed text, questions | Our server, then Google Gemini | Not by us. Google's terms apply |
| Personal numbers (Aadhaar, PAN, phone, email, account) | Replaced by tokens before Gemini, restored after | No. Names and addresses are **not** hidden |
| Saved explanations | The person's browser (IndexedDB), after consent | Until they delete them, or after 30 days if they chose that |
| Settings | The person's browser | Until deleted |
| Problem reports | A file on our server: day, rating, screen, language, comment | Yes. Long numbers and email addresses are blanked |
| Logs | Our server: request ID, route, status, time taken | Per the host. Never content |
| Spoken questions | The browser's speech service | Per the browser maker |

No accounts, no analytics, no advertising.

Before real people use it: use a paid Gemini key (free-tier content may be used by Google), serve
only over HTTPS, decide how long problem reports are kept, and have someone qualified check
obligations under India's data protection law.
