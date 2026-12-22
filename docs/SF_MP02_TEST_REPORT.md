# SocialFlow SF-MP02 — Test Report, Known Limitations & Release Checklist (`1.4.0-rc.1`)

## Automated Test Results
| Suite | Command | Status | Count |
| --- | --- | --- | --- |
| SF-MP02 Platform Suite | `npm run test:mp02` | **PASS** | 6 / 6 |
| Core Regression Suite (V1.2–V1.2.2) | `npm test` | **PASS** | 23 / 23 |
| V1.3 Social Commerce & AI Growth Suite | `npm run test:v13` | **PASS** | 8 / 8 |
| Firestore Queue Integration Suite | `npm run test:integration` | **PASS** | 7 / 7 |
| Server Startup & Graceful Shutdown Smoke | `npm run test:smoke` | **PASS** | 1 / 1 |
| Live HTTP E2E Smoke Flow | `npm run test:e2e` | **PASS** | 1 / 1 |
| TypeScript Check | `npm run typecheck` | **PASS** | exit 0 |
| Firestore Emulator Suite | `tests/emulator/firestoreQueue.emulator.test.ts` | **BLOCKED** | Not run (Java 11+ unavailable in container) |

**Total Automated Passing Tests: 46 / 46 PASS** (`0 FAIL`, Emulator `BLOCKED`).

## Covered Verification Scenarios in `tests/sf-mp02.test.ts`
1. `WorkspacePlatformStore` atomic persist, reload, and strict workspace isolation.
2. 30-node catalog completeness, safe expression evaluation (prototype-pollution guard, zero `eval`), and SSRF URL blocking.
3. All 20 workflow templates instantiate and pass `validateWorkflowDefinition()`.
4. `DurableWorkflowEngine` idempotency deduplication, human approval pause/resume, rejection cancellation, and constant-time HMAC-SHA256 verification.
5. Bulk Import for CSV and ZIP (`fflate`), content code detection (`CJ001`/`RWM001`), media filename matching, duplicate skipping, partial import validation, and batch rollback.
6. ROAR Coffee Pilot isolated DEMO workspace seeding (8 series, 6 items), 8 ecosystem adapters, SHA-256 hashed API key issuance, and 11 social provider adapters (`6 core + 5 extended`).

## Known Limitations & Honest Status
- **Serverless Persistence**: On read-only serverless runtimes (e.g., Vercel), `WorkspacePlatformStore` falls back to `memory-ephemeral` and reports it honestly via `/api/platform/diagnostics`. Full multi-instance persistence requires wiring a Firestore/database adapter.
- **External Providers & Ecosystem Systems**: No live OAuth tokens or external system credentials were configured or called during verification. All 11 social providers and 8 ecosystem adapters safely operate in `DEMO` / `SANDBOX` contract modes and return `configuration_required` in `LIVE` mode without credentials.
- **Media Binary Storage**: `MediaLibraryView` persists media metadata, tags, folders, aspect ratio, and watermark presets; binary upload to signed object storage (R2/S3/GCS) is deferred.
- **n8n Compatibility**: Explicitly `false` (`n8nCompatible: false`); workflows run on SocialFlow's native durable engine.

## Production Release Checklist
- [ ] Run Firebase Emulator tests in a CI environment with Java 11+.
- [ ] Provision & verify live Firestore IAM permissions on the owner's production Firebase project.
- [ ] Configure `CRON_SECRET` / `REQUIRE_CRON_SECRET=true` and `INBOUND_WEBHOOK_SECRET` on Vercel.
- [ ] Connect official OAuth credentials for required social providers before switching any workspace to `LIVE`.
- [ ] Configure signed object storage for production media uploads.
