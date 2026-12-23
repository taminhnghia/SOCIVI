# SOCIVI V2.6.0-rc.1 — Environment & Configuration Setup

All secrets must stay strictly in server-side environment variables (never prefixed with `VITE_`, never committed to Git). See `.env.example` for the full template.

## 1. Core & Security Flags
| Variable | Purpose | Default / Safe Value |
| --- | --- | --- |
| `APP_URL` | Hosted base URL | Deployment URL |
| `DEFAULT_TIMEZONE` | Default scheduling timezone | `Asia/Ho_Chi_Minh` |
| `REQUIRE_DURABLE_QUEUE` | Fail closed when durable DB is absent | `false` (dev), `true` (LIVE) |
| `REQUIRE_BACKEND_AUTH` | Enforce authenticated backend session | `false` (dev), `true` (LIVE) |
| `CRON_SECRET` | Bearer secret for scheduler tick routes | Required for external cron |
| `REQUIRE_CRON_SECRET` | Fail closed when `CRON_SECRET` is missing | `false` (dev), `true` (LIVE) |
| `INBOUND_WEBHOOK_SECRET` | HMAC secret for inbound webhooks | Required for LIVE webhooks |

## 2. Durable Database (Optional / Required for LIVE)
- `FIREBASE_ADMIN_ENABLED` (`true` only on user-owned GCP/Firebase project with proper IAM `roles/datastore.user`)
- `FIREBASE_PROJECT_ID`
- `FIREBASE_DATABASE_ID`
- `FIRESTORE_EMULATOR_HOST` (CI/local testing only, e.g., `127.0.0.1:8080`)

## 3. Media Object Storage (Optional)
- Cloudflare R2: `CLOUDFLARE_R2_ACCOUNT_ID`, `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_R2_BUCKET`
- S3-compatible: `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`
- Firebase Storage: `FIREBASE_STORAGE_BUCKET`

## 4. Official Social Provider OAuth (Optional)
- Meta / Facebook / Instagram: `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`
- Threads: `THREADS_APP_ID`, `THREADS_APP_SECRET`
- TikTok: `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`
- Google / YouTube: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- X: `X_CLIENT_ID`, `X_CLIENT_SECRET`
- Zalo OA: `ZALO_APP_ID`, `ZALO_APP_SECRET`
- Additional: `PINTEREST_*`, `TELEGRAM_*`, `WORDPRESS_*`

## 5. Optional AI Synthesis
- `GEMINI_API_KEY` — leave unset to keep the AI Operations Assistant in deterministic workspace-grounded mode with zero external API usage.
