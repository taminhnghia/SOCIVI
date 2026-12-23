# Changelog — SOCIVI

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
