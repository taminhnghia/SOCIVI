# SOCIVI V2.7.0-rc.1 — Architecture Overview

- **Product**: SOCIVI Unified Social & Content OS
- **Version**: `2.7.0-rc.1`
- **Baseline**: `2.6.0-rc.1` (MP01–MP70 preserved)
- **Repository**: `https://github.com/taminhnghia/SOCIVI.git`
- **Production URL**: `https://socivi.vercel.app/`
- **Billing Invariant**: `billingEnabled = false`

## 1. Runtime Topology

- **Frontend**: React 19 + TypeScript + Vite SPA + Tailwind CSS v4 + XYFlow (`@xyflow/react`).
- **Backend API**: Express (`server.ts`) mounted locally on port `3000` in dev and exported via `api/index.ts` for Vercel serverless deployment (`vercel.json` rewrites `/api/(.*) -> /api/index` and `/(.*) -> /index.html`).
- **API Versioning & Backward Compatibility**:
  - `/api/socivi/v27` (new in V2.7: readiness, 6-state matrix, media validator, content-master dry-run preview, studio draft/duplicate, smart calendar reschedule/cancel, workflow studio 2.0 meta, draft-only AI Content Factory, ROAR + 14-brand NEXO pilots)
  - `/api/socivi/v26`, `/api/socivi/v25`, `/api/socivi/v24`, `/api/socivi/v23`, `/api/socivi`, `/api/platform`, `/api/v13` remain operational.

## 2. CI/CD & Lockfile Architecture (MP71)

- `.bun-version` pins `1.4.5`; `.node-version` pins `22`.
- `bun.lock` uses `"lockfileVersion": 2`. All GitHub Actions jobs in `.github/workflows/ci.yml` use `bun-version: "1.4.5"` and enforce `bun install --frozen-lockfile`.
- `firebase-tools@14.3.1` is pinned with Temurin Java `21` (`actions/setup-java@v4`).
- `deploy-gate` depends strictly on `[verify, security, firebase-emulator]` and only runs on pushes to `main`.
- `.github/workflows/socivi-scheduler.yml` uses `concurrency: { group: socivi-scheduler-tick, cancel-in-progress: false }`.

## 3. Data & Persistence Architecture (MP73)

- `firestore.indexes.json` defines 8 composite indexes across `contentItems`, `scheduledJobs`, `approvalRequests`, `workflowRuns`, `mediaAssets`, `auditLogs`, and `campaigns`, referenced from `firebase.json`.
- `LIVE` mode requires `FIREBASE_ADMIN_ENABLED=true`, `REQUIRE_BACKEND_AUTH=true`, and `REQUIRE_DURABLE_QUEUE=true` with verified project IAM (`roles/datastore.user`).
- Without Admin SDK enabled, workspace state stays safely non-LIVE in atomic local storage (`data/socialflow-platform.json` + V2.4 operational store).

## 4. UI Architecture & Design Tokens

- Flat enterprise palette: Navy `#101C35`, Teal `#2DD4BF`, Indigo `#6366F1`, Light `#F8FAFC`. Zero gradients, zero static status pills, tabular numerals on metrics/timestamps, semantic Light/Dark CSS tokens.
- Six new operational panels in `src/features/socivi/SociviV27Panels.tsx` mounted directly into existing `SociviOsHub.tsx` sections (`settings`, `integrations`, `calendar`, `content`, `ai-studio`, `agency`).
