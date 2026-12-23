# SOCIVI V2.4 Data Migration Guide (MP31)

## Schema Progression
- **v2 → v3:** Canonical Content Lifecycle & Brand DNA alignment.
- **v3 → v4:** Operational store persistence for manual confirmations, worker heartbeats, approval requests, campaign plans, Brand KB, and Content Factory batch records.

## Non-Destructive Dry-Run Report
Invoke `POST /api/socivi/v24/migrations/dry-run` with `{ "fromVersion": 2, "toVersion": 4 }`:
- Inspects existing content documents without mutating production records.
- Produces a backup snapshot count and logs the dry-run event inside `defaultV24OperationalStore.migrationHistory`.
- Accessible directly from **Settings → Data Health** UI.
