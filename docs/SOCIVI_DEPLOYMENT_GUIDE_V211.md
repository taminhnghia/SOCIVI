# SOCIVI Deployment Guide — V2.11.0-rc.1

## 1. Deployment Target

- **Primary**: Vercel (`https://socivi.vercel.app/`)
- **Runtime**: Node 22.x / Bun 1.4.5
- **Commercial Billing**: `billingEnabled = false`

## 2. Pre-Deployment Verification Gates

1. `bun install --frozen-lockfile`
2. `bun audit --audit-level=high` (0 high/critical findings)
3. `npm run security:scan` (0 critical findings)
4. `npm run lint` (`eslint firestore.rules && tsc --noEmit`)
5. `npm run build` (`vite build`)
6. `npm run test:all` (18 suites, 125/125 pass locally)
7. `npm run test:emulator` (runs automatically in GitHub Actions on Temurin Java 21 + `firebase-tools@14.3.1`)

## 3. Environment & Secrets Configuration

Set all required secrets in Vercel Project Settings (Production & Preview) as documented in `docs/SOCIVI_ENV_SETUP_V211.md`.

- Ensure `SOCIVI_TOKEN_ENCRYPTION_KEY` is generated once and backed up securely; rotating it requires re-encrypting stored credentials via `POST /api/socivi/v29/connections/rotate-keys`.
- Ensure `SOCIVI_WORKER_SECRET` (or `CRON_SECRET`) is configured so `/api/socivi/v210/worker/tick` stays authenticated and fail-closed.

## 4. Scheduler Configuration

In GitHub Actions (`/.github/workflows/socivi-scheduler.yml`), configure:
- `SOCIVI_SCHEDULER_URL`: `https://socivi.vercel.app/api/socivi/v210/worker/tick`
- `CRON_SECRET`: Matching Vercel `CRON_SECRET`

Every scheduler request must send `Authorization: Bearer <secret>`, `x-socivi-timestamp`, and a unique `x-socivi-nonce`. Replayed nonces are rejected durably across serverless instances.

## 5. Post-Deploy Verification

1. Open **Settings → Go-Live Center (V2.11)** in the UI or call `GET /api/socivi/v211/go-live-center`.
2. Confirm `version: "2.11.0-rc.1"` and `billingEnabled: false`.
3. Verify each of the 11 checks displays an honest status (`NOT_CONFIGURED`, `CONFIGURED_NOT_VERIFIED`, `PERMISSION_REQUIRED`, `VERIFIED_LIVE`, `FAILED`, or `DISABLED`).
