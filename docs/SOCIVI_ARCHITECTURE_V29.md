# SOCIVI Architecture — V2.9.0-rc.1

**Release:** `2.9.0-rc.1` · *Enterprise Operations & Production Reliability* (MP101–MP115)  
**Baseline:** `2.8.0-rc.1` (commit `cc5634460a4b53bf1ebd8ddbeb82353d819b3a8c`)  
**Repository:** `https://github.com/taminhnghia/SOCIVI.git`  
**Production URL:** `https://socivi.vercel.app/`  
**Billing Mode:** `billingEnabled = false`

## 1. Architectural Strategy
V2.9 extends the existing SOCIVI React + TypeScript + Vite + Express + Firebase + XYFlow stack without rebuilding prior modules. All MP01–MP100 APIs, routes, and schemas remain backward compatible.

## 2. Core Layers Added in V2.9

| Layer | Module | Responsibility |
| --- | --- | --- |
| Durable Store (MP101) | `server/persistence/v29DurableStore.ts` | Workspace-scoped CRUD, serialized transactions, backup/restore with secret redaction, and migration planner across 18 collections (`workspaces/{workspaceId}/{collection}/{id}`). Backends: `firestore`, `local_json` (atomic temp+rename), `demo_memory`. Refuses silent RAM fallback when Firestore or `SOCIVI_STRICT_PROD_PERSISTENCE=true` is enforced. |
| Enterprise Ops (MP102–MP108) | `server/services/sociviV29EnterpriseService.ts` | Distributed publishing engine (monotonic `fencingToken`, lease expiry, stale-worker rejection, scoped idempotency, backoff+jitter, `confirmation_pending` halt, verified-evidence guard, atomic reschedule/cancel); key-versioned AES-256-GCM vault with rotation; single-use PKCE S256 OAuth sessions; media validation; bulk approve; server-side Gemini AI factory (`store: false`, configurable `GEMINI_MODEL`); persistent Brand DNA; rollback-capable master sync. |
| Workflows & Agency (MP109–MP115) | `server/services/sociviV29WorkflowAndAgencyService.ts` | Durable Workflow Engine 4.0 (12 node categories + restart recovery checkpoints); Unified Social Inbox with timing-safe HMAC-SHA256 webhook verification & deduplication; honest operational reporting (`null` vs `0`); 10-role RBAC matrix; ROAR Coffee & NEXO pilots; correlation IDs & redacted structured logs. |
| API Router | `server/routes/sociviV29Routes.ts` | Mounted at `/api/socivi/v29` with `x-correlation-id`, `240 req/min` rate limiter, and `resolveVerifiedWorkspace` tenant enforcement. |
| UI Panels | `src/features/socivi/SociviV29Panels.tsx` | Three flat bilingual VI/EN panels integrated into `SociviOsHub.tsx` (`#101C35` Navy, `#2DD4BF` Teal, `#6366F1` Indigo, `#F8FAFC` Light, zero gradients, `tabular-nums`). |
| Firestore Indexes | `firestore.indexes.json` | 5 composite indexes for `publishingJobs`, `socialAccounts`, `inboxThreads`, `aiUsageRecords`, and `mediaMetadata`. |

## 3. 18 Workspace-Scoped V2.9 Collections
`socialAccounts`, `encryptedCredentials`, `publishingJobs`, `idempotencyRecords`, `firstComments`, `brandDna`, `brandTemplates`, `workflowRuns`, `aiUsageRecords`, `mediaMetadata`, `analyticsSnapshots`, `auditEvents`, `oauthSessions`, `inboxThreads`, `syncSnapshots`, `organizations`, `workspaceMembers`, `clientApprovals`.

## 4. Reused Existing Modules
- `server/persistence/firebaseAdmin.ts` (`FirestoreTransactionClient`, `createFirebaseAdminFirestoreClient`)
- `server/services/sociviV28OAuthAndPublishService.ts` (`V28_PROVIDER_SPECS`, timezone helpers)
- `server/services/mediaStorageAdapters.ts` (`createMediaStorageProvider` — SigV4 R2/S3 & Firebase Storage resumable paths)
