# Environment Variables Reference (`V1.2.2`)

This reference mirrors `.env.example`. Never commit real secrets, API keys, or service account JSON files to version control.

## Core & AI

| Variable | Default / Example | Required | Purpose |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | `MY_GEMINI_API_KEY` | Optional | Server-side Gemini API key (never exposed to browser). |
| `APP_URL` | `MY_APP_URL` | Optional | Public URL where the app is hosted. |

## Firebase Admin / Firestore Persistent Queue (Server-Side Only)

| Variable | Default / Example | Required | Purpose |
| --- | --- | --- | --- |
| `FIREBASE_ADMIN_ENABLED` | `false` | Prod Firestore | Set to `true` to initialize `firebase-admin` using ADC/WIF (`roles/datastore.user`). |
| `FIREBASE_PROJECT_ID` | *(empty)* | Prod Firestore | Target user-owned GCP/Firebase project ID. |
| `FIREBASE_DATABASE_ID` | `(default)` | If named DB | Explicit Firestore database ID (set this if your project uses a named database instead of `(default)`). |
| `FIRESTORE_EMULATOR_HOST` | *(empty)* | Emulator only | Local emulator endpoint, e.g. `127.0.0.1:8080`. Activates Admin SDK against emulator without IAM credentials. |
| `REQUIRE_DURABLE_QUEUE` | `false` | Recommended `true` in prod | Refuses silent fallback to ephemeral RAM when durable storage is unavailable (returns HTTP `503` `configuration_required`). |
| `REQUIRE_BACKEND_AUTH` | `false` | Recommended `true` in prod | Enforces authenticated backend session for workspace resolution on `/api/automation/*`. |

## Scheduler 24/7 Configuration

| Variable | Default / Example | Required | Purpose |
| --- | --- | --- | --- |
| `SCHEDULER_MODE` | `node-interval` | Optional | `node-interval` (long-running server) or `external-cron` (serverless / Vercel). |
| `EXPECTED_CRON_INTERVAL_SECONDS` | `300` | Optional | Expected cadence between sweeps in seconds (1–5 min = `60`–`300`). Used for stall detection & `ready24x7`. |
| `CRON_MAX_JOBS_PER_SWEEP` | `5` | Optional | Max jobs claimed per cron invocation. |
| `CRON_MAX_EXECUTION_MS` | `20000` | Optional | Soft execution time budget per sweep in milliseconds (keep below Vercel `maxDuration`). |
| `CRON_SECRET` | *(empty)* | Prod serverless | Bearer secret sent in `Authorization: Bearer <CRON_SECRET>` to `/api/automation/cron/tick`. |
| `REQUIRE_CRON_SECRET` | `false` | Recommended `true` in prod | Fail closed when `CRON_SECRET` is missing. |

## Webhooks & Security

| Variable | Default / Example | Required | Purpose |
| --- | --- | --- | --- |
| `INBOUND_WEBHOOK_SECRET` | *(empty)* | Optional | Shared secret header (`x-webhook-secret`) for inbound order/payment/shipping webhooks. |
| `REQUIRE_WEBHOOK_SECRET` | `false` | Recommended `true` in prod | Fail closed when `INBOUND_WEBHOOK_SECRET` is missing. |
| `ADMIN_BOOTSTRAP_PASSCODE` | *(empty)* | Optional | Optional server-side admin passcode for member login. |

## Official Social Platform API Credentials (Optional)

| Variable | Default / Example | Purpose |
| --- | --- | --- |
| `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` | *(empty)* | Meta Graph API integration (leave blank for DEMO / Webhook mode). |
| `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` | *(empty)* | TikTok Content Posting API integration. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | *(empty)* | YouTube Data API integration. |
| `ZALO_APP_ID`, `ZALO_APP_SECRET` | *(empty)* | Zalo OA API integration. |
