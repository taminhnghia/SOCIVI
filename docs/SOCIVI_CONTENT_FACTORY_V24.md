# SOCIVI V2.4 Smart Content Factory (MP33)

## Bounded Batch Import Policies
Endpoint: `POST /api/socivi/v24/content-factory/import` (maximum **50 rows per request**).

| Policy | Existing `contentCode` Behavior | Missing `contentCode` Behavior |
|--------|--------------------------------|-------------------------------|
| `merge` | Fills only empty fields and unions arrays (channels, media, tags). | Creates new ContentMasterItem. |
| `update` | Replaces provided fields, increments `version`, appends history. | Creates new ContentMasterItem. |
| `skip` | Preserves existing record unchanged and reports `skipped`. | Creates new ContentMasterItem. |
| `create_new` | Creates a new record with unique suffixed code. | Creates new ContentMasterItem. |

## Batch Rollback
- Every batch is logged inside `defaultV24OperationalStore.factoryBatches` with `createdContentIds`.
- Calling `POST /api/socivi/v24/content-factory/rollback` marks the batch `rolledBack: true`, removes newly created items in that batch, and logs an audit entry.
