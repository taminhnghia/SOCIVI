# SOCIVI Deployment Guide — V2.10.0-rc.1

**Target:** Vercel (`https://socivi.vercel.app/`) with isolated Development, Preview, and Production environments  
**Runtime:** Node.js `22.x` · Bun `1.4.5` (`bun.lock`, `lockfileVersion 2`)

## 1. Pre-Promotion Gate
```bash
bun install --frozen-lockfile
bun audit --audit-level=high
npm run security:scan
npm run lint
npm run test:all
npm run build
```
GitHub Actions (`.github/workflows/ci.yml`) additionally runs `npm run test:emulator` on Temurin Java 21 + `firebase-tools@14.3.1`.

## 2. Production Activation Order
1. Deploy `firestore.rules` and `firestore.indexes.json` via authorized Firebase CI/CLI procedures.
2. Configure `FIREBASE_ADMIN_ENABLED` / ADC and set `SOCIVI_STRICT_PROD_PERSISTENCE=true`.
3. Set `SOCIVI_TOKEN_ENCRYPTION_KEY`, `SOCIVI_TOKEN_ENCRYPTION_KEY_ID`, `SOCIVI_WORKER_SECRET`, `INBOX_WEBHOOK_SECRET`, `INBOX_WEBHOOK_VERIFY_TOKEN`, and `CRON_SECRET`.
4. Leave `SOCIVI_LIVE_PUBLISH_KILL_SWITCH=true` during initial smoke checks, then switch to `false` once the Readiness Dashboard reports expected configuration.
5. Configure Vercel Cron or `.github/workflows/socivi-scheduler.yml` to call `POST /api/socivi/v210/worker/tick` with `Authorization: Bearer $SOCIVI_WORKER_SECRET`, `x-socivi-timestamp`, and unique `x-socivi-nonce`.
6. Keep `billingEnabled=false`.
