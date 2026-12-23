# SOCIVI V2.5.0-rc.1 — Feature & Honesty Matrix

Status taxonomy: `VERIFIED`, `IMPLEMENTED`, `DEMO_ONLY`, `CONFIGURATION_REQUIRED`, `BLOCKED`, `PLANNED`.

| Capability | Module / Route | Status | Notes |
| --- | --- | --- | --- |
| Canonical 8+6 Navigation & Legacy Aliases | `src/config/navigation.ts` | `VERIFIED` | Tested in `test:v25` & `test:v23` |
| Flat Semantic Design System (Light/Dark, Reduced Motion) | `src/index.css`, `SociviPrimitives.tsx` | `VERIFIED` | Zero gradients verified by `test:v25` |
| Aggregated Dashboard API (`GET /api/socivi/v25/dashboard`) | `server/routes/sociviV25Routes.ts` | `VERIFIED` | Replaces 14-request startup fan-out; tested live over HTTP |
| Notification Center Header Dropdown | `SociviOsHub.tsx` | `IMPLEMENTED` | Wired to live server notifications in dashboard payload |
| Canonical 12-State Content Lifecycle Summary | `/api/socivi/v25/content/lifecycle-summary` | `VERIFIED` | Tested in `test:v25` & `test:v23` |
| Planning Content Gap Detector (7–30 days) | `/api/socivi/v25/planning/gaps` | `VERIFIED` | Tested live over HTTP in `test:v25` |
| Honest Manual Analytics Reporting (`MANUAL_REPORTED`) | `v24OperationalStore.ts` v5, `/analytics/manual-report` | `VERIFIED` | Persists across reload; zero fake API metrics |
| Safe Local Draft Backup Export/Import | `src/utils/localBackup.ts` | `VERIFIED` | Secret stripping verified on export & import |
| Authoritative Persistence Matrix Disclosure | `/api/socivi/v25/persistence-matrix` | `VERIFIED` | Tested live over HTTP in `test:v25` |
| Team Roles Reference (`experienceModesBypassAuth: false`) | `/api/socivi/v25/team/roles` | `VERIFIED` | Tested live over HTTP in `test:v25` |
| Smart Content Factory & Batch Rollback | `/api/socivi/v24/content-factory/*` | `VERIFIED` | Tested in `test:v24` |
| Maker-Checker Approval Center & Version Drift | `/api/socivi/v24/approvals/*` | `VERIFIED` | Tested in `test:v24` |
| Manual Publishing Workbench & Duplicate Guard | `/api/socivi/v24/publishing/*` | `VERIFIED` | Tested in `test:v24` |
| Campaign Planner Pro & Duplication | `/api/socivi/v24/campaigns/*` | `VERIFIED` | Tested in `test:v24` |
| 15 TIM Ecosystem Pilot Templates | `ecosystemPilotTemplates.ts` | `DEMO_ONLY` | Marked `DEMO_ONLY` / `CONFIGURATION_REQUIRED` |
| Commercial Plans Blueprint (`billingEnabled=false`) | `sociviOsServices.ts` | `VERIFIED` | Billing stays strictly disabled |
| Live Social Publishing (Meta, TikTok, YouTube, X, LinkedIn, Threads) | Provider OAuth & tokens | `CONFIGURATION_REQUIRED` | Never fabricates success; falls back to MANUAL |
| External Provider Analytics Sync | Provider insights APIs | `CONFIGURATION_REQUIRED` | Reports `externalAnalyticsConnected: false` |
| Cloud Object Storage Binary Uploads (R2/S3/GCS) | `mediaStorageAdapters.ts` | `CONFIGURATION_REQUIRED` | SigV4 presigner ready; bucket creds required |
| Production Cloud Firestore Admin Durability on Vercel | `firebaseAdmin.ts` | `CONFIGURATION_REQUIRED` | IAM/starter-tier constraints apply on serverless |
| Firestore Emulator Rules Suite (`npm run test:emulator`) | `tests/firestore-rules/` | `BLOCKED` | Java 11+ runtime unavailable in container |
| Autonomous Paid Billing & Multi-Tenant Checkout | Commercialization phase | `PLANNED` | Deferred until internal ops mature |
