# SOCIVI V2.0 — Test Report, Known Limitations & Release Checklist (`2.0.0-rc.1`)

## Automated Test Results
| Suite | Command | Status | Count |
| --- | --- | --- | --- |
| SOCIVI V2.0 QA Suite | `npm run test:socivi` | **PASS** | 6 / 6 |
| SF-MP02 Platform Suite | `npm run test:mp02` | **PASS** | 6 / 6 |
| Core Regression Suite | `npm test` | **PASS** | 23 / 23 |
| V1.3 Social Commerce Suite | `npm run test:v13` | **PASS** | 8 / 8 |
| Firestore Queue Integration Suite | `npm run test:integration` | **PASS** | 7 / 7 |
| Server Startup & Shutdown Smoke | `npm run test:smoke` | **PASS** | 1 / 1 |
| Live HTTP E2E Smoke Flow | `npm run test:e2e` | **PASS** | 1 / 1 |
| TypeScript & Security Rules Lint | `npm run lint` | **PASS** | exit 0 |
| Firestore Emulator Suite | `tests/emulator/firestoreQueue.emulator.test.ts` | **BLOCKED** | Java 11+ unavailable in container |

**Total Automated Tests: 52 / 52 PASS** (`0 FAIL`, Emulator `BLOCKED`).

## Known Limitations (Honest Internal Pilot Status)
- **Serverless Persistence**: Read-only serverless runtimes fall back to `memory-ephemeral` for JSON platform stores until backed by a live Firestore/database repository.
- **External Providers & Ecosystem**: No real social account tokens or external business endpoints were configured or invoked; live publishing remains gated behind official credentials.
- **Binary Media & Heavy Video**: Media Library stores asset metadata/ratios/watermarks; signed R2/S3/GCS uploads and external FFmpeg 30s video rendering workers are deferred.
- **Commercial Billing**: Plan/quota blueprints exist in `SOCIVI_COMMERCIAL_PLANS` with `billingEnabled: false`.
- **n8n Compatibility**: Explicitly `false` (`n8nCompatible: false`).

## Production Readiness Checklist
- [ ] Run Firestore Emulator tests in CI with Java 11+.
- [ ] Verify live Firestore IAM permissions & multi-instance persistence on Vercel.
- [ ] Configure `CRON_SECRET`, `REQUIRE_CRON_SECRET=true`, `INBOUND_WEBHOOK_SECRET`, and official social OAuth credentials.
- [ ] Wire signed object storage (R2/S3/GCS) and optional external FFmpeg worker.
- [ ] Obtain owner approval before migrating repository/domain names or enabling paid billing.
