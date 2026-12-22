# SOCIVI V2.1 — Architecture Overview (`2.1.0-rc.1`)

## Layered Architecture
1. **Unified Frontend Shell (`src/features/socivi/SociviOsHub.tsx`, `src/config/navigation.ts`)**
   - 9 primary navigation items mapped to all 16 underlying views via contextual submenus.
   - 3 experience modes: `simple`, `professional`, `agency`.
   - Flat SOCIVI design system: Navy `#101C35`, Teal `#2DD4BF`, Indigo `#6366F1`, Light `#F8FAFC`. Zero gradients.
   - Localized VI / EN throughout via `LangToggle` and inline localization maps.

2. **Express API & Backward-Compatible Routers (`server.ts`, `server/routes/*`)**
   - `/api/socivi/*` — Primary V2.1 OS endpoints (info, magic-upload stages/filename parser, agents, universal-connect, ecosystem events, 6-plan catalog, `/quotas`, ROAR/NEXO pilot seeder) + mounts legacy `/api/platform/*`.
   - `/api/platform/*` — Content Master Data, Bulk Import, Media Library, Storage Adapters, Brand Center, Visual Workflow Studio, Ecosystem, Backup/Restore, Scheduler Health/Tick.
   - `/api/v13/*` — Social Connect Hub, Unified Inbox, Business KB, AI Sales Assistant, Daily Briefing.

3. **Security & Tenant Isolation (`server/middleware/workspaceGuard.ts`)**
   - Every protected route calls `resolveVerifiedWorkspace(req, res)`.
   - Authenticated non-`super_admin` callers are strictly denied (`403`) when supplying another workspace ID via `x-workspace-id`, `query.workspaceId`, or `body.workspaceId`.
   - `REQUIRE_BACKEND_AUTH=true` enforces fail-closed `401` on unauthenticated calls.
   - `isCronTickAuthorized()` enforces `CRON_SECRET` whenever configured or `REQUIRE_CRON_SECRET=true`.
   - `shouldVerifyWebhookSignature()` enforces HMAC verification whenever `INBOUND_WEBHOOK_SECRET` is configured or workspace mode is `LIVE`.

4. **Durable Persistence & Scheduler**
   - `WorkspacePlatformStore` (`schemaVersion: 2`): atomic JSON write on Node.js servers (`file-atomic`), automatic v1→v2 migration, secret-stripped backup/restore snapshots, honest `memory-ephemeral` reporting on read-only serverless instances without server-side Firestore.
   - `schedulerAdapter.ts`: supports `node-interval`, `vercel-cron-daily`, `github-actions`, `external-cron`, `dedicated-worker`; defaults to `Asia/Ho_Chi_Minh`; honestly reports `ready24x7: false` when on daily Vercel cron.
   - Optional external scheduler workflow: `.github/workflows/socivi-scheduler.yml` (skipped safely unless secrets are set).

5. **Media & Storage Adapters (`server/services/mediaStorageAdapters.ts`)**
   - `local_meta` (metadata-only fallback), `firebase_storage`, `cloudflare_r2`, `s3_compatible`.
   - Paid object storage adapters stay disabled until required env vars are explicitly configured.
   - Enforces MIME allowlist, size limits, SHA-256 checksum validation, aspect-ratio checks (`4:5`, `1:1`, `9:16`, `16:9`, `1.91:1`), and watermark presets.
