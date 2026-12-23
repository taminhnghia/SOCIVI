# SOCIVI Environment Setup — V2.9.0-rc.1

Copy `.env.example` to `.env` for local development or configure variables in Vercel Project Settings. **Never commit real credentials or expose server keys with a `VITE_` prefix.**

## Server-Side Variables (V2.9 Additions & Core)

| Variable | Required For | Default / Status Without Value |
| --- | --- | --- |
| `SOCIVI_STRICT_PROD_PERSISTENCE` | Strict fail-closed Firestore check in production | `false` (`local_json` / `demo_memory` allowed outside strict mode) |
| `SOCIVI_TOKEN_ENCRYPTION_KEY` | AES-256-GCM encryption for social credentials (MP103) | Ephemeral/dev warning; set 32-byte secret in prod |
| `SOCIVI_TOKEN_ENCRYPTION_KEY_ID` | Key-versioned envelope tag `v1:<keyId>:...` | `k1` |
| `SOCIVI_PREVIOUS_ENCRYPTION_KEYS` | Zero-downtime key rotation (`oldId:secret,oldId2:secret`) | Empty |
| `GEMINI_API_KEY` | Live Gemini AI Content Factory (MP106) | Honest `AI_CONFIGURATION_REQUIRED` / template fallback |
| `GEMINI_MODEL` | Configurable server-side Gemini model | `gemini-helium` |
| `INBOX_WEBHOOK_SECRET` | HMAC-SHA256 verification for Unified Inbox webhooks (MP110) | Webhook signature verification fails closed when missing |
| `CRON_SECRET` | Authenticating scheduler cron ticks | Scheduler ticks denied |
| `THREADS_APP_ID` / `THREADS_APP_SECRET` | Threads OAuth connection (MP103) | `CONFIGURATION_REQUIRED` |
| `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET` | LinkedIn OAuth connection (MP103) | `CONFIGURATION_REQUIRED` |
| `X_CLIENT_ID` / `X_CLIENT_SECRET` | X (Twitter) OAuth connection (MP103) | `CONFIGURATION_REQUIRED` |

## External Infrastructure Status
- **Firebase Admin / ADC**: `CONFIGURATION_REQUIRED` in this runtime environment (do not invoke unauthorized IAM setups).
- **Cloud Object Storage (R2/S3 or Firebase Storage bucket)**: `CONFIGURATION_REQUIRED` (`durableCloudStored: false` reported honestly).
- **Google Sheets Live Sync**: `CONFIGURATION_REQUIRED` (`googleSheetsStatus: "CONFIGURATION_REQUIRED"`).
- **Billing**: Disabled (`billingEnabled=false`).
