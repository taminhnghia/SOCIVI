# SOCIVI Data Migration Guide — V2.9.0-rc.1

**Schema Version:** `4` (backward compatible with V2.8 schema `3` and earlier)  
**Policy:** Non-destructive, workspace-scoped, backup-first, dry-run by default.

## 1. Migration Plan (`planMigration`)
When upgrading from `fromVersion < 4` to `4`:
- **From `< 3`**: Normalize default timezone to `Asia/Ho_Chi_Minh` and add optimistic `version` fields.
- **From `< 4`**:
  1. Provision 18 workspace-scoped V2.9 collections under `workspaces/{workspaceId}/{collection}/{id}`.
  2. Assign monotonic `fencingToken = 0` to existing `publishingJobs`.
  3. Wrap legacy V2.8 dot-separated encrypted credentials with the key-versioned envelope format (`v1:<keyId>:<iv>:<tag>:<ciphertext>`) on read/rotation.
  4. Apply secret redaction (including `envelope` fields) to portable backup exports while keeping live `encryptedCredentials` isolated.

## 2. Step-by-Step Safe Execution
1. Run `createBackup(workspaceId, true)` to capture a redacted backup bundle.
2. Preview migration steps with `dryRun: true` (`planMigration`).
3. Execute migration (`executeMigration`) per workspace—never across tenants.
4. Deploy the 5 composite indexes in `firestore.indexes.json`.
5. Validate record counts and restart persistence before enabling `SOCIVI_STRICT_PROD_PERSISTENCE=true`.

## 3. Rollback
- **Store Backup Restore:** `restoreBackup(workspaceId, bundle)` enforces strict `workspaceId` match (cross-tenant restore throws).
- **Master Sync Rollback:** `rollbackV29SyncBatch()` restores state from persisted `syncSnapshots`.
- **Legacy Compatibility:** Existing V2.8 encrypted tokens continue to decrypt seamlessly while migrating to `v1:<keyId>:...` on rotation.
