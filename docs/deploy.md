# Putting BridgeAI online

These steps need your own accounts, so they are yours to do. The settings below have been
prepared but **not tried on a live host**; expect to adjust something the first time.

## Before you start

- [ ] Make a **new** Gemini API key. Delete any key that has been pasted into a chat or email.
- [ ] Read [Google's terms](https://ai.google.dev/gemini-api/terms). On the free tier Google may
      use what is sent to improve its products, and the quota is small. For real users' documents
      use a paid key.
- [ ] Decide whether the GitHub repository should be public.

## Render (one account for both parts)

1. Sign in at render.com and connect the GitHub repository.
2. Choose **New → Blueprint** and pick the repository. Render reads [render.yaml](../render.yaml).
3. Fill in the values it asks for:

   | Service | Setting | Value |
   |---|---|---|
   | bridgeai-api | `GEMINI_API_KEY` | your new key |
   | bridgeai-api | `ALLOWED_ORIGINS` | the web app's address, e.g. `https://bridgeai-web.onrender.com` |
   | bridgeai-web | `VITE_API_BASE_URL` | the API's address, e.g. `https://bridgeai-api.onrender.com` |

   The addresses exist only after the first deploy. Set them, then redeploy both.
4. Check `https://<api>/api/health`: it should show `"status":"ok"`, three OCR languages and
   `"modelConfigured":true`.
5. Open the web address on your phone over mobile data and run a sample.

Cloud Run also works: build `backend/` with its Dockerfile, set the same variables, keep the key
in Secret Manager, and host `frontend/dist` on any static host that sends unknown paths to
`index.html`.

## Check after the first deploy

- **Rate limit.** `TRUSTED_PROXY_HOPS` says how many proxies add to `X-Forwarded-For`. It is set
  to 1. If everyone is limited together, the host has more proxies; raise it to match. Never set
  it higher than the real number, or callers can fake their address.
- **Problem reports** are written to the server's disk, which many hosts erase on redeploy. Add a
  persistent disk at `/srv/data`, or accept that reports are temporary.

## On demo day

- Free instances sleep when idle and take a while to wake. Use a paid instance that stays on, or
  open the health address a few minutes before.
- Have [demo mode](demo-script.md) ready.

## Watching it (without watching people)

- Uptime: point any monitor at `/api/health`.
- Errors and speed: the host's logs show one line per request (`route`, `status`, `ms`). They
  never contain document text. Do not add a tool that records request bodies.
- Dependencies: CI runs `pip-audit` and `npm audit` on every push.
