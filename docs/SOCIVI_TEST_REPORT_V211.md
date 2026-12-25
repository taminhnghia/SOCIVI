# SOCIVI Test Report — V2.11.0-rc.1

**Date**: 2026-12-25
**Runtime**: Node 22.x / Bun 1.4.5
**Verification Scope**: Local automated suites, build, lint, typecheck, lockfile, dependency audit, and static security scan.

## 1. Summary Table (Measured Results)

| Check | Command | Result | Details |
|---|---|---|---|
| Frozen lockfile | `bun install --frozen-lockfile --dry-run` | PASS | Completed in `40.00ms` |
| Dependency audit | `bun audit --audit-level=high` | PASS | `0` high/critical vulnerabilities (918 packages checked, 4 below `--audit-level=high`) |
| Static security scan | `npm run security:scan` | PASS | 263 files checked, `0` critical findings |
| Production build | `vite build` (`compile_applet`) | PASS | Compiled cleanly |
| Rules lint & TypeScript | `eslint firestore.rules && tsc --noEmit` (`lint_applet`) | PASS | `0` errors |
| All automated suites | `npm run test:all` (18 suites) | PASS | **125 / 125** passed, 0 failed, 0 cancelled, 0 skipped |
| Local Firestore Emulator | `npm run test:emulator` | BLOCKED (local) | `JAVA_MISSING` locally; runs in GitHub Actions on Temurin Java 21 + `firebase-tools@14.3.1` |

## 2. Suite-by-Suite Breakdown (`npm run test:all`)

| Suite | Passed | Failed | Cancelled | Skipped |
|---|---:|---:|---:|---:|
| `test` (`tests/v12.test.ts`) | 23 | 0 | 0 | 0 |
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
| `test:v211` | 8 | 0 | 0 | 0 |
| `test:integration` | 7 | 0 | 0 | 0 |
| `test:smoke` | 1 | 0 | 0 | 0 |
| `test:e2e` | 1 | 0 | 0 | 0 |
| **Total** | **125** | **0** | **0** | **0** |

## 3. V2.11 Acceptance Coverage (`tests/socivi-v211.test.ts`)

1. **MP131**: Canonical domain map, configurable Meta Graph API version, and demo/seed content live publish guard.
2. **MP132**: Meta OAuth code exchange, `/me/permissions`, `/me/accounts`, direct Page verification, spoofed Page ID rejection, and token-free response (via injected `fetchFn`).
3. **MP133**: Canonical provider publisher rejects demo & unapproved jobs, sends decrypted `access_token` in POST body, retrieves permalink, posts optional first comment, treats network reset & missing post ID as `uncertain`, and updates split `providerPublishingHealth`.
4. **MP134**: Server-side cloud media object verification rejects missing object, size mismatch, magic-byte spoofing, SHA-256 mismatch, and cross-workspace `objectKey`; accepts valid PNG and cleans up expired tickets.
5. **MP135**: Durable multi-instance worker nonce replay guard rejects duplicate nonces across worker principals.
6. **MP138**: Raw-body HMAC-SHA256 webhook signature rejects whitespace tampering & wrong secret, deduplicates events, and returns honest `null` provider insights when disconnected or real metrics via injected `fetchFn`.
7. **MP140**: Go-Live Center returns 11 checks constrained to the 6 V2.11 status categories.
8. **HTTP E2E (port 3098)**: Verifies zero secret leakage in `/meta/config`, `403` cross-tenant denial, `403 PROVIDER_VERIFICATION_REQUIRED` on direct worker confirm calls (V2.9 & V2.10), `401` on forged raw-body webhook, `200` on valid HMAC webhook, and idempotent duplicate webhook handling.

## 4. Not Claimed as Verified

Automated tests validate code logic with isolated stores and injected `fetchFn` mocks. They do **not** establish live Meta Graph API connectivity, live cloud bucket uploads, live Gemini responses, or live external scheduler execution until real secrets and OAuth tokens are configured by the project owner.
