# Changelog — SOCIVI

## [2.4.0-rc.1] — 2026-12-22 (MP31–MP40)
### Added
- `server/persistence/v24OperationalStore.ts`: Atomic file-backed durable store (with honest `demo_memory` fallback on ephemeral serverless runtimes) for manual publishing confirmations, worker heartbeats, approval requests, campaign plans, brand knowledge base, factory batch history, and migration logs.
- `server/services/ecosystemPilotTemplates.ts`: All 15 configurable TIM ecosystem pilot brand templates (`DEMO_ONLY` / `CONFIGURATION_REQUIRED`).
- `server/routes/sociviV24Routes.ts`: Mounted at `/api/socivi/v24` with rate limiting and workspace verification covering Data Health, dry-run migrations (v2→v4), Command Center KPI summary (window & brand filtered), Smart Content Factory batch importer (`merge | update | skip | create_new` + rollback), Manual Publishing Workbench, Approval Center (maker-checker + bulk partial results), Campaign Planner Pro (with conflict detection), Brand Knowledge Base (`rule_based`), 15 Ecosystem Pilots, and persisted scheduler heartbeats.
- `src/features/socivi/SociviOperationalWorkbenches.tsx`: Flat, bilingual VI/EN operational workbench UI mounted inside Content Hub, Calendar, Publisher, Brand Center, Agency Center, and Settings.
- `tests/socivi-v24.test.ts`: 6 new regression tests covering restart recovery, duplicate manual confirm block, maker-checker separation, reapproval on version drift, campaign duplication, and 15 TIM pilot honesty invariants.

### Changed
- `src/features/socivi/SociviLandingShowcase.tsx`: Redesigned showcase page with flat Navy `#101C35` hero, 6-stage pipeline strip, asymmetric bento module grid (`01.`–`06.`), honest 4-mode matrix, feature-gated plans, and FAQ.
- `src/features/socivi/SociviOsHub.tsx`: Upgraded Command Center with real `/api/socivi/v24/command-center/summary` time-window selector (`today | week | month`) and Daily Workbench quick actions.
- `server/routes/sociviV23Routes.ts`: Eliminated volatile in-memory `workerHeartbeats` Map and `manualConfirmations` Array in favor of `defaultV24OperationalStore`.
- Hardened `/pilot/roar/seed`, `/pilot/nexo/seed`, `/repositories/migrate`, and `/scheduler/heartbeat` routes with workspace verification, cron-secret checks, and rate limiting.
- Bumped version to `2.4.0-rc.1` across `package.json`, `src/config/brand.ts`, `server.ts`, routes, UI badges, and tests.

### Verified
- 11 runnable test suites: **75/75 PASS** (`test:v24` 6/6, `test:v23` 5/5, `test:v22` 5/5, `test:v21` 7/7, `test:socivi` 6/6, `test:mp02` 6/6, `test:v13` 8/8, `test:integration` 7/7, `test` 23/23, `test:smoke` 1/1, `test:e2e` 1/1).
- `test:emulator`: `BLOCKED` (Java 11+ unavailable in container).

## [2.3.0-rc.1] — Previous Baseline (MP21–MP30)
- Unified 8-item intention-based navigation, Smart Onboarding Wizard, OnePost 3.0, Magic Upload 3.0, AI Copilot Drawer, Content Hub 6 views, and 69/69 tests PASS.
