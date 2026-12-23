# SOCIVI Test Report — V2.9.0-rc.1

**Execution Date:** 2026-12-23  
**Runtime:** Node.js `22.x` · Bun `1.4.5`  
**Overall Automated Result:** **111 / 111 PASS** (16 suites, 0 fail, 0 cancelled, 0 skipped)

## 1. Gate Summary

| Check | Command | Result |
| --- | --- | --- |
| Frozen Lockfile Install | `bun install --frozen-lockfile --dry-run` | **PASS** (28ms) |
| High/Critical Advisory Audit | `bun audit --audit-level=high` | **PASS** (0 vulnerabilities; 918 packages checked, 4 below high) |
| Static Security Scan | `npm run security:scan` | **PASS** (256 files checked, 0 critical findings) |
| Production Build | `vite build` (`compile_applet`) | **PASS** |
| Rules Lint & Typecheck | `eslint firestore.rules && tsc --noEmit` (`lint_applet`) | **PASS** (0 errors) |
| Firestore Emulator Tests | `npm run test:emulator` | **BLOCKED** locally (Java runtime unavailable; runs in GitHub Actions with Temurin Java 21 + `firebase-tools@14.3.1`) |

## 2. Suite-by-Suite Measured Results (`npm run test:all`)

| Suite | Passed | Failed | Cancelled | Skipped |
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
| `test:integration` | 7 | 0 | 0 | 0 |
| `test:smoke` | 1 | 0 | 0 | 0 |
| `test:e2e` | 1 | 0 | 0 | 0 |
| **Total** | **111** | **0** | **0** | **0** |

## 3. V2.9 Test Coverage (`tests/socivi-v29.test.ts`, 7/7 PASS)
1. **MP101**: Restart persistence across fresh store instance, cross-workspace read isolation, strict `DURABLE_PERSISTENCE_REQUIRED` throw, secret/envelope redaction in backups.
2. **MP102**: Concurrent worker leases, monotonic fencing tokens, stale-worker rejection, duplicate prevention, uncertain-outcome `confirmation_pending` halt.
3. **MP102**: Consistent `reschedule` and `cancel` updating both content and durable publishing jobs.
4. **MP103**: OAuth PKCE S256, replay/expiry rejection, versioned AES-256-GCM encryption, and key rotation.
5. **MP104–MP108**: Media validation, honest AI status, persistent Brand DNA, and durable master sync rollback.
6. **MP109–MP115**: Workflow restart recovery, inbox HMAC-SHA256 verification + dedupe, RBAC matrix, ROAR/NEXO pilots, and redacted structured logs.
7. **HTTP E2E (port 3096)**: `/api/socivi/v29` workspace isolation, `x-correlation-id`, and honest health reporting.

## 4. Defect Found & Resolved During Verification
- Initial `test:v29` run failed 1 assertion (`backup.redactedSecretCount >= 1`) because `accessEnvelope` was not matched by `SECRET_FIELD_PATTERN`. Added `envelope` to the pattern and re-verified 7/7 PASS.
- Initial `tsc --noEmit` flagged `record.id` narrowing in `v29DurableStore.ts` and unvalidated `body.nodes` type in `sociviV29Routes.ts`. Both fixed and verified with 0 errors.
