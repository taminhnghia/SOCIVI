# SocialFlow SF-MP02 — Architecture, Schema & API Guide (`1.4.0-rc.1`)

## Positioning
- **Product**: SocialFlow — AI Social Automation Platform
- **Tagline**: *Create. Automate. Publish. Convert.*
- **Deployment Target**: Vercel-first (Express mounted via `api/index.ts` → `server.ts`, Vite SPA static output).

## High-Level Architecture
1. **Frontend (React 19 + Vite + Tailwind + Lazy-Loaded Code Splits)**
   - Existing dashboard, Scheduler, Automation, CRM, War-Room, and `V13GrowthHubView` are preserved untouched.
   - New lazy-loaded tab **`SF-MP02 Platform`** inside `OverviewView` mounts `src/features/platform/SocialFlowPlatformHub.tsx` with 13 sections: `Home`, `Publish`, `Calendar`, `Content`, `Media`, `Workflows`, `Templates`, `Inbox`, `Commerce`, `Analytics`, `Integrations`, `Brand Center`, `Settings`.
   - `VisualWorkflowStudio.tsx` renders a real **`@xyflow/react`** interactive canvas with `Controls`, `MiniMap`, `Background`, drag/click 30-node catalog, safe JSON inspector (zero `eval`), node tester, template picker, JSON import/export, and execution/DLQ/approval controls.
2. **Backend Platform Layer (`/api/platform/*`)**
   - `server/persistence/workspacePlatformStore.ts`: Workspace-scoped atomic JSON persistence (`data/socialflow-platform.json` on Node.js; honest `memory-ephemeral` reporting on read-only serverless).
   - `server/workflows/nodeRegistry.ts`: 30 typed workflow nodes, SSRF outbound URL guard (`isSafeOutboundUrl`), prototype-safe expression helpers (`safeGetPath`, `safeInterpolate`, `safeEvaluateCondition` — **no `eval`/`new Function`**).
   - `server/workflows/durableWorkflowEngine.ts`: Vercel-safe short-batch execution engine with checkpoints, idempotency keys, execution leases, retries, dead-letter queue (`dead_letter`), human approval pause/resume (`waiting_approval`), cancellation, and HMAC-SHA256 webhook verification.
   - `server/workflows/workflowTemplates.ts`: 20 configurable workflow templates.
   - `server/services/bulkImportService.ts`: Parses `XLSX`, `CSV`, `JSON`, `TXT`, `Markdown`, and `ZIP` (`fflate`), detects content codes (`CJ001`, `RWM001`, `RCF001`, `NX001`, `J001`, `RB001`), matches media filenames, detects duplicates, supports partial imports and batch rollback.
   - `server/integrations/social/extendedProviders.ts`: Extends the 6 core official social adapters with 5 extensible adapters (`threads`, `x_twitter`, `pinterest`, `telegram`, `wordpress`) = **11 total adapters**.
   - `server/integrations/ecosystem/ecosystemAdapters.ts`: 8 ecosystem integration contracts (`nexo_erp`, `nexo_one`, `vinaoffice`, `roar_coffee`, `ntrip`, `nestra`, `bizbox`, `vista24`) with SHA-256 hashed scoped API keys and HMAC webhook signing.
   - `server/services/roarCoffeePilot.ts`: Isolated `roar-coffee-pilot` DEMO workspace seeder covering all 8 ROAR content series.

## Execution Mode Separation
- **`DEMO`**: Safe simulated publishing and mocked webhook contracts. Never reports simulated actions as live posts.
- **`SANDBOX`**: Contract/key testing using `sf_sbx_*` prefixes and HMAC verification.
- **`LIVE`**: Requires explicit real provider OAuth tokens/secrets; otherwise returns `configuration_required`.

## Key API Endpoints (`/api/platform/*`)
- `GET /diagnostics`, `GET/PATCH /settings`
- `GET /providers` (11 social provider adapters)
- `GET/POST /content`, `PATCH /content/:id`, `POST /content/bulk-update`
- `GET /import/template`, `GET /import/history`, `POST /import/run`, `POST /import/:batchId/rollback`
- `GET/POST /media`, `GET/POST /brands`, `POST /ai-factory/plan`
- `GET /workflows/nodes` (`n8nCompatible: false`), `GET /workflows/templates`, `POST /workflows/templates/:templateId/instantiate`
- `GET/POST /workflows`, `POST /workflows/:workflowId/validate`, `POST /workflows/:workflowId/execute`, `POST /workflows/test-node`, `POST /workflows/runs/:runId/cancel`, `POST /workflows/webhook/:workflowId`
- `GET /ecosystem`, `POST /ecosystem/:systemKey/api-key`, `POST /ecosystem/:systemKey/test-webhook`
- `POST /pilot/roar/seed`, `ALL /scheduler/tick`

## Environment Variables (Non-Secret Names)
- `GEMINI_API_KEY`, `OPENAI_API_KEY` (optional AI adapters)
- `GOOGLE_CLIENT_ID` (optional Google Sheets/Drive OAuth)
- `INBOUND_WEBHOOK_SECRET` (HMAC-SHA256 webhook verification)
- `CRON_SECRET`, `REQUIRE_CRON_SECRET` (scheduled short-batch tick protection)
- `FIREBASE_*` / Google Cloud credentials (for real Firestore queue integration)

## Deferred Commercial Features & Next-Stage Roadmap
- Live OAuth token exchange & refresh UI for all 11 official social providers.
- Signed object storage (R2/S3/GCS) for binary media uploads beyond metadata tracking.
- Full Firestore repository backing for `WorkspacePlatformStore` entities (replacing file-atomic fallback on serverless multi-instance deployments).
- External paid billing/subscription enforcement & multi-seat RBAC backed by verified Firebase Auth + Emulator tests.
