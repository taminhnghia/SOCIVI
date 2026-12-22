# SocialFlow V1.2.1 — Queue Architecture

## 1. Overview

Starting in **SocialFlow `1.2.1-rc.1`**, the automation queue is isolated per workspace and backed by a pluggable `QueueRepository` contract (`server/persistence/queueRepository.ts`).

Legacy single-bucket snapshots (`schemaVersion: 2`, e.g. `data/socialflow-runtime.json`) are migrated automatically into `schemaVersion: 3` (`workspaces: Record<string, WorkspaceQueueBucket>`) on boot without deleting existing jobs, logs, or events.

## 2. Repository Implementations

| Implementation | Backend ID | Durable | Intended Environment | Notes |
|---|---|---|---|---|
| `MemoryQueueRepository` | `memory-ephemeral` | `false` | Automated tests (`NODE_ENV=test`) & explicit demo only | Never claims durability across restarts or cold starts. |
| `FileQueueRepository` | `file-atomic` | `true` (when disk writable) | Single-node long-running Node.js server with persistent disk | Atomic temp-file write + `fs.renameSync`. Reports `configuration_required` if disk write fails. |
| `FirestoreQueueRepository` | `firestore` / `configuration_required` | `true` only when `FirestoreTransactionClient` is injected | Production / Vercel serverless | Uses workspace-scoped paths `workspaces/{workspaceId}/automationJobs/{jobId}` and transactional `claimJobAtomic`. Refuses to silently fall back to RAM when unconfigured. |

## 3. Resolution Policy (`resolveDefaultQueueRepository`)

1. If an explicit `firestoreClient` is provided → `FirestoreQueueRepository(client)`.
2. If `NODE_ENV === "test"` → `MemoryQueueRepository("test")`.
3. If `process.env.VERCEL` is set or `process.env.REQUIRE_DURABLE_QUEUE === "true"` → `FirestoreQueueRepository(null)` (explicitly reports `configuration_required`, `durable: false`, `lastError: "FIRESTORE_SERVER_CLIENT_NOT_CONFIGURED"`).
4. Otherwise → `FileQueueRepository` (`data/socialflow-runtime.json`).

## 4. Workspace Isolation & Composite Identity

- Every job is stored under its workspace bucket (`workspaces[workspaceId]`) and identified by `(workspaceId, jobId)`.
- Two workspaces may safely reuse the same `jobId` with independent titles, statuses, retries, and webhooks.
- `syncCronQueue` updates only the target workspace bucket and never removes jobs from other workspaces.
- Within the target workspace, jobs in `published`, `dispatched`, `confirmation_pending`, or `processing` status are preserved even when the client sends an empty `posts: []` sync payload.
- Settings (`executionMode`, `cronEnabled`, `outboundWebhookUrl`, `shippingWebhookUrl`, `workspaceTimezone`), logs, daily routines, and idempotency registries (`bankRef`, `shippingCallback`) are strictly scoped per workspace.
- In `server.ts`, `resolveRequestWorkspaceId` derives `workspaceId` from `getAuthContext(req)` (authenticated session). Only `super_admin` may override via `x-workspace-id`. When `REQUIRE_BACKEND_AUTH=true`, unauthenticated requests are rejected with HTTP `401`.

## 5. Production Firestore Activation Prerequisite (Important)

`FirestoreQueueRepository` defines a minimal `FirestoreTransactionClient` interface compatible with Cloud Firestore transactions (`runTransaction`, `getDoc`, `setDoc`, `listDocs`).

Before initializing server-side `firebase-admin` Firestore IAM access, **the project owner must confirm that the target Firebase/GCP project (`ai-studio-applet-webapp-d1040` or a dedicated production project) is user-owned and NOT an AI Studio Starter Tier project**. Do not commit service account JSON keys into the repository; use Application Default Credentials (ADC) / Workload Identity Federation with minimum role `roles/datastore.user`.

## 6. Concurrency, Leases, Idempotency & Unknown Outcomes

- **Atomic claim**: `claimJobAtomic` executes inside a transaction and only claims `scheduled`, `queued`, `retry_wait`, or `processing` jobs whose `leaseUntil <= nowMs`.
- **Lease recovery**: If a worker crashes mid-flight, another worker may reclaim the job once `leaseUntil` expires.
- **Unknown delivery**: Network timeouts / ambiguous errors transition to `confirmation_pending` instead of blind retry to prevent duplicate external posts.
- **Honest status sync**: `AutonomousOpsTab.tsx` promotes a post to `published` only when the backend job status is explicitly `published` (with platform confirmation), never from `dispatched` or `simulated`.
