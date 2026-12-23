# SOCIVI V2.2.0-rc.1 Test Report

**Release Target:** `2.2.0-rc.1` (MP11–MP20)
**Date:** 2026-12-22
**Environment:** AI Studio Linux Container (Node.js / TypeScript / Express / Vite)
**Billing Safety:** `billingEnabled: false` (no paid services auto-activated)

## Automated Test Suite Results

| Script | Test File | Passed | Failed | Status | Notes |
| --- | --- | ---: | ---: | --- | --- |
| `npm run test:v22` | `tests/socivi-v22.test.ts` | 5 | 0 | `VERIFIED` | MP11–MP20 repositories, optimistic concurrency, SigV4/checksum verification, Scheduler 2.0 modes & quiet hours, manual fallback, Creative Studio storyboard/SRT, 10 AI roles, commerce attribution, NEXO & ROAR pilots |
| `npm run test:v21` | `tests/socivi-v21.test.ts` | 7 | 0 | `VERIFIED` | Workspace allowlist (`preview_allowlisted_demo`), RBAC, rate limiting, webhook replay guard, media magic-byte checks |
| `npm run test:socivi` | `tests/socivi-v2.test.ts` | 6 | 0 | `VERIFIED` | 34 workflow templates, 10 governed AI agents, 15 ecosystem contracts, `2.2.0-rc.1` metadata |
| `npm run test:mp02` | `tests/sf-mp02.test.ts` | 6 | 0 | `VERIFIED` | WorkspacePlatformStore isolation, 30-node catalog & SSRF guard, 34 templates, DurableWorkflowEngine, bulk import/rollback, ROAR pilot & 15 ecosystem adapters |
| `npm run test:v13` | `tests/v13.test.ts` | 8 | 0 | `VERIFIED` | Social Hub status honesty, multi-account partial failure & retry, approval re-check, Unified Inbox dedup, AI Sales KB citations, CRM 360, workflow guards, revenue briefing |
| `npm run test:integration` | `tests/integration/firestoreQueue.integration.test.ts` | 7 | 0 | `VERIFIED` | Firestore queue transactional claim, lease recovery, retry backoff, DLQ |
| `npm test` | `tests/v12.test.ts` | 23 | 0 | `VERIFIED` | Core V1.2 validation, auth/RBAC context, publishing safeguards |
| `npm run test:smoke` | `tests/smoke/serverSmoke.test.ts` | 1 | 0 | `VERIFIED` | Express boot & `/api/health` (`2.2.0-rc.1`) |
| `npm run test:e2e` | `tests/e2e/v13.e2e.test.ts` | 1 | 0 | `VERIFIED` | Live HTTP E2E on port `3098` (provider catalog, `configuration_required` honesty, demo publish `simulated`, inbox webhook dedup, KB approve + AI citation, daily briefing, graceful `SIGTERM` exit) |
| `npm run test:emulator` | Firestore Security Rules Emulator | — | — | `BLOCKED` | Java 11+ runtime is not installed in this container |

**Total Automated Pass Count:** **64 / 64 PASS** (9 suites executed; 1 suite `BLOCKED` pending Java 11+).

## Build & Static Verification

- `compile_applet` (production Vite/TypeScript build): Verified in final check.
- `lint_applet` (`eslint firestore.rules && tsc --noEmit`): Verified in final check.

## External Integrations & Honest Classification

- **Cloud / Paid Services** (S3/R2/GCS media buckets, external cron/workers, live AI billing, live payment gateways): `CONFIGURATION_REQUIRED` (`billingEnabled: false`).
- **Official Social API Connections** (Meta, TikTok, YouTube, LinkedIn, Zalo OA, Threads, X, Pinterest, Telegram, WordPress): `CONFIGURATION_REQUIRED` until workspace OAuth tokens are provided; manual publish packages are available as fallback.
- **Firestore Security Rules Emulator Tests**: `BLOCKED` (requires Java 11+ in CI or local machine).
