# Vercel Deployment Guide (`V1.2.2`)

This document reflects the current `vercel.json` and serverless runtime architecture in SocialFlow `1.2.2-rc.1`.

## 1. Current `vercel.json` Configuration

- **Framework:** `vite`
- **Install:** `npm install --legacy-peer-deps`
- **Build:** `npm run build` (`outputDirectory: dist`)
- **API Function:** `api/index.ts` (`maxDuration: 30`)
- **Built-in Cron:** `GET /api/automation/cron/tick` at `0 1 * * *` (once daily, compatible with Vercel Hobby)
- **Rewrites:** `/api/(.*)` → `/api/index`, all other routes → `/index.html`
- **Security/Cache Headers:** `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, immutable `/assets/*`, no-cache `/sw.js` & `/manifest.webmanifest`.

## 2. Serverless Lifecycle Safety

- **No background `setInterval` loops on serverless:** `server/autonomousRuntime.ts` guards in-process interval tickers when running on Vercel/serverless.
- **Lazy initialization:** `server.ts` calls `ensureRuntimeInitialized()` once per warm container on `/api/automation`, `/api/health`, and `/api/system/health`.
- **Cold-start persistence:** Serverless containers have ephemeral filesystems. Do **not** rely on `FileQueueRepository` in Vercel production — enable `FirestoreQueueRepository` via `FIREBASE_ADMIN_ENABLED=true` + `FIREBASE_PROJECT_ID` + ADC/WIF.

## 3. Recommended Production Environment Variables on Vercel

```env
FIREBASE_ADMIN_ENABLED=true
FIREBASE_PROJECT_ID=<your-gcp-project-id>
FIREBASE_DATABASE_ID=(default)
REQUIRE_DURABLE_QUEUE=true
REQUIRE_BACKEND_AUTH=true
SCHEDULER_MODE=external-cron
EXPECTED_CRON_INTERVAL_SECONDS=300
CRON_MAX_JOBS_PER_SWEEP=5
CRON_MAX_EXECUTION_MS=20000
CRON_SECRET=<strong-random-secret>
REQUIRE_CRON_SECRET=true
INBOUND_WEBHOOK_SECRET=<strong-random-secret>
REQUIRE_WEBHOOK_SECRET=true
```

## 4. `tsx` Runtime Note for Self-Hosted Node.js

- `package.json` uses `"start": "tsx server.ts"` (compatible with Node.js `22.x`).
- Note that `tsx` is currently listed under `devDependencies` in `package.json`. If deploying to a Docker/VM host using `npm ci --omit=dev`, either install full dependencies or move `tsx` to `dependencies` / compile `server.ts` to JS in your Dockerfile before running `npm start`.
- On Vercel, `@vercel/node` compiles `api/index.ts` automatically and does not invoke `npm start`.
- Also note: when running `npm start` inside process supervisors, sending `SIGTERM` directly to the `tsx server.ts` process exits cleanly with code `0` (the `npm` CLI wrapper may swallow `SIGTERM` and exit with `null`).

## 5. Pre-Deployment Checklist

1. `npm run typecheck` — PASS
2. `npm run lint` — PASS
3. `npm test` — 23/23 PASS
4. `npm run test:integration` — 7/7 PASS
5. `npm run test:smoke` — 1/1 PASS
6. `npx firebase emulators:exec --only firestore "npm run test:emulator"` — PASS (run locally with Java 11+)
7. `npm run build` — PASS
8. Configure external 1–5 min cron (see `docs/SCHEDULER_24_7_SETUP.md`)
9. Confirm `/api/health` returns `version`, `firestoreStatus: "FIRESTORE_READY"`, and `ready24x7: true` after deploy.
