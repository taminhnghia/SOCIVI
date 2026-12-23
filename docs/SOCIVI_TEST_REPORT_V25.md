# SOCIVI V2.5.0-rc.1 — Automated Test Report

**Execution Environment:** Linux Node.js container (`tsx --test`)
**Version Tested:** `2.5.0-rc.1`
**Date:** `2026-12-23`

## 1. Runnable Automated Suites — 81/81 PASS
| Suite Script | Target File(s) | Tests | Passed | Failed | Status |
| --- | --- | ---: | ---: | ---: | --- |
| `test:v25` | `tests/socivi-v25.test.ts` | 6 | 6 | 0 | `VERIFIED` |
| `test:v24` | `tests/socivi-v24.test.ts` | 6 | 6 | 0 | `VERIFIED` |
| `test:v23` | `tests/socivi-v23.test.ts` | 5 | 5 | 0 | `VERIFIED` |
| `test:v22` | `tests/socivi-v22.test.ts` | 5 | 5 | 0 | `VERIFIED` |
| `test:v21` | V2.1 core suite | 7 | 7 | 0 | `VERIFIED` |
| `test:socivi` | `tests/socivi-v2.test.ts` | 6 | 6 | 0 | `VERIFIED` |
| `test:mp02` | MP02 suite | 6 | 6 | 0 | `VERIFIED` |
| `test:v13` | V1.3 suite | 8 | 8 | 0 | `VERIFIED` |
| `test:integration` | Integration suite | 7 | 7 | 0 | `VERIFIED` |
| `test` | Core unit suite | 23 | 23 | 0 | `VERIFIED` |
| `test:smoke` | `tests/smoke/serverSmoke.test.ts` | 1 | 1 | 0 | `VERIFIED` |
| `test:e2e` | `tests/e2e/v13.e2e.test.ts` | 1 | 1 | 0 | `VERIFIED` |
| **Total (Runnable)** | **12 Suites** | **81** | **81** | **0** | **`VERIFIED`** |

## 2. Blocked Suite
| Suite Script | Reason | Status |
| --- | --- | --- |
| `test:emulator` | Java 11+ runtime unavailable in container | `BLOCKED` |

## 3. Highlights Verified in `test:v25`
1. `SOCIVI_BRAND.version === "2.5.0-rc.1"`, `apiAliases.sociviV25 === "/api/socivi/v25"`, brand colors `#101C35` / `#2DD4BF` / `#6366F1`, and `billingEnabled === false`.
2. Canonical 8 primary + 6 admin workspaces, 7 Universal Create shortcuts, and all 15+ legacy route aliases.
3. Safe browser preference and backup export/import utilities reject secret keys and strip nested secrets on both export and import.
4. `V24OperationalStore` upgrades legacy `schemaVersion: 4` snapshots non-destructively to `schemaVersion: 5` and persists `manualAnalyticsReports` (`source: "MANUAL_REPORTED"`) across process restart.
5. `src/index.css` includes `@custom-variant dark`, `prefers-reduced-motion`, official CSS tokens, and zero gradients.
6. Live HTTP server test on `/api/socivi/v25/dashboard`, `403` workspace rejection, `/persistence-matrix`, `/content/lifecycle-summary`, `/planning/gaps`, `/analytics/manual-report` (POST + GET), and `/team/roles` with clean SIGTERM exit `0`.

## 4. Build & Static Checks
Verified via `compile_applet` (`npm run build`) and `lint_applet` (`eslint firestore.rules && tsc --noEmit`) at release completion.
