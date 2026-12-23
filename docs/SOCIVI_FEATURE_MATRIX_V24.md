# SOCIVI V2.4.0-rc.1 Feature Matrix

| Capability | Status | Evidence / Notes |
|------------|--------|------------------|
| Durable Operational Store (atomic file + restart recovery) | `VERIFIED` | `tests/socivi-v24.test.ts` (temp-file reload test PASS) |
| Data Health Dashboard & v2→v4 dry-run report | `IMPLEMENTED` | `/api/socivi/v24/data-health`, `/migrations/dry-run`, Settings UI |
| Command Center window/brand KPI summary | `IMPLEMENTED` | `/api/socivi/v24/command-center/summary` + `SociviOsHub.tsx` |
| Smart Content Factory batch importer (`merge/update/skip/create_new` + rollback) | `IMPLEMENTED` | `/api/socivi/v24/content-factory/*` (max 50 rows/request) |
| Manual Publishing Workbench + duplicate guard | `VERIFIED` | `tests/socivi-v24.test.ts` (duplicate blocked, destination-scoped) |
| Approval Center maker-checker + version drift reapproval | `VERIFIED` | `tests/socivi-v24.test.ts` (self-approve & drift blocked) |
| Campaign Planner Pro + duplication + conflict check | `VERIFIED` | `tests/socivi-v24.test.ts` (creation & duplication PASS) |
| Brand Knowledge Base (7 categories, `rule_based`) | `VERIFIED` | Persisted across reload in `tests/socivi-v24.test.ts` |
| 15 TIM Ecosystem Pilot Brand Templates | `VERIFIED` | `tests/socivi-v24.test.ts` (all 15 `DEMO_ONLY` / `CONFIGURATION_REQUIRED`) |
| Redesigned Showcase / Intro Page | `IMPLEMENTED` | `src/features/socivi/SociviLandingShowcase.tsx` |
| Firestore Durable Backend (live cloud) | `CONFIGURATION_REQUIRED` | Requires live credentials & Emulator Java 11+ verification |
| Live Social Provider Auto-Publishing | `CONFIGURATION_REQUIRED` | Requires official provider OAuth/tokens |
| Firebase Emulator Test Suite | `BLOCKED` | Java 11+ unavailable in current container |
| Commercial SaaS Billing | `PLANNED` | `billingEnabled = false` enforced |
