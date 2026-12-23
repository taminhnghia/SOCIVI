# SOCIVI Data Model V2.3 (`2.3.0-rc.1`)

## Authoritative Collections (15)

`organizations`, `workspaces`, `workspaceMembers`, `brands`, `contentItems`, `campaigns`, `mediaAssets`, `workflows`, `workflowRuns`, `scheduledJobs`, `socialAccounts`, `approvalRequests`, `integrationEvents`, `auditLogs`, `usageRecords`.

## Canonical Content Hierarchy

```
Organization
  └── Workspace (strict tenant boundary)
        ├── Brand (Brand DNA: palette, hashtags, forbiddenWords, tone)
        ├── Campaign
        │     └── ContentMaster (contentCode, title, captionVi, captionEn, version)
        │           ├── ContentVersion[] (append-only versionHistory)
        │           ├── ChannelVariant / targetChannels[]
        │           ├── MediaAsset[] (matchedMediaIds, filename, aspectRatio, checksum)
        │           ├── ApprovalRequest (approvalStatus)
        │           ├── PublishingJob (per-channel status + manual_reported vs externalPostId)
        │           └── PerformanceRecord (nullable metrics; never fabricated)
```

## Canonical Lifecycle States (MP23)

- Primary flow: `IDEA → DRAFT → IN_REVIEW → APPROVED → SCHEDULED → PUBLISHING → PUBLISHED`
- Exception / terminal states: `NEEDS_REVISION`, `FAILED`, `PARTIALLY_PUBLISHED`, `CANCELLED`, `ARCHIVED`
- Backward-compatible mapping keeps `approvalStatus` and `publishStatus` synchronized for all V1.3/V2.0/V2.1/V2.2 consumers.

## Persistence Backends & Sync Bridge

1. **Firestore (`firestore`):** Durable production backend when Firebase Admin credentials are configured.
2. **Local JSON (`local_json`):** Atomic temp-file + rename backend for local Node development.
3. **Demo Memory (`demo_memory`):** Explicit non-durable backend for safe previews.

Use `POST /api/socivi/v23/repositories/sync-from-store` for non-destructive synchronization from legacy `defaultPlatformStore` workspace buckets into the typed repository layer.
