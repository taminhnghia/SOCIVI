# SOCIVI Changelog — V2.9.0-rc.1

**Release Date:** 2026-12-23  
**Previous Version:** `2.8.0-rc.1` (commit `cc5634460a4b53bf1ebd8ddbeb82353d819b3a8c`)  
**Scope:** MP101–MP115 (*Enterprise Operations & Production Reliability*)

## Added
- **MP101 Durable Enterprise Store**: `V29DurableEnterpriseStore` supporting 18 workspace-scoped collections with `firestore` / `local_json` / `demo_memory` adapters, atomic temp-file writes, strict fail-closed production persistence guard (`DURABLE_PERSISTENCE_REQUIRED`), secret-redacted backups (including `envelope` fields), cross-tenant restore rejection, and dry-run migration planner.
- **MP102 Distributed Publishing Engine**: Monotonic `fencingToken`, lease expiry, stale-worker rejection, scoped idempotency (`workspaceId::accountId::contentId`), exponential backoff with jitter, rate-limit cooldown, uncertain-outcome `confirmation_pending` halt, verified-evidence guard, and atomic `reschedule` / `cancel` syncing content and jobs together.
- **MP103 Credential Vault & OAuth Security**: Key-versioned AES-256-GCM envelopes (`v1:<keyId>:<iv>:<tag>:<ciphertext>`) with seamless V2.8 legacy reads, workspace key rotation, persistent single-use TTL OAuth state with PKCE S256, and 7 honest account states.
- **MP104 Media Validation**: Reuses `createMediaStorageProvider`, enforces magic-byte, PNG dimension, file size, and video duration checks, SHA-256 deduplication, workspace quota, and honest `durableCloudStored: false` / `CONFIGURATION_REQUIRED` reporting.
- **MP105 Bulk Approval Safety**: `bulkApproveWorkspaceContent()` with published-item overwrite guard.
- **MP106 Server-Side AI Content Factory**: Configurable `GEMINI_MODEL` (default `gemini-helium`), `@google/genai` `ai.interactions.create` (`store: false`, `User-Agent: aistudio-build`), timeout guard, JSON schema check, workspace quota + persisted `aiUsageRecords`, prohibited-claim check, honest 3-way status, draft-only output.
- **MP107 Brand DNA Persistence**: Persistent `upsertV29BrandDna` / `listV29BrandDna`.
- **MP108 Master Sync Rollback**: Persistent `syncSnapshots` with `rollbackV29SyncBatch()` and honest `googleSheetsStatus: "CONFIGURATION_REQUIRED"`.
- **MP109 Durable Workflow Engine 4.0**: All 12 node categories, persistent checkpoints in `workflowRuns`, and restart-safe `resumeV29WorkflowAfterApproval`.
- **MP110 Unified Social Inbox**: Timing-safe HMAC-SHA256 webhook verification, event deduplication, SLA due dates, spam classification, and approval-gated AI draft replies.
- **MP111 Operational Reporting**: `buildV29OperationalReport()` preserving `null` vs `0`.
- **MP112 Enterprise RBAC**: 10-role matrix (`SUPER_ADMIN` through `CLIENT_VIEWER`) with `hasV29Permission()`.
- **MP114 Pilots**: ROAR Coffee (exact tagline & 6 series) and NEXO multi-brand pilot, 8-step guided onboarding, `officialScheduleLoaded: false`, `billingEnabled: false`.
- **MP115 Observability**: Correlation IDs (`x-correlation-id`) and redacted structured logs.
- **API & UI**: `/api/socivi/v29` router, `SociviV29Panels.tsx` integrated into `SociviOsHub.tsx`, 5 composite Firestore indexes in `firestore.indexes.json`, and 7 new tests in `tests/socivi-v29.test.ts`.

## Fixed
- Hardened backup secret redaction regex in `v29DurableStore.ts` to redact credential `envelope` fields (`accessEnvelope` / `refreshEnvelope`) alongside tokens/secrets.
- Validated workflow node category input against `V29_WORKFLOW_NODE_CATEGORIES` at the `/api/socivi/v29/workflows/runs` route boundary.
- Narrowed `record.id` in `V29DurableEnterpriseStore.put()` for strict TypeScript compilation.

## Changed
- Bumped active application version references from `2.8.0-rc.1` to `2.9.0-rc.1` across `package.json`, `src/config/brand.ts`, `server.ts`, active route handlers, UI labels, CI workflows, and test assertions (leaving historical V2.7/V2.8 module headers untouched).
- Added `sociviV29: "/api/socivi/v29"` alias in `src/config/brand.ts`.

## Security & Dependencies
- No new npm packages introduced; `bun audit --audit-level=high` reports 0 vulnerabilities (918 packages checked, 4 below high).
- `npm run security:scan` checks 256 files with 0 critical findings.
