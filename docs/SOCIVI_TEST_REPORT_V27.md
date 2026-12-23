# SOCIVI V2.7.0-rc.1 — Automated Verification & Test Report

Executed after final version bump to `2.7.0-rc.1`.

## 1. Automated Test Suites (`npm run test:all`)

| Suite | Command | Tests | Pass | Fail | Skipped |
| --- | --- | ---: | ---: | ---: | ---: |
| V1.2 Core | `npm run test` | 23 | 23 | 0 | 0 |
| V1.3 Growth Hub | `npm run test:v13` | 8 | 8 | 0 | 0 |
| SF-MP02 Store | `npm run test:mp02` | 6 | 6 | 0 | 0 |
| V2.0 SOCIVI | `npm run test:socivi` | 6 | 6 | 0 | 0 |
| V2.1 Experience | `npm run test:v21` | 7 | 7 | 0 | 0 |
| V2.2 Durable/Ops | `npm run test:v22` | 5 | 5 | 0 | 0 |
| V2.3 Unified UX | `npm run test:v23` | 5 | 5 | 0 | 0 |
| V2.4 Command Center | `npm run test:v24` | 6 | 6 | 0 | 0 |
| V2.5 Redesign | `npm run test:v25` | 6 | 6 | 0 | 0 |
| V2.6 Readiness | `npm run test:v26` | 6 | 6 | 0 | 0 |
| **V2.7 Live Ops** | `npm run test:v27` | **9** | **9** | **0** | **0** |
| Integration Queue | `npm run test:integration` | 7 | 7 | 0 | 0 |
| Server Smoke | `npm run test:smoke` | 1 | 1 | 0 | 0 |
| E2E V1.3 | `npm run test:e2e` | 1 | 1 | 0 | 0 |
| **TOTAL** | **`npm run test:all`** | **96** | **96** | **0** | **0** |

## 2. Static, Security & Build Verification

- **`npm run security:scan`**: `246 files checked`, **0 critical findings**.
- **`compile_applet` (`vite build`)**: **Build succeeded**.
- **`lint_applet` (`eslint firestore.rules && tsc --noEmit`)**: **Linting completed successfully** (after fixing `ContentMasterItem.id`, `scheduledAt: null`, and `V27ProviderStatus` narrowing caught during first lint run).
- **`bun install --frozen-lockfile --dry-run`** (prior turn on Bun `1.4.5`): succeeded with `lockfileVersion: 2`.

## 3. Known Blocked / External Checks

- **`npm run test:emulator`**: `BLOCKED` in this container because no Java runtime is installed (`which java` empty). GitHub Actions CI runs it on Ubuntu with Temurin Java 21 and pinned `firebase-tools@14.3.1`.
- **`bun audit --audit-level=high`**: Reports 3 upstream advisories (`@grpc/grpc-js` transitive via `firebase`/`firebase-admin`, and `xlsx@0.18.5` direct). Not silenced in CI. See `SOCIVI_SECURITY_AUDIT_V27.md` for remediation path.
