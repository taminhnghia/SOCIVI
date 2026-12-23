# SOCIVI Environment Setup — V2.10.0-rc.1

All secrets below belong in **server-side environment variables only** (Vercel Project Settings or local `.env`). Never prefix server secrets with `VITE_`.

## V2.10 New Server Variables
| Variable | Purpose | Behavior When Missing |
| --- | --- | --- |
| `SOCIVI_WORKER_SECRET` | Authenticates `/api/socivi/v210/worker/*` & hardened V2.9 worker routes | Falls back to `CRON_SECRET`; fails closed (`403`) if both unset |
| `SOCIVI_LIVE_PUBLISH_KILL_SWITCH` | Global emergency halt (`true`/`false`) | `false` (guarded by approval + verified account + worker auth) |
| `INBOX_WEBHOOK_VERIFY_TOKEN` | Verifies provider webhook subscription challenges (`GET /inbox/webhook`) | Returns `503 WEBHOOK_VERIFY_TOKEN_REQUIRED` |
| `FIREBASE_STORAGE_BUCKET` | Preferred cloud object storage bucket for MP121 | Reports `CONFIGURATION_REQUIRED` & `durableCloudStored: false` |

## Core Server Variables (Retained from V2.9)
- `SOCIVI_STRICT_PROD_PERSISTENCE`
- `SOCIVI_TOKEN_ENCRYPTION_KEY`, `SOCIVI_TOKEN_ENCRYPTION_KEY_ID`, `SOCIVI_PREVIOUS_ENCRYPTION_KEYS`
- `GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-helium`)
- `INBOX_WEBHOOK_SECRET`, `CRON_SECRET`
- `THREADS_APP_ID` / `THREADS_APP_SECRET`, `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET`, `X_CLIENT_ID` / `X_CLIENT_SECRET`
- Existing Meta / Google / TikTok OAuth env keys documented in `.env.example`
