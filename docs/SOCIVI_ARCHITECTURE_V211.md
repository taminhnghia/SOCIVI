# SOCIVI Architecture — V2.11.0-rc.1 (MP131–MP140)

- **Version**: `2.11.0-rc.1`
- **Previous Baseline**: `2.10.0-rc.1`
- **Billing Flag**: `billingEnabled = false`
- **Primary Deployment Target**: Vercel (`https://socivi.vercel.app/`) with Node 22.x / Express / Vite / React / Firebase / XYFlow

## 1. Canonical Domain Map (MP131)

Rather than creating parallel versioned engines, V2.11 consolidates every core domain behind one canonical service while preserving backward-compatible routers (`/api/v13`, `/api/platform`, `/api/socivi`, `/api/socivi/v23`–`/v211`):

| Domain | Canonical Module | Role |
|---|---|---|
| Persistence | `server/persistence/v29DurableStore.ts` | Workspace-scoped Firestore / durable store with local JSON fallback for dev/tests |
| Provider Registry | `server/integrations/social/providerRegistry.ts` | Unified registry of social providers and capabilities |
| Facebook Pages Adapter | `server/integrations/social/providers.ts` | Configurable `META_GRAPH_API_VERSION` (default `v21.0`), `/feed` and `/videos` publishing |
| Publishing Engine | `server/services/sociviV29EnterpriseService.ts` | Enqueue, lease, fencing token, retry, dead-letter, and versioned AES-256-GCM credential vault |
| Scheduler Worker | `server/services/sociviV210Service.ts` | Tick orchestrator with heartbeat persistence and kill-switch enforcement |
| Live Integration | `server/services/sociviV211LiveService.ts` | Meta OAuth exchange/discovery, canonical provider publisher, server-side cloud media verification, raw-body webhook ingestion, Page Insights, split health, and Go-Live Center |
| Worker Auth & Replay Guard | `server/middleware/workerAuth.ts` | Timing-safe Bearer secret check, timestamp drift window, in-memory & durable multi-instance nonce store |
| Media Storage | `server/services/mediaStorageAdapters.ts` | Magic-byte signature detection (`detectFileSignature`), upload adapters, safe filename organization |
| Workflows & Inbox | `server/services/sociviV29WorkflowAndAgencyService.ts` | Workflow execution runs, correlation IDs, redacted logging, and RBAC matrix |

## 2. Publishing Trust Boundary (MP133 & MP135)

```text
User Session -> POST /api/socivi/v210/publish/schedule
                (enforces workspace, approvalStatus === "approved",
                 non-demo content check, verified CONNECTED account)

External Scheduler -> POST /api/socivi/v210/worker/tick
                      (requireInternalWorkerAuth + verifyAndConsumeDurableWorkerNonce)
                      -> injects createCanonicalProviderPublisher({ workspaceId })
                         -> decrypts credential (AES-256-GCM, server-only)
                         -> rejects demo/seed content (DEMO_CONTENT_BLOCKED)
                         -> calls Meta Graph API /{pageId}/feed
                         -> fetches optional permalink_url & posts optional first comment
                         -> network reset / missing post ID => uncertain => confirmation_pending
                         -> updates provider_health_<providerId>
```

Direct confirm routes (`POST /api/socivi/v29/queue/:jobId/confirm` and `POST /api/socivi/v210/worker/jobs/:jobId/confirm`) now **reject** worker-auth-only claims with `403 PROVIDER_VERIFICATION_REQUIRED`. Worker authentication alone never sets `verifiedByProvider = true`.

## 3. Split Runtime Health (MP135 & MP140)

`GET /api/socivi/v211/health/split` and `GET /api/socivi/v211/go-live-center` explicitly separate:
- **`schedulerHealth`**: Tracks heartbeat execution, backlog, and DLQ counts. Explicitly warns that a scheduler heartbeat does NOT prove social provider publishing succeeded.
- **`providerPublishingHealth`**: Tracks `lastAttemptAt`, `lastSuccessAt`, `consecutiveFailures`, and `lastError` directly from the canonical provider publisher. Reports `FAILED` whenever `consecutiveFailures > 0`, even if an earlier publish succeeded.

## 4. Explicit 6-State Go-Live Status Categories (MP140)

Every check in the Go-Live Center uses exactly one of:
`NOT_CONFIGURED` | `CONFIGURED_NOT_VERIFIED` | `PERMISSION_REQUIRED` | `VERIFIED_LIVE` | `FAILED` | `DISABLED`
