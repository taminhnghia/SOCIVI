# SOCIVI Deployment Guide — V2.9.0-rc.1

**Target Platform:** Vercel (`https://socivi.vercel.app/`) + Firebase Firestore + Optional External Scheduler  
**Build Command:** `npm run build`  
**Runtime:** Node.js `22.x` · Bun `1.4.5` (frozen lockfile `lockfileVersion 2`)

## 1. Pre-Deployment Verification Gates
Run all checks before promoting to production:

```bash
bun install --frozen-lockfile
bun audit --audit-level=high
npm run security:scan
npm run lint
npm run test:all
npm run build
```

In GitHub Actions (`.github/workflows/ci.yml`), `test:emulator` also runs against Temurin Java 21 + `firebase-tools@14.3.1`. Local environments without Java will report `test:emulator` as `BLOCKED`.

## 2. Firestore Indexes & Rules Deployment
Deploy rules and the 5 new V2.9 composite indexes before enabling strict persistence:
- Rules: `firestore.rules` (workspace-scoped isolation verified by ESLint).
- Indexes: `firestore.indexes.json` (`publishingJobs`, `socialAccounts`, `inboxThreads`, `aiUsageRecords`, `mediaMetadata`).

## 3. Enabling Strict Production Persistence
Set these environment variables **only after** Firebase Admin credentials/ADC are configured:
1. `SOCIVI_STRICT_PROD_PERSISTENCE=true`
2. `SOCIVI_TOKEN_ENCRYPTION_KEY` (32-byte key in hex or base64)
3. `SOCIVI_TOKEN_ENCRYPTION_KEY_ID` (e.g., `k2026-12`)

If `SOCIVI_STRICT_PROD_PERSISTENCE=true` or `firestore` is explicitly requested without valid Firestore credentials, SOCIVI **fails closed** with `DURABLE_PERSISTENCE_REQUIRED` rather than silently falling back to in-memory storage.

## 4. Scheduler Configuration
- Primary option: Vercel Cron calling the existing scheduler endpoint with `Authorization: Bearer $CRON_SECRET`.
- Optional external option: `.github/workflows/socivi-scheduler.yml` (executes only when both `SOCIVI_SCHEDULER_URL` and `CRON_SECRET` secrets are set).

## 5. Rollback Procedure
1. Revert the Vercel deployment to the last green `2.8.0-rc.1` deployment.
2. Restore any affected workspace collection from the latest redacted V2.9 backup bundle (`POST /api/socivi/v29/store/restore`) or roll back a sync batch via `POST /api/socivi/v29/sync/rollback`.
3. Keep `billingEnabled=false` until pilot acceptance criteria pass.
