# SOCIVI Feature Matrix — V2.9.0-rc.1 (MP101–MP115)

Honest status definitions:
- **IMPLEMENTED & TESTED**: Verified by automated unit/HTTP tests in `npm run test:all` (111/111 PASS).
- **CONFIGURATION_REQUIRED**: Code complete with honest status guards; requires external secrets, OAuth app review, or cloud bucket credentials for live calls.
- **BLOCKED**: Cannot run in the current sandbox (e.g., Java missing locally for Firebase Emulator).
- **NOT_IMPLEMENTED**: Deferred or intentionally disabled.

| MP | Capability | Status | Evidence / Notes |
| --- | --- | --- | --- |
| MP101 | Durable Firestore Data Architecture (18 collections, strict fail-closed prod mode, redacted backups, migrations) | **TESTED** (`CONFIGURATION_REQUIRED` for live Firestore ADC) | `server/persistence/v29DurableStore.ts`; restart, isolation, strict throw, redaction verified in `test:v29`. |
| MP102 | Distributed Publishing Engine (fencing token, lease expiry, stale worker rejection, idempotency, backoff+jitter, `confirmation_pending`, verified evidence, atomic reschedule/cancel) | **TESTED** | `sociviV29EnterpriseService.ts`; verified in `test:v29`. Live provider calls depend on MP103 OAuth. |
| MP103 | Credential Vault & OAuth Security (key-versioned AES-256-GCM, legacy V2.8 read, rotation, PKCE S256, single-use TTL state, 7 honest states) | **TESTED** (`CONFIGURATION_REQUIRED` for live OAuth apps) | Verified in `test:v29`. Threads/LinkedIn/X/Meta/YouTube/TikTok require app secrets & review. |
| MP104 | Media Pipeline & Validation (magic bytes, PNG dims, size/duration, SHA-256 dedupe, quota) | **TESTED** (`CONFIGURATION_REQUIRED` for cloud bucket) | Reuses `mediaStorageAdapters.ts`; honestly returns `durableCloudStored: false`. |
| MP105 | Bulk Content Approval (published-item overwrite guard) | **TESTED** | `bulkApproveWorkspaceContent()` in `sociviV29EnterpriseService.ts`. |
| MP106 | AI Content Factory (`@google/genai` server-side, `store: false`, configurable `GEMINI_MODEL`, quota, prohibited claims, draft-only) | **TESTED** (`CONFIGURATION_REQUIRED` for live `GEMINI_API_KEY`) | Honest 3-way status (`GEMINI_LIVE` / `LOCAL_TEMPLATE_FALLBACK` / `AI_CONFIGURATION_REQUIRED`). |
| MP107 | Persistent Brand DNA | **TESTED** | `upsertV29BrandDna` / `listV29BrandDna` in `brandDna` collection. |
| MP108 | Master Data Sync & Rollback | **TESTED** (`CONFIGURATION_REQUIRED` for live Google Sheets) | `syncSnapshots` persistence & rollback verified; `googleSheetsStatus: "CONFIGURATION_REQUIRED"`. |
| MP109 | Durable Workflow Engine 4.0 (12 node categories, restart recovery checkpoints) | **TESTED** | `sociviV29WorkflowAndAgencyService.ts`; pause-at-approval & resume verified. |
| MP110 | Unified Social Inbox (HMAC-SHA256 webhook, dedupe, SLA, spam, approval-gated AI reply) | **TESTED** (`CONFIGURATION_REQUIRED` for live webhooks) | Timing-safe signature check & duplicate rejection verified in `test:v29`. |
| MP111 | Honest Operational Reporting (`null` vs `0`) | **TESTED** | `buildV29OperationalReport()`. |
| MP112 | Enterprise 10-Role RBAC Matrix | **TESTED** | `hasV29Permission()` across `SUPER_ADMIN`–`CLIENT_VIEWER`. |
| MP113 | Billing / Commercialization | **NOT_IMPLEMENTED** (intentionally disabled) | `billingEnabled = false` preserved across API and UI. |
| MP114 | ROAR Coffee & NEXO Pilots + 8-Step Onboarding | **TESTED** | Exact ROAR tagline & 6 series; `officialScheduleLoaded: false`. |
| MP115 | Observability (correlation IDs & redacted structured logs) | **TESTED** | `x-correlation-id` header verified in HTTP E2E on port `3096`. |
| CI | Firebase Firestore Emulator Tests | **BLOCKED** locally (Java absent) | Runs in `.github/workflows/ci.yml` on Temurin Java 21 + `firebase-tools@14.3.1`. |
