# SOCIVI Changelog — V2.10.0-rc.1

**Release Date:** 2026-12-23  
**Previous Version:** `2.9.0-rc.1` (commit `645550f98776ceb3e35c50452753e6b20051b54d`)  
**Scope:** MP116–MP130 (*Internal Live Pilot & Real Social Operations*)

## Added
- **MP116 Internal Worker Auth & Replay Guard** (`server/middleware/workerAuth.ts`): Timing-safe Bearer secret validation (`SOCIVI_WORKER_SECRET` / `CRON_SECRET`), fail-closed when unset, timestamp drift window, and single-use nonce replay rejection.
- **MP118 Prioritized Connection Center**: Facebook Pages (P1), Instagram Professional & Threads (P2), LinkedIn / YouTube / TikTok / X (P3), setup guides, honest status states, and token-free responses.
- **MP119 Canonical Live Publish Pipeline**: Server-enforced approval, verified account, durable persistence check, kill-switch check, and audit logging.
- **MP120 Production-Safe Scheduler Tick**: Stale lease recovery, due-job discovery, bounded batch execution, uncertain-outcome `confirmation_pending` halt, DLQ & backlog counts, and persisted `scheduler_heartbeat_latest`.
- **MP121 Signed Direct Upload Tickets**: Prefers `firebase_storage`, checks SHA-256 deduplication, enforces transactional quota ledger (`__quota_ledger__`) to prevent concurrent quota races, and keeps `durableCloudStored: false` until remote object verification succeeds.
- **MP123 Per-Account Conflict Detection**: `detectV210AccountConflicts()` using UTC storage and `Asia/Ho_Chi_Minh` local display.
- **MP126 Inbox Webhook Challenge**: `GET /api/socivi/v210/inbox/webhook` with timing-safe `INBOX_WEBHOOK_VERIFY_TOKEN` verification.
- **MP127 Separated Honest Analytics**: Separates `providerReported`, `internalOperational`, `estimated`, and `demoData` with freshness & source metadata.
- **MP128 UX Modes & Onboarding**: `SIMPLE` (6 nav items), `PROFESSIONAL`, and `AGENCY` navigation maps + 6-step onboarding wizard.
- **MP129 Live Pilots**: ROAR Coffee with all 8 streams (`Coffee Journey`, `Coffee World Menu`, `Coffee Fast`, `Coffee Journal`, `Nutrition 360`, `Coffee Lab`, `World Atlas`, `Coffee Market News`) and NEXO Ecosystem multi-brand pilot.
- **MP130 Go-Live Control**: 11-check readiness dashboard, auth-gated live publishing kill switch (`SOCIVI_LIVE_PUBLISH_KILL_SWITCH` + durable workspace override), and 9 operational runbooks.
- **UI & Tests**: `SociviV210Panels.tsx` wired into `SociviOsHub.tsx`, `sociviV210Router` mounted at `/api/socivi/v210`, and 6 new tests in `tests/socivi-v210.test.ts` (`test:v210`).

## Hardened
- Hardened `server/routes/sociviV29Routes.ts` to ignore client-supplied `requireApproved`, `requireVerifiedAccount`, `verifiedByProvider`, `authorizedReconciler`, `actor`, and `approver`; gated `/queue/:jobId/{lease,fail,confirm}` behind `requireInternalWorkerAuth`.
- Ignored client-supplied `workspaceQuotaBytes` in `/api/socivi/v210/media/upload-ticket` and rejected client-claimed `remoteObjectVerified` on `/verify`.

## Changed
- Bumped active version references from `2.9.0-rc.1` to `2.10.0-rc.1` across `package.json`, `src/config/brand.ts`, `server.ts`, active routers, UI badges, CI workflows, and test assertions.
- Added `sociviV210: "/api/socivi/v210"` alias to `src/config/brand.ts`.
