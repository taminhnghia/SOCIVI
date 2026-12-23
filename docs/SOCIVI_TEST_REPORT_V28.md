# SOCIVI V2.8.0-rc.1 — Automated Test Report

- **Date**: 2026-12-23
- **Runtime**: Node.js 22 / Bun `1.4.5`
- **Overall Local Result**: **104/104 PASS across 15 suites** (`0` fail, `0` cancelled, `0` skipped)

## Suite Breakdown (`npm run test:all`)

| Script | Tests | Pass | Fail | Skipped |
|---|---:|---:|---:|---:|
| `test` | 23 | 23 | 0 | 0 |
| `test:v13` | 8 | 8 | 0 | 0 |
| `test:mp02` | 6 | 6 | 0 | 0 |
| `test:socivi` | 6 | 6 | 0 | 0 |
| `test:v21` | 7 | 7 | 0 | 0 |
| `test:v22` | 5 | 5 | 0 | 0 |
| `test:v23` | 5 | 5 | 0 | 0 |
| `test:v24` | 6 | 6 | 0 | 0 |
| `test:v25` | 6 | 6 | 0 | 0 |
| `test:v26` | 6 | 6 | 0 | 0 |
| `test:v27` | 9 | 9 | 0 | 0 |
| `test:v28` | 8 | 8 | 0 | 0 |
| `test:integration` | 7 | 7 | 0 | 0 |
| `test:smoke` | 1 | 1 | 0 | 0 |
| `test:e2e` | 1 | 1 | 0 | 0 |
| **Total** | **104** | **104** | **0** | **0** |

## Additional Verification Gates

| Check | Command | Result |
|---|---|---|
| Frozen lockfile check | `bun install --frozen-lockfile --dry-run` | `PASS` (27ms) |
| High/critical dependency audit | `bun audit --audit-level=high` | `PASS` — 0 vulnerabilities (918 packages checked, 4 below `--audit-level=high`) |
| Static security scan | `npm run security:scan` | `PASS` — 251 files checked, 0 critical findings |
| Production build | `vite build` (`compile_applet`) | `PASS` |
| Rules lint & TypeScript check | `eslint firestore.rules && tsc --noEmit` (`lint_applet`) | `PASS` |
| Firestore Emulator tests | `npm run test:emulator` | `BLOCKED` locally (no Java runtime installed); runs in GitHub Actions with Temurin Java 21 + `firebase-tools@14.3.1` |

## Fixes Applied During Verification
- Updated `tests/socivi-v28.test.ts` to pass `encryptTokenServerSide(...).ciphertext` into `decryptTokenServerSide(...)` and added `captionVi` on two invalid/duplicate bulk-sync test rows flagged by `tsc --noEmit`.
- Re-ran `compile_applet`, `lint_applet`, and `npm run test:v28` (`8/8 PASS`) after those edits.
