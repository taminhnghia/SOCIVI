# SOCIVI V2.4.0-rc.1 Test Report

**Execution Date:** 2026-12-22
**Total Runnable Suites:** 11/11 PASS (**75/75 assertions passed, 0 failed**)

| Suite Script | Tests | Pass | Fail | Status |
|--------------|-------|------|------|--------|
| `npm run test:v24` | 6 | 6 | 0 | `VERIFIED` |
| `npm run test:v23` | 5 | 5 | 0 | `VERIFIED` |
| `npm run test:v22` | 5 | 5 | 0 | `VERIFIED` |
| `npm run test:v21` | 7 | 7 | 0 | `VERIFIED` |
| `npm run test:socivi` | 6 | 6 | 0 | `VERIFIED` |
| `npm run test:mp02` | 6 | 6 | 0 | `VERIFIED` |
| `npm run test:v13` | 8 | 8 | 0 | `VERIFIED` |
| `npm run test:integration` | 7 | 7 | 0 | `VERIFIED` |
| `npm test` (`v12.test.ts`) | 23 | 23 | 0 | `VERIFIED` |
| `npm run test:smoke` | 1 | 1 | 0 | `VERIFIED` |
| `npm run test:e2e` | 1 | 1 | 0 | `VERIFIED` |
| `npm run test:emulator` | — | — | — | `BLOCKED` (Java 11+ not installed in container) |

## Key Verified V2.4 Behaviors
- `V24OperationalStore` persists heartbeats, Brand KB, factory batches, and rollback flags across fresh instance reload.
- Manual publishing confirmation persists across reload, blocks duplicate channel confirmations, and keeps states destination-scoped.
- Approval Center blocks maker-checker self-approval and triggers reapproval on content version drift.
- Campaign Planner Pro creates and duplicates plans cleanly.
- All 15 TIM ecosystem pilot templates remain `DEMO_ONLY` and `CONFIGURATION_REQUIRED`.
- `SOCIVI_BRAND.version === "2.4.0-rc.1"` and `billingEnabled === false` across all plans.
