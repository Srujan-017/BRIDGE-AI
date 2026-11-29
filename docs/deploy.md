# Putting BridgeAI online

These steps need your own accounts, so they are yours to do. They were first tried on Render's
free plan on 2026-11-29.

## Before you start

- [ ] Make a **new** Gemini API key. Delete any key that has been pasted into a chat or email.
- [ ] Read [Google's terms](https://ai.google.dev/gemini-api/terms). On the free tier Google may
      use what is sent to improve its products, and the quota is small. For real users' documents
      use a paid key.
- [ ] Decide whether the GitHub repository should be public.

## Render (one account for both parts)

1. Make a new Gemini key at <https://aistudio.google.com/apikey>.
2. Sign up at <https://render.com> and connect your GitHub account.
3. Choose **New → Blueprint**, connect `BRIDGE-AI`, and pick the branch
   `phase-0-foundations`. Render reads [render.yaml](../render.yaml): a free API service and a
   static web app.
4. Render asks for three values, **only this first time**. You do not know the addresses yet, so
   enter your key, and put `https://example.invalid` in the other two. It goes nowhere.

   | Setting | Service | Value after step 5 |
   |---|---|---|
   | `GEMINI_API_KEY` | API | your new key |
   | `ALLOWED_ORIGINS` | API | the web app's real address |
   | `VITE_API_BASE_URL` | web | the API's real address |

5. Open each service's page, **copy its real address**, and put it in the other service's
   **Environment**. No slash at the end, and keep the `https://`.

   Never guess an address from the service name. Render may add letters to it (for example
   `bridgeai-api-6dbt.onrender.com`), and the plain name may belong to **someone else**, who would
   then receive your users' document text.
6. After changing `VITE_API_BASE_URL`, redeploy the web app from **Manual Deploy → Clear build
   cache & deploy** (the address is built into the app).
7. Open `https://<api address>/api/health`. Expect `"status":"ok"`, three OCR languages and
   `"modelConfigured":true`. The bare address says "Not Found"; that is normal.
8. Open the web address on your phone, paste a few made-up sentences and explain them. A sample
   in demo mode does not prove the two services are connected.

### What the free plan means

From <https://render.com/docs/free>, read 2026-11-29:

- The API has 512 MB of memory and a small share of a processor. Measured on 2026-11-29 with
  computer-drawn one-page images: **17 to 42 seconds** to read a photo or scanned PDF. Pasted
  text and Word files took about a second. Real phone photos have not been measured.
- Explaining usually took about 4 seconds, but 2 of 6 tries took over a minute, and one of those
  failed ("could not be reached"). Trying again worked.
- It sleeps after 15 minutes without traffic and takes about a minute to wake.
- 750 free instance hours a month. Files on disk (problem reports) are lost on restart.

Cloud Run also works: build `backend/` with its Dockerfile, set the same variables, keep the key
in Secret Manager, and host `frontend/dist` on any static host that sends unknown paths to
`index.html`.

## Check after the first deploy

- **Rate limit.** Checked live on 2026-11-29: the 31st request in a minute was refused, also
  when the caller faked `X-Forwarded-For`. **Not checked:** that two people on different
  networks are counted separately. Render sits behind Cloudflare, so there may be more than one
  proxy, and `TRUSTED_PROXY_HOPS=1` may then group everyone together. To check, use the app on
  mobile data within a minute of being refused on Wi-Fi.
- **Problem reports** are written to the server's disk, which many hosts erase on redeploy. Add a
  persistent disk at `/srv/data` (paid plans only), or accept that reports are temporary.

## On demo day

- Free instances sleep when idle and take a while to wake. Use a paid instance that stays on, or
  open the health address a few minutes before.
- Have [demo mode](demo-script.md) ready.

## Watching it (without watching people)

- Uptime: point any monitor at `/api/health`.
- Errors and speed: the host's logs show one line per request (`route`, `status`, `ms`). They
  never contain document text. Do not add a tool that records request bodies.
- Dependencies: CI runs `pip-audit` and `npm audit` on every push.
