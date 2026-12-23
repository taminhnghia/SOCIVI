# SOCIVI V2.4.0-rc.1 Architecture (MP31–MP40)

## Authoritative Persistence Topology
1. **`defaultRepositoryBundle` (`server/persistence/repositories.ts`)** — Repository abstraction targeting Firestore when configured, honestly reporting non-durable mode otherwise.
2. **`defaultPlatformStore` (`server/persistence/workspacePlatformStore.ts`)** — Workspace-scoped content, media, brands, workflows, runs, and audit logs.
3. **`defaultV24OperationalStore` (`server/persistence/v24OperationalStore.ts`)** — Atomic temp-file + rename JSON store (`data/socivi-v24-ops.json`) eliminating volatile route-level memory for manual confirmations, worker heartbeats, approvals, campaigns, Brand KB, factory batches, and migration history. On `VERCEL` serverless runtimes without persistent disk, it explicitly reports `backend: "demo_memory"` and `durable: false`.

## API Namespaces (Backward Compatible)
- `/api/socivi/v24/*` — V2.4 Operational Excellence, Workbenches & Ecosystem Pilots
- `/api/socivi/v23/*` — V2.3 Unified Experience & Magic Upload 3.0 (now backed by `defaultV24OperationalStore` for confirmations & heartbeats)
- `/api/socivi/*` — V2.0–V2.2 primary platform routes
- `/api/platform/*` and `/api/v13/*` — Legacy compatibility routes preserved

## Security Boundaries
- `resolveVerifiedWorkspace(req, res)` validates workspace membership or allowlisted demo scope on protected routes.
- Experience modes (`Simple`, `Professional`, `Agency`) are presentation-only and never bypass server checks.
- `billingEnabled = false` enforced across commercial blueprints.
