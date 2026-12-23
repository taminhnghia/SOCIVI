# SOCIVI Feature Matrix — V2.10.0-rc.1 (MP116–MP130)

Mandatory status vocabulary: `IMPLEMENTED_AND_TESTED`, `IMPLEMENTED_NOT_LIVE_VERIFIED`, `CONFIGURATION_REQUIRED`, `PERMISSION_REQUIRED`, `BLOCKED`, `NOT_IMPLEMENTED`.

| MP | Capability | Status | Evidence / Notes |
| --- | --- | --- | --- |
| MP116 | Trust Boundary & Security Hardening | `IMPLEMENTED_AND_TESTED` | `workerAuth.ts`, hardened `sociviV29Routes.ts`, unauth confirm/tick & replay tests in `test:v210`. |
| MP117 | Canonical Data & Firestore Activation | `CONFIGURATION_REQUIRED` | Durable 18-collection store & fail-closed guard implemented; live Admin ADC & remote index deploy required. |
| MP118 | Real Social Connection Center | `CONFIGURATION_REQUIRED` | P1/P2/P3 provider flow, guides, and token-free responses `IMPLEMENTED_AND_TESTED`; OAuth secrets & app review needed for live connections. |
| MP119 | Live Publishing Engine | `IMPLEMENTED_AND_TESTED` | Approval, verified account, kill switch, idempotency, lease/fencing, and `confirmation_pending` tested; live provider publish `IMPLEMENTED_NOT_LIVE_VERIFIED`. |
| MP120 | Scheduler & Background Workers | `IMPLEMENTED_AND_TESTED` | Stale recovery, DLQ, backlog alert, heartbeat tested via `runV210SchedulerTick`; Vercel/external cron activation `CONFIGURATION_REQUIRED`. |
| MP121 | Real Cloud Media Library | `CONFIGURATION_REQUIRED` | Transactional quota ledger, dedupe, and signed upload ticket `IMPLEMENTED_AND_TESTED`; bucket credentials needed for `durableCloudStored: true`. |
| MP122 | Content Publishing Studio 5.0 | `IMPLEMENTED_NOT_LIVE_VERIFIED` | Unified studio reused from V2.8/V2.9 with strict approval/conflict integration. |
| MP123 | Master Data & Content Calendar | `IMPLEMENTED_AND_TESTED` | Per-account conflict detection (`Asia/Ho_Chi_Minh`) verified in `test:v210`; Google Sheets live sync `CONFIGURATION_REQUIRED`. |
| MP124 | AI Content Factory | `CONFIGURATION_REQUIRED` | Server-side `@google/genai` (`store: false`, configurable `GEMINI_MODEL`) implemented; live `GEMINI_API_KEY` required for live responses. |
| MP125 | Automation Builder | `IMPLEMENTED_AND_TESTED` | Durable workflow checkpoints & restart recovery preserved from V2.9. |
| MP126 | Social Inbox & Engagement | `CONFIGURATION_REQUIRED` | Timing-safe HMAC-SHA256 ingestion & `GET /inbox/webhook` challenge verified; provider webhook secrets required. |
| MP127 | Analytics & Operations Center | `IMPLEMENTED_AND_TESTED` | Honest separation (`providerReported` null vs `internalOperational` counts) verified; live provider insights `PERMISSION_REQUIRED`. |
| MP128 | Simplified UX & Onboarding | `IMPLEMENTED_AND_TESTED` | `SIMPLE`/`PROFESSIONAL`/`AGENCY` maps & 6-step onboarding verified. |
| MP129 | ROAR Coffee (8 streams) & NEXO Pilots | `IMPLEMENTED_AND_TESTED` | Exact 8 ROAR streams, NEXO capabilities, `officialScheduleLoaded=false`, `autoPublishDemoContent=false`. Live test Page `CONFIGURATION_REQUIRED`. |
| MP130 | Release Acceptance & Go-Live Control | `IMPLEMENTED_AND_TESTED` | 11-check dashboard, kill switch, 9 runbooks, `billingEnabled=false`. |
| CI | Firestore Emulator Suite (`test:emulator`) | `BLOCKED` | Local runtime lacks Java (`JAVA_MISSING`); executes in GitHub Actions with Temurin Java 21. |
