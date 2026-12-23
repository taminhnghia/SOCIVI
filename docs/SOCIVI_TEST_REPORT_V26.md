# SOCIVI V2.6.0-rc.1 — Automated Test & Security Report

**Date:** `2026-12-23`
**Version Tested:** `2.6.0-rc.1`
**Environment:** Linux container, Node `v22.24.0`, Bun `1.4.5`, npm `10.9.9`

## 1. Security & Hygiene Scan
- Command: `npm run security:scan` (`node scripts/security-scan.mjs`)
- Result: Checked **243 files**, **0 critical findings**.

## 2. Runnable Automated Test Suites — 87/87 PASS
| Script | Tests | Passed | Failed | Status |
| --- | ---: | ---: | ---: | --- |
| `test:v26` | 6 | 6 | 0 | `VERIFIED` |
| `test:v25` | 6 | 6 | 0 | `VERIFIED` |
| `test:v24` | 6 | 6 | 0 | `VERIFIED` |
| `test:v23` | 5 | 5 | 0 | `VERIFIED` |
| `test:v22` | 5 | 5 | 0 | `VERIFIED` |
| `test:v21` | 7 | 7 | 0 | `VERIFIED` |
| `test:socivi` | 6 | 6 | 0 | `VERIFIED` |
| `test:mp02` | 6 | 6 | 0 | `VERIFIED` |
| `test:v13` | 8 | 8 | 0 | `VERIFIED` |
| `test:integration` | 7 | 7 | 0 | `VERIFIED` |
| `test` (V1.2 core) | 23 | 23 | 0 | `VERIFIED` |
| `test:smoke` | 1 | 1 | 0 | `VERIFIED` |
| `test:e2e` | 1 | 1 | 0 | `VERIFIED` |
| **Total Runnable** | **87** | **87** | **0** | **`VERIFIED`** |

## 3. Blocked Suite in Current Container
| Script | Reason | Remediation |
| --- | --- | --- |
| `test:emulator` | Java runtime not installed in container | Configured in `.github/workflows/ci.yml` (`actions/setup-java@v4`, Java 21 Temurin) |

## 4. V2.6 Acceptance Assertions Covered (`tests/socivi-v26.test.ts`)
1. CI modernization (no obsolete `SocialFlow V1.2` title), Java 21 emulator job, `security:scan`, `deploy-gate`, and version `2.6.0-rc.1`.
2. Persistence audit blocks `LIVE` execution on ephemeral Vercel runtime; cross-workspace brand guards isolate `roar-coffee-pilot` and `nexo-pilot`.
3. Social diagnostics verify all 7 core platforms with zero simulated connections; scheduler diagnostics flag serverless timers and multi-timezone support; media diagnostics report honest `local_meta_only` state.
4. Import templates include ROAR `NP` series; Universal Content Composer blocks forbidden words & X 280-char overflows; AI Operations Assistant enforces approval gates.
5. ROAR pilot covers `CJ`, `RWM`, `RCF`, `J`, `NP`; NEXO pilot covers all 10 core ecosystem brands; Operations Control Center returns all 10 live diagnostic sections with `billingEnabled: false`.
6. Live HTTP test against `/api/socivi/v26/*` confirms `403` on cross-workspace brand switch and unlisted workspace IDs, plus clean `SIGTERM` exit `0`.
