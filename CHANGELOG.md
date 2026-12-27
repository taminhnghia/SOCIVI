# Changelog — SOCIVI

## [2.13.1] — 2026-12-27 (Production Final Patch)
### Security & Reliability
- **Real Cloud `confirm-upload`:** Removed reliance on client `objectVerifiedOnRemote` flag in `mediaStorageAdapters.ts`; added authenticated SigV4 `HEAD`/`GET` (R2/S3) and GCS metadata + `alt=media` readback (Firebase Storage) verifying MIME magic bytes, size limits, and SHA-256 checksums before persisting verified `mediaMetadata` in `defaultV29Store`. Implemented real `getObjectMetadata`.
- **Legacy Media & OAuth Unification:** Migrated `/api/socivi/media-storage/*` onto `resolveSharedDurableMediaAdapter()` (fail-closed `409 CONFIGURATION_REQUIRED` in production, persists verified `mediaMetadata`). Migrated `/api/socivi/v212/oauth/pkce/init` and `/oauth/state/verify` onto durable transactional `oauthSessions` (`createDurableOAuthPkceSession`, `consumeDurableOAuthStateSession`). Blocked local disk media writes in `sociviV212Service.ts` when `NODE_ENV=production`, `VERCEL`, or `SOCIVI_STRICT_PROD_PERSISTENCE=true`.
- **Hardened Google Sheets Writeback:** Added per-sheet+tab async concurrency locking (`withSheetWriteLock`), duplicate `contentCode` detection (`DUPLICATE_CONTENT_CODE_IN_SHEET`), strict A1 range/column bounds validation (`validateSheetRange`), and explicit writeback field allowlisting (`ALLOWED_SHEET_WRITEBACK_FIELDS`).
- **Transactional ROAR Batch Scheduling:** Rewrote `batchApproveAndScheduleRoar` to enforce per-channel RBAC (`allowedChannelIds` -> `403 CHANNEL_ACCESS_DENIED`), create real idempotent `publishingJobs` inside `store.transact`, skip duplicates (`duplicateSkippedCount`), and mutate/persist content items strictly after commit succeeds.
- **Strict `/api/ready`:** Now returns HTTP `200 READY` only when `REQUIRE_BACKEND_AUTH=true` AND persistence, cloud media storage, Google OAuth, Meta OAuth, and scheduler heartbeat have live verification evidence; explicitly distinguishes `CONFIGURATION_REQUIRED`, `CONFIGURED`, and `VERIFIED_LIVE`.
- **Real OAuth Callback & Redirect URI Guard:** Added `validateOAuthRedirectUri` (HTTPS enforcement outside local dev, allowlist check via `GOOGLE_REDIRECT_URI` / `ALLOWED_OAUTH_REDIRECT_URIS` / `APP_URL`, exact match against stored session) and `GET /api/socivi/customer-zero/google/oauth/callback` browser redirect handler with durable state->workspace lookup and zero token leakage.
- **Release & Tests:** Bumped version from `2.13.0-rc.1` to `2.13.1`, added `ALLOWED_OAUTH_REDIRECT_URIS` to `.env.example`, created `tests/socivi-v2131.test.ts` (`test:v2131` in `test:all`), and added `docs/SOCIVI_V2131_RELEASE_REPORT.md`.

## [2.13.0-rc.1] — 2026-12-27 (MP186–MP192 — Production Integration & Go Live)
### Added
- **MP186 — Cloud Media Upload Readiness:** Added `GET /api/socivi/customer-zero/media/adapters`, `POST /media/upload-url`, and `POST /media/confirm-upload` enforcing SHA-256 checksums, workspace prefix isolation, and durable cloud storage adapters (R2/S3/Firebase Storage); refuses silent local disk fallback for production media.
- **MP187 — Durable Google OAuth & Exact Row Upsert:** Added `createGoogleOAuthSession`, `completeGoogleOAuthCallback` (transactional state consume, replay/expiry/nonce checks, PKCE `code_verifier`), `refreshGoogleWorkspaceToken`, `getStoredGoogleAccessToken`, `getGoogleOAuthConnectionStatus`, and `upsertSheetRowByContentCode` (exact `contentCode` match + `PUT`, eliminating duplicate `:append`). Wired `/google/oauth/*` and `/google/upsert-row` routes.
- **MP188 — Transactional Quota, Server-Authoritative Preflight & Backup Verifier:** Rewrote `consumeRenderQuotaAttempt` with `store.transact` + `computeNextMidnightInTimezoneUtc` (`00:00 Asia/Ho_Chi_Minh` = `17:00:00.000Z`). Added `evaluateServerAuthoritativePreflight` (ignores client security booleans) and `verifyWorkspaceBackupAndRestore` (`POST /backup/verify` checking parity, secret redaction, and cross-tenant denial). Hardened legacy `sociviRoutes.ts` routes with workspace guards and Owner/Admin RBAC on `/scheduler/pause` & `/scheduler/resume`.
- **MP190 — ROAR Customer Zero Hub:** Added `getRoarCustomerZeroSummary` and `batchApproveAndScheduleRoar` (`GET /roar/summary`, `POST /roar/batch` with `dryRun` default `true`, 2–5 posts/day, 2–3 videos/day, VI–EN bilingual enforcement, `4:5 -> 1:1 -> 1:1`, Mr. Dot quota, kill switch).
- **MP192 — Standardized Readiness & Tests:** Added `GET /api/ready` returning HTTP `200` when ready or `503 configuration_required` honestly. Added `tests/socivi-v213.test.ts` (`test:v213`) and `docs/SOCIVI_V213_RELEASE_REPORT.md`.

### Changed
- Bumped version from `2.12.1-rc.1` to `2.13.0-rc.1` across code, UI, routes, services, `package.json`, and regression tests.
- Deduplicated `FIREBASE_STORAGE_BUCKET=` in `.env.example`.
- Surfaced Google OAuth status, direct cloud upload readiness, backup/restore verifier, and ROAR batch dry-run in `V2CustomerZeroHub.tsx` Admin Advanced panel.

## [2.12.1-rc.1] — 2026-12-27 (MP181–MP185 — Customer Zero Hardening & Operational Completion)
### Security (MP181)
- Hardened all `/api/socivi/customer-zero/*` mutating routes and sensitive reads with real Bearer session auth (`allowPreviewWhenAuthOptional: false`) and explicit RBAC (`Owner`/`Admin`/`Manager`).
- Kept `verifySameOriginMutation` strictly as CSRF defense-in-depth — never as a substitute for authentication.
- Added replay nonce protection (`x-request-nonce` / `x-idempotency-key` -> `409 REPLAY_DETECTED`), cross-workspace denial (`403 CROSS_WORKSPACE_DENIED`), quota/metrics tamper rejection, and immutable secret-redacted audit logging (`GET /api/socivi/customer-zero/audit`).
- Added in-memory `getMemberBearerAuthHeader()` helper in `src/utils/rbacAuth.ts` and wired it into `V2CustomerZeroHub.tsx` with clean 401/403 bilingual messages.

### Added (MP182–MP184)
- **15-Step Tracked Customer Zero Workflow (`customerZeroService.ts`, `customerZeroRoutes.ts`, `V2CustomerZeroHub.tsx`):** Persistent per-workspace step state recording status, timestamp, actor, verification result, and evidence reference.
- **Durability & Cold-Start Readiness Report:** `GET /api/socivi/customer-zero/readiness/durability` reporting Firestore backend status, cloud media storage adapters, queue/DLQ/idempotency counts, scheduler heartbeat, backup/rollback snapshots, and zero Vercel `/tmp` reliance.
- **8-Platform Verified Matrix:** Expanded `getMultiplatformHubContract()` and added `getVerifiedMultiplatformMatrix()` covering `facebook_pages`, `instagram_professional`, `tiktok`, `youtube`, `zalo_oa`, `linkedin_org`, `threads`, and `x_twitter` plus Google Sheets/Drive status; marks `CONNECTED` strictly only when credentials AND a verified account exist in store.
- **Tests:** Added `tests/customer-zero-mp181.test.ts` (`test:mp181`) verifying per-endpoint RBAC, same-origin-without-Bearer rejection, cross-workspace isolation, replay protection, quota/metrics tampering guards, audit logs, 15-step workflow persistence, durability honesty, and 8-platform `CONNECTED` strictness.

### Changed (MP185)
- Bumped version from `2.12.0-rc.1` to `2.12.1-rc.1` across code, UI, routes, and regression tests.
- Synced `README.md`, `docs/GO_LIVE_READINESS.md`, `docs/PRODUCTION_SETUP_HANDBOOK.md`, and added `docs/SOCIVI_V2121_ACCEPTANCE_REPORT.md`.

## [2.12.0-rc.1] — 2026-12-26 (MP171–MP180 — Customer Zero Foundation)
- Added `customerZeroService.ts`, `googleWorkspaceSyncService.ts`, `customerZeroRoutes.ts`, `V2CustomerZeroHub.tsx`, ordered media manifests, fail-closed pre-publish gates, readback verification, write-back-only Sheet retry, 150/day render quota ledger, sanitized 200-code/600-image fixture, and `tests/customer-zero.test.ts`.
- Previous baseline verified at 22/22 suites (148/148 tests PASS).

## [2.5.0-rc.1] — 2026-12-23 (MP41–MP55)
### Added
- `src/components/ui/SociviPrimitives.tsx`: Reusable flat UI primitives (`SociviButton`, `SociviCard`, `SociviSectionHeader`, `SociviEmptyState`, `SociviErrorState`, `SociviSkeleton`, `SociviToast`).
- `src/utils/localBackup.ts`: Safe browser preference and local draft backup export/import utilities that strip secret/token/apiKey/password/credential/private_key/authorization keys on both export and import.
- `src/services/sociviApiClient.ts`: Scoped API client with `AbortSignal` support for `fetchDashboardAggregate` and `fetchWorkspaceContentPage`.
- `server/routes/sociviV25Routes.ts`: Mounted at `/api/socivi/v25` with rate limiting (`240 req/min`) and `resolveVerifiedWorkspace`:
  - `GET /dashboard` — single aggregated dashboard API replacing the 14-request startup fan-out.
  - `GET /persistence-matrix` — authoritative persistence backend disclosure per entity.
  - `GET /content/lifecycle-summary` — canonical 12-state breakdown.
  - `GET /planning/gaps` — 7–30 day scheduled content gap detector.
  - `GET /analytics/manual-report` & `POST /analytics/manual-report` — honest `MANUAL_REPORTED` metrics persisted in `V24OperationalStore`.
  - `GET /team/roles` — RBAC role reference confirming `experienceModesBypassAuth: false`.
- `src/features/socivi/SociviV25Panels.tsx`: Modular V2.5 panels (`SociviLifecycleStrip`, `SociviPlanningGapsPanel`, `SociviManualAnalyticsPanel`, `SociviPersistenceBackupPanel`, `SociviTeamPermissionsPanel`).
- `tests/socivi-v25.test.ts`: 6 new regression tests covering brand/billing invariants, 8+6 nav & legacy aliases, secret-stripping backup helpers, `schemaVersion: 5` reload persistence, CSS flat-design/dark/reduced-motion sanity, and live `/api/socivi/v25/*` HTTP endpoints.
- V2.5 documentation deliverables (`docs/SOCIVI_*_V25.md`, `SOCIVI_PRODUCTION_CHECKLIST.md`, `SOCIVI_DEFERRED_SERVICES.md`).

### Changed
- `src/index.css`: Replaced brittle `!important` dark-mode inversion rules with clean `:root` / `html.dark` semantic custom properties, `@custom-variant dark (&:where(.dark, .dark *));`, `:focus-visible` outlines, and `@media (prefers-reduced-motion: reduce)`.
- `src/config/navigation.ts`: Reorganized into 8 primary workspaces and 6 administration workspaces, added `campaigns`, `manual-publish`, `approvals`, and `team` sub-views, and preserved all legacy deep-link aliases.
- `server/persistence/v24OperationalStore.ts`: Non-destructive upgrade to `schemaVersion: 5` adding persisted `manualAnalyticsReports` (with automatic empty-array migration from `schemaVersion: 4`).
- `src/features/socivi/SociviOsHub.tsx`: Switched startup loading to `/api/socivi/v25/dashboard` + `/api/socivi/content` with `AbortController`-guarded on-demand tab loads, added Notification Center header dropdown, fixed `x-workspace-id` headers on `seedRoar` / `seedNexo` calls, and mounted V2.5 panels.
- Updated version to `2.5.0-rc.1` across `package.json`, `src/config/brand.ts` (with `apiAliases.sociviV25`), `server.ts`, route modules, UI shells, and test suites.

### Verified
- 12 runnable automated test suites: **81/81 PASS** (`test:v25` 6/6, `test:v24` 6/6, `test:v23` 5/5, `test:v22` 5/5, `test:v21` 7/7, `test:socivi` 6/6, `test:mp02` 6/6, `test:v13` 8/8, `test:integration` 7/7, `test` 23/23, `test:smoke` 1/1, `test:e2e` 1/1).
- `test:emulator`: `BLOCKED` (Java 11+ unavailable in container).

## [2.4.0-rc.1] — 2026-12-22 (MP31–MP40)
### Added
- `server/persistence/v24OperationalStore.ts`: Atomic file-backed durable store (with honest `demo_memory` fallback on ephemeral serverless runtimes) for manual publishing confirmations, worker heartbeats, approval requests, campaign plans, brand knowledge base, factory batch history, and migration logs.
- `server/services/ecosystemPilotTemplates.ts`: All 15 configurable TIM ecosystem pilot brand templates (`DEMO_ONLY` / `CONFIGURATION_REQUIRED`).
- `server/routes/sociviV24Routes.ts`: Mounted at `/api/socivi/v24` covering Data Health, dry-run migrations (v2→v4), Command Center KPI summary, Smart Content Factory batch importer, Manual Publishing Workbench, Approval Center, Campaign Planner Pro, Brand Knowledge Base, 15 Ecosystem Pilots, and scheduler heartbeats.
- `tests/socivi-v24.test.ts`: 6 regression tests.

### Verified
- 11 runnable test suites: **75/75 PASS**.

## [2.3.0-rc.1] — Previous Baseline (MP21–MP30)
- Unified 8-item intention-based navigation, Smart Onboarding Wizard, OnePost 3.0, Magic Upload 3.0, AI Copilot Drawer, Content Hub 6 views, and 69/69 tests PASS.
