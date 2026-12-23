# SOCIVI V2.7.0-rc.1 — Feature Status Matrix (MP71–MP85)

Honest classification definitions:
- `VERIFIED`: Confirmed by automated tests, static checks, or build in this environment.
- `IMPLEMENTED`: Code complete; external credential, live account, or CI runner needed for full live verification.
- `CONFIGURATION_REQUIRED`: Requires user-supplied API keys, OAuth apps, or IAM grants.
- `BLOCKED`: External prerequisite missing in this execution container.
- `DEMO_ONLY`: Safe non-LIVE operational simulation/seed data.

| ID | Capability | Status | Evidence / Notes |
| --- | --- | --- | --- |
| MP71 | CI/CD Repair & Bun `1.4.5` Lockfile v2 Alignment | `VERIFIED` | `.bun-version`, `.node-version`, `.github/workflows/ci.yml`, `socivi-scheduler.yml`, `test:v27` |
| MP72 | Vercel Deployment Readiness & Env Diagnostics | `VERIFIED` | `GET /api/socivi/v27/readiness` confirms API rewrite, SPA fallback, cron, rollback notes |
| MP73 | Firebase Production Readiness & Composite Indexes | `IMPLEMENTED` | `firestore.indexes.json` (8 indexes) wired in `firebase.json`; live Admin SDK IAM requires user-owned GCP project |
| MP74 | Official Social Provider 6-State Matrix | `VERIFIED` | `GET /api/socivi/v27/connections/matrix` (0 fake connections; `CONFIGURATION_REQUIRED` when keys unset) |
| MP75 | Calendar / Queue Reschedule & Cancel | `VERIFIED` | `PATCH /calendar/:id/reschedule` & `DELETE /calendar/:id/schedule` tested in `test:v27` |
| MP76 | Media Upload Validator (MIME, Traversal, Ratios) | `VERIFIED` | `POST /api/socivi/v27/media/validate` enforces `1:1`, `4:5`, `9:16`, `16:9` |
| MP77 | Content Master Sync Dry-Run Preview | `VERIFIED` | 15 canonical fields; `PROTECTED_APPROVED` prevents silent overwrites |
| MP78 | Universal Publishing Studio Draft & Duplicate | `VERIFIED` | `POST /studio/draft` & `POST /studio/duplicate/:id` persist safely with `ContentMasterItem.id` |
| MP79 | Smart Content Calendar & Conflict Detection | `VERIFIED` | Channel+hour collision check, 14-day gap dates, UI mounted in `calendar` |
| MP80 | Workflow Studio 2.0 Metadata | `VERIFIED` | 3 modes (`simple`, `template`, `advanced`), 13 canonical node types, approval gate enforced |
| MP81 | AI Content Factory (Draft-Only) | `VERIFIED` | `externalAiCalled = false` when unconfigured; `billingEnabled = false`; always requires approval |
| MP82 | ROAR Coffee Pilot (`CJ/RWM/RCF/J/NP`) | `DEMO_ONLY` | `RCF` = *ROAR Coffee Fast*, `cadence = configurable`, `officialScheduleLoaded = false` |
| MP83 | NEXO Ecosystem 14-Brand Readiness | `DEMO_ONLY` | All 14 named brands present; `autoCreatedLiveAccounts = false` |
| MP84 | Security & Dependency Audit | `CONFIGURATION_REQUIRED` | Internal scanner: 246 files, 0 critical findings. `bun audit --audit-level=high` flags 3 upstream advisories (see `SOCIVI_SECURITY_AUDIT_V27.md`) |
| MP85 | Firebase Emulator Local Suite | `BLOCKED` | Java runtime unavailable locally; CI runs with Temurin Java 21 + `firebase-tools@14.3.1` |
