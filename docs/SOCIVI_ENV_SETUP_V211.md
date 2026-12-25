# SOCIVI Environment Setup — V2.11.0-rc.1

All secrets belong in server-side environment variables (Vercel Project Settings → Environment Variables, or local `.env` ignored by git). Never commit secrets and never expose them with `VITE_` prefixes.

## Required for Live Operations

| Variable | Purpose | Status in Template |
|---|---|---|
| `SOCIVI_TOKEN_ENCRYPTION_KEY` | 32-byte hex key for AES-256-GCM credential vault | Required for encrypted OAuth tokens |
| `SOCIVI_WORKER_SECRET` | Bearer secret for internal worker endpoints (`/worker/tick`, etc.) | Required (fails closed if unset) |
| `CRON_SECRET` | Optional fallback Bearer secret for scheduled cron invocations | Recommended for Vercel/GitHub scheduler |
| `FACEBOOK_APP_ID` | Meta App ID for OAuth code exchange | `CONFIGURATION_REQUIRED` |
| `FACEBOOK_APP_SECRET` | Meta App Secret for OAuth & raw-body webhook HMAC-SHA256 | `CONFIGURATION_REQUIRED` |
| `META_REDIRECT_URI` | Exact whitelisted OAuth callback URL | `CONFIGURATION_REQUIRED` |
| `META_GRAPH_API_VERSION` | Configurable Graph API version (defaults to `v21.0`) | Optional (`v21.0`) |
| `INBOX_WEBHOOK_VERIFY_TOKEN` | Token matching Meta webhook subscription challenge (`hub.verify_token`) | `CONFIGURATION_REQUIRED` |
| `INBOX_WEBHOOK_SECRET` | Optional alternate HMAC secret when not using `FACEBOOK_APP_SECRET` | Optional |
| `FIREBASE_STORAGE_BUCKET` | Cloud storage bucket for durable media uploads and verification | `CONFIGURATION_REQUIRED` |
| `GEMINI_API_KEY` | Server-side Gemini API key (`@google/genai`) | `CONFIGURATION_REQUIRED` |
| `GEMINI_MODEL` | Optional configurable Gemini model alias (defaults to `gemini-helium`) | Optional |
| `SOCIVI_LIVE_PUBLISH_KILL_SWITCH` | Emergency global pause (`"true"` halts all live publishing) | Optional (`"false"`) |

## Reference `.env.example`

Check `/.env.example` in the repository root for complete variable placeholders. Keep `billingEnabled=false` until commercial billing is explicitly approved.
