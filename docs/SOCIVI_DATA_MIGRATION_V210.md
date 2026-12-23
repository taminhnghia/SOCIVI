# SOCIVI Data Migration Guide — V2.10.0-rc.1

**Schema Version:** `4` (fully compatible with V2.9, zero destructive migrations)

## 1. Canonical Collections Preserved
All 18 workspace-scoped V2.9 collections remain at `workspaces/{workspaceId}/{collection}/{id}`. V2.10 adds two deterministic control documents (no schema break):
- `workspaces/{workspaceId}/organizations/live_publish_kill_switch` — durable kill-switch override
- `workspaces/{workspaceId}/auditEvents/scheduler_heartbeat_latest` — latest runtime scheduler heartbeat
- `workspaces/{workspaceId}/mediaMetadata/__quota_ledger__` — transactional storage quota ledger

## 2. Migration & Recovery Workflow
1. Capture redacted workspace backup via `POST /api/socivi/v29/persistence/backup`.
2. Preview plan via `GET /api/socivi/v29/persistence/migration-plan`.
3. Deploy updated `firestore.rules` and `firestore.indexes.json` through authorized deployment tooling.
4. Keep demo workspaces (`default`, `demo`, `roar-coffee-pilot`, `nexo-pilot`) explicitly isolated from live production tenants.
5. For rollbacks, revert Vercel deployment to `2.9.0-rc.1`, restore backup per workspace, or enable `SOCIVI_LIVE_PUBLISH_KILL_SWITCH=true`.
