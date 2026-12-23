# SOCIVI Architecture — V2.10.0-rc.1

**Release:** `2.10.0-rc.1` · *Internal Live Pilot & Real Social Operations* (MP116–MP130)  
**Baseline:** `2.9.0-rc.1` (commit `645550f98776ceb3e35c50452753e6b20051b54d`)  
**Repository:** `https://github.com/taminhnghia/SOCIVI.git`  
**Deployment:** `https://socivi.vercel.app/`  
**Billing Mode:** `billingEnabled = false`

## 1. Consolidation Strategy
V2.10 extends the canonical V2.9 durable store, publishing queue, media adapters, workflow engine, and RBAC model rather than duplicating engines. Legacy API routes (`/api/socivi/*`, `/api/socivi/v23`–`/v29`, `/api/platform/*`, `/api/v13/*`) remain backward compatible.

## 2. Trust-Boundary Architecture (MP116)
User-facing endpoints and internal worker endpoints are strictly separated:
- **User APIs** (`/api/socivi/v210/*`, `/api/socivi/v29/*`): Authenticated via `resolveVerifiedWorkspace` and `getAuthContext`. Client-supplied `verifiedByProvider`, `authorizedReconciler`, `requireApproved`, `requireVerifiedAccount`, `actor`, `approver`, and `workspaceQuotaBytes` are ignored/rejected.
- **Internal Worker APIs** (`/api/socivi/v210/worker/*`, plus hardened V2.9 `/queue/:jobId/{lease,fail,confirm}`): Gated by `requireInternalWorkerAuth` in `server/middleware/workerAuth.ts` using timing-safe Bearer authentication (`SOCIVI_WORKER_SECRET` or `CRON_SECRET`), `x-socivi-timestamp` drift window (5 min), and `x-socivi-nonce` replay cache.

## 3. Core V2.10 Modules
- `server/middleware/workerAuth.ts` — Timing-safe internal worker auth & replay protection.
- `server/services/sociviV210Service.ts` — Canonical V2.10 orchestration layer (kill switch, prioritized connection center, live publish gate, scheduler tick & heartbeat, signed upload tickets with transactional quota ledger, per-account conflict detector, separated honest analytics, UX modes & 6-step onboarding, ROAR 8-stream & NEXO pilots, 11-check readiness dashboard & 9 runbooks).
- `server/routes/sociviV210Routes.ts` — Mounted at `/api/socivi/v210` with correlation IDs, rate limiting, and webhook challenge verification (`GET /inbox/webhook`).
- `src/features/socivi/SociviV210Panels.tsx` — Flat zero-gradient bilingual Go-Live Readiness & Pilot Control panels (`#101C35` Navy, `#2DD4BF` Teal, `#6366F1` Indigo, `#F8FAFC` Light) integrated into `SociviOsHub.tsx`.
