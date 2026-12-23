# SOCIVI V2.5.0-rc.1 — Migration Plan (V2.4 → V2.5)

## 1. Non-Destructive Schema Upgrade
- `V24OperationalStore` upgrades automatically from `schemaVersion: 4` to `schemaVersion: 5` on load (`server/persistence/v24OperationalStore.ts`).
- Existing arrays (`manualConfirmations`, `approvalRequests`, `campaignPlans`, `brandKnowledge`, `factoryBatches`, `migrationHistory`) and `workerHeartbeats` are preserved verbatim.
- New field `manualAnalyticsReports` initializes safely to `[]` if absent.
- Verified automatically by `tests/socivi-v25.test.ts` (seeds a v4 JSON snapshot, writes a manual report, confirms disk `schemaVersion === 5`, reloads fresh instance).

## 2. Route & Navigation Migration
- No existing routes or API prefixes were removed.
- New V2.5 endpoint namespace `/api/socivi/v25` sits alongside `/api/socivi/v24`, `/api/socivi/v23`, `/api/socivi`, `/api/platform`, and `/api/v13`.
- All 16 legacy UI route aliases (`content-hub`, `calendar-publisher`, `social-inbox`, `social-crm`, `content-studio`, `library`, `publish-calendar`, `flow-studio`, `inbox-crm`, `analytics-revenue`, `integrations`, `planning`, `publishing`, `engagement`, `brand-management`, `team-permissions`) continue resolving via `resolveSociviRouteAlias()`.

## 3. Cloud Durability Migration Path (Deferred Until Provisioned)
1. Provision production Firestore service account credentials in deployment environment (never commit keys).
2. Enable signed object storage (S3/R2/GCS) for binary media uploads.
3. Run dry-run migration via `POST /api/socivi/v24/migrations/dry-run` before switching any entity target from `file_atomic` to `firestore`.
4. Verify multi-tenant isolation rules via `test:emulator` on a CI runner with Java 11+.
5. Unlock `LIVE` execution mode only after persistence matrix reports `durableCloudReady: true`.
