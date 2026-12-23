# SOCIVI Test Report — V2.10.0-rc.1

**Execution Date:** 2026-12-23  
**Runtime:** Node.js `22.x` · Bun `1.4.5`  
**Automated Regression Result:** **117 / 117 PASS** across **17 suites** (0 fail, 0 cancelled, 0 skipped)

## 1. Gate Summary

| Check | Command | Measured Result |
| --- | --- | --- |
| Frozen Lockfile Install | `bun install --frozen-lockfile --dry-run` | PASS (`27.00ms`) |
| Dependency Advisory Audit | `bun audit --audit-level=high` | PASS — 0 vulnerabilities found (918 packages checked, 4 below high) |
| Static Security Scan | `npm run security:scan` | PASS — 260 files checked, 0 critical findings |
| Production Build | `vite build` (`compile_applet`) | PASS |
| Rules Lint & Typecheck | `eslint firestore.rules && tsc --noEmit` (`lint_applet`) | PASS (0 errors) |
| Firestore Emulator | `npm run test:emulator` | **BLOCKED** locally (`JAVA_MISSING`; runs in CI on Temurin Java 21) |

## 2. Suite-by-Suite Measured Counts (`npm run test:all`)

| Suite | Pass | Fail | Cancelled | Skipped |
| --- | ---: | ---: | ---: | ---: |
| `test` | 23 | 0 | 0 | 0 |
| `test:v13` | 8 | 0 | 0 | 0 |
| `test:mp02` | 6 | 0 | 0 | 0 |
| `test:socivi` | 6 | 0 | 0 | 0 |
| `test:v21` | 7 | 0 | 0 | 0 |
| `test:v22` | 5 | 0 | 0 | 0 |
| `test:v23` | 5 | 0 | 0 | 0 |
| `test:v24` | 6 | 0 | 0 | 0 |
| `test:v25` | 6 | 0 | 0 | 0 |
| `test:v26` | 6 | 0 | 0 | 0 |
| `test:v27` | 9 | 0 | 0 | 0 |
| `test:v28` | 8 | 0 | 0 | 0 |
| `test:v29` | 7 | 0 | 0 | 0 |
| `test:v210` | 6 | 0 | 0 | 0 |
| `test:integration` | 7 | 0 | 0 | 0 |
| `test:smoke` | 1 | 0 | 0 | 0 |
| `test:e2e` | 1 | 0 | 0 | 0 |
| **Total** | **117** | **0** | **0** | **0** |

## 3. V2.10 New Test Coverage (`tests/socivi-v210.test.ts`, 6/6 PASS)
1. **MP116**: Worker auth fail-closed without secret, missing replay headers, wrong token, expired timestamp, and replay nonce rejection.
2. **MP116/MP119/MP130**: Token-free connection center, Facebook Pages priority 1, unapproved item rejection, kill-switch halt & release, per-account conflict detection, scheduler publish via trusted provider response & heartbeat recording.
3. **MP120**: Uncertain outcome halts in `confirmation_pending` without blind retry.
4. **MP121**: Signed upload ticket transactional quota enforcement, overflow rejection, and honest `durableCloudStored: false`.
5. **MP127–MP130**: Honest analytics separation (`providerReported.reach === null`), 6 Simple nav items, 6 onboarding steps, 9 runbooks, ROAR 8 content streams, `officialScheduleLoaded: false`, `autoPublishDemoContent: false`, and 11-check readiness dashboard.
6. **HTTP E2E (port 3097)**: Forged V2.9 confirm rejected (401), unauthenticated V2.10 worker tick rejected (401), unauthenticated kill-switch toggle rejected (403), webhook challenge verify 200/403, and cross-tenant access denied (403).
