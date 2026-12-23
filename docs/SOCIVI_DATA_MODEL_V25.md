# SOCIVI V2.5.0-rc.1 — Data Model & Persistence Matrix (MP46 / MP54)

## 1. Operational Snapshot Schema (`schemaVersion: 5`)
File: `server/persistence/v24OperationalStore.ts`
- Uses atomic temp-file + rename writes on Node.js runtimes (`backend: "file_atomic"`, `durable: true`).
- Falls back honestly to `demo_memory` (`durable: false`) on Vercel serverless ephemeral runtimes.
- Non-destructively upgrades `schemaVersion: 4` snapshots on load by initializing missing arrays (`manualAnalyticsReports: []`).

### V2.5 New Entity: `PersistedManualAnalyticsReport`
```ts
{
  id: string;
  workspaceId: string;
  brandId: string;
  channel: string;
  periodLabel: string;
  reach: number | null;
  engagement: number | null;
  clicks: number | null;
  leads: number | null;
  source: "MANUAL_REPORTED";
  recordedAt: string;
  recordedBy: string;
  notes: string;
}
```

## 2. Authoritative Persistence Matrix (`GET /api/socivi/v25/persistence-matrix`)
| Entity | Authoritative Backend (Current) | Cloud Migration Target | Durable on Node.js | Durable on Vercel (Without Firestore) |
| --- | --- | --- | --- | --- |
| `contentItems` | `defaultPlatformStore` (or `firestore` when active) | `firestore:contentItems` | Yes | No (`CONFIGURATION_REQUIRED`) |
| `brands` | `defaultPlatformStore` (or `firestore` when active) | `firestore:brands` | Yes | No (`CONFIGURATION_REQUIRED`) |
| `mediaAssets` | `local_meta_index` | `signed_object_storage + firestore:mediaAssets` | Yes (metadata only) | No (`CONFIGURATION_REQUIRED`) |
| `manualConfirmations` | `V24OperationalStore` (`file_atomic`) | `firestore:publishingConfirmations` | Yes | No (`demo_memory`) |
| `approvalRequests` | `V24OperationalStore` (`file_atomic`) | `firestore:approvalRequests` | Yes | No (`demo_memory`) |
| `campaignPlans` | `V24OperationalStore` (`file_atomic`) | `firestore:campaigns` | Yes | No (`demo_memory`) |
| `brandKnowledge` | `V24OperationalStore` (`file_atomic`) | `firestore:brandKnowledge` | Yes | No (`demo_memory`) |
| `workerHeartbeats` | `V24OperationalStore` (`file_atomic`) | `firestore:workerHeartbeats` | Yes | No (`demo_memory`) |
| `manualAnalyticsReports` | `V24OperationalStore` (`file_atomic`) | `firestore:manualAnalyticsReports` | Yes | No (`demo_memory`) |

## 3. Canonical 12-State Content Lifecycle
`IDEA`, `DRAFT`, `IN_REVIEW`, `APPROVED`, `SCHEDULED`, `PUBLISHING`, `PUBLISHED`, `NEEDS_REVISION`, `FAILED`, `PARTIALLY_PUBLISHED`, `CANCELLED`, `ARCHIVED`.

## 4. Browser Local Backup Format (`socivi-local-backup-v1`)
Produced by `createSanitizedBackupPayload()` in `src/utils/localBackup.ts`:
- `storageMode: "browser_local_manual_only"`
- `secretsStripped: true`
- Recursively removes keys matching `/(secret|token|apikey|api_key|password|credential|private_key|authorization)/i` on both export and import.
