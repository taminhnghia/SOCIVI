# SOCIVI Test Report V2.3 (`2.3.0-rc.1`)

**Release Target:** `2.3.0-rc.1` (`socivi` package, MP21–MP30)
**Date:** 2026-12-22
**Billing Safety:** `billingEnabled: false`

## Automated Test Suite Results

| Script | Test File | Passed | Failed | Status | Notes |
| --- | --- | ---: | ---: | --- | --- |
| `npm run test:v23` | `tests/socivi-v23.test.ts` | 5 | 0 | `VERIFIED` | MP21 nav/aliases, MP23 lifecycle & LIVE approval gate, MP25 deterministic quality scoring, MP24 fuzzy match & ROAR 150-content/450-image dry-run, MP30 midnight quiet hours & repo isolation |
| `npm run test:v22` | `tests/socivi-v22.test.ts` | 5 | 0 | `VERIFIED` | MP11–MP20 repositories, SigV4/checksum, Scheduler 2.0, Creative Studio, AI roles, commerce, pilots |
| `npm run test:v21` | `tests/socivi-v21.test.ts` | 7 | 0 | `VERIFIED` | Allowlisted demo workspaces, RBAC, rate limiting, webhook replay guard, magic bytes |
| `npm run test:socivi` | `tests/socivi-v2.test.ts` | 6 | 0 | `VERIFIED` | 34 templates, 10 AI agents, 15 ecosystem contracts, `2.3.0-rc.1` brand |
| `npm run test:mp02` | `tests/sf-mp02.test.ts` | 6 | 0 | `VERIFIED` | WorkspacePlatformStore isolation, node catalog, bulk import/rollback |
| `npm run test:v13` | `tests/v13.test.ts` | 8 | 0 | `VERIFIED` | Social Hub honesty, partial failures, Inbox dedup, KB citations, CRM, workflow guards |
| `npm run test:integration` | `tests/integration/firestoreQueue.integration.test.ts` | 7 | 0 | `VERIFIED` | Queue claims, lease recovery, retry backoff, DLQ |
| `npm test` | `tests/v12.test.ts` | 23 | 0 | `VERIFIED` | Core V1.2 validation, auth/RBAC context, publishing safeguards |
| `npm run test:smoke` | `tests/smoke/serverSmoke.test.ts` | 1 | 0 | `VERIFIED` | Boot & `/api/health` + `/api/system/health` (`2.3.0-rc.1`) |
| `npm run test:e2e` | `tests/e2e/v13.e2e.test.ts` | 1 | 0 | `VERIFIED` | Live HTTP E2E on port `3098` (`2.3.0-rc.1`, graceful `SIGTERM` exit) |
| `npm run test:emulator` | Firestore Rules Emulator | — | — | `BLOCKED` | Java 11+ runtime is not installed in this container |

**Total Automated Pass Count:** **69 / 69 PASS** across 10 executable suites (`1` suite `BLOCKED` pending Java 11+).

## Not Verified in This Environment
- Playwright headless browser automation (not installed in container).
- Firestore Security Rules emulator (Java 11+ unavailable).
- Live external OAuth publishing, cloud object storage uploads, and cloud video rendering (`CONFIGURATION_REQUIRED`).
