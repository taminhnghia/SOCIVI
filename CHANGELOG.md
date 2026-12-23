# Changelog

## V2.2.0-rc.1 — Autonomous AI Social & Business Growth OS (2026-12-22)

### Added & Upgraded (MP11–MP20)
- **Durable Repositories & Hardened Security (MP11)**: 10 typed repositories over 15 collections (`server/persistence/repositories.ts`) supporting Firestore (durable, opt-in), atomic Local JSON, and explicit Demo Memory; non-destructive schema migration (`dryRun` + backup snapshot); 12 RBAC roles + legacy aliases; unauthenticated preview restricted to allowlisted demo workspaces (`default`, `demo`, `roar-coffee-pilot`, `nexo-pilot`, `403` otherwise); sliding-window rate limiting and replay-safe HMAC-SHA256 webhooks.
- **Real Media Storage & Smart Organizer (MP12)**: Native-crypto AWS SigV4 presigned URLs for Cloudflare R2 & S3-compatible buckets (`server/services/mediaStorageAdapters.ts`), magic-byte file signature checks, SHA-256 checksum enforcement, Smart Organizer, and orphan asset detection.
- **Scheduler 2.0 & Standalone Worker (MP13)**: 5 selectable modes (including `manual`), quiet hours, publishing windows, pause/resume endpoints, and standalone `server/scheduler/worker.ts` (`npm run worker`).
- **Publisher Fallback & Creative Studio (MP14–MP15)**: Manual publish fallback package builder + capability summary, browser `<canvas>` Creative Studio (`SociviCreativeStudio.tsx`) with 5 aspect presets, 3 brand kits, real PNG download, 3-scene storyboard builder, and SRT subtitle export.
- **Workflows, 10 AI Agents & Social Commerce (MP16–MP18)**: Added 4 business templates (**34 total**), expanded AI Agent Team to **10 governed roles** (`autonomousPublishAllowed: false`, daily execution limits), 7/30/90/365-day Campaign Autopilot, AI Daily Briefing, UTM builder, lead SLA evaluator, opt-out guard, and honest `null`/`N/A` attribution metrics.
- **15 TIM Ecosystem Contracts & Isolated Pilots (MP19–MP20)**: Expanded catalog to all **15 TIM systems** with timestamped HMAC signing; added `NP` (`ROAR Nutrition 360`) and `validateCoffeeJourneySpec()` to `roar-coffee-pilot`; added strictly isolated `nexo-pilot` workspace (`NX` codes, 2 approved posts/day, `DEMO` mode). Kept `billingEnabled: false` across all 6 plans.

## V2.1.0-rc.1 — Unified AI Social Automation OS (2026-12-22)

### Security & Hardening (MP03)
- Added `server/middleware/workspaceGuard.ts` enforcing strict server-side tenant isolation and role verification across `/api/socivi/*`, `/api/platform/*`, and `/api/v13/*`. Authenticated non-`super_admin` callers are always rejected (`403`) on cross-workspace overrides (`x-workspace-id`, `query.workspaceId`, `body.workspaceId`). When `REQUIRE_BACKEND_AUTH=true`, unauthenticated requests fail closed (`401`).
- Hardened `CRON_SECRET` enforcement (`isCronTickAuthorized`) whenever `CRON_SECRET` is configured OR `REQUIRE_CRON_SECRET=true`.
- Hardened inbound webhook HMAC verification (`shouldVerifyWebhookSignature`) whenever `INBOUND_WEBHOOK_SECRET` is configured OR execution mode is `LIVE`.
- Upgraded `WorkspacePlatformStore` to `schemaVersion: 2` with automatic v1→v2 migration, secret-stripped `exportBackupSnapshot()` / `restoreBackupSnapshot()`, and endpoints `/backup`, `/restore`, and `/scheduler/health`.
- Extended `schedulerAdapter.ts` with `github-actions` and `dedicated-worker` modes, `defaultTimezone: "Asia/Ho_Chi_Minh"`, and honest `limitationDisclosure` (`ready24x7: false` for Vercel daily cron `0 1 * * * UTC`). Added optional secret-gated `.github/workflows/socivi-scheduler.yml`.

### Features & UX (MP04–MP10)
- **Unified 9-Item Primary Navigation (`src/config/navigation.ts`, `src/features/socivi/SociviOsHub.tsx`)**: Consolidated 16 underlying views into 9 primary workspaces with contextual submenus, collapsible sidebar, 3 experience modes (`Simple`, `Professional`, `Agency`), Org/Workspace switcher, `Ctrl+K` command search, Quick Create menu, Favorites & Recently Used (`localStorage`), breadcrumbs, honest Scheduler Health card, and honest Analytics `N/A` panel.
- **Magic Upload 2.0 & Media Storage Adapters (`server/services/mediaStorageAdapters.ts`, `server/services/magicUploadService.ts`)**: 7-stage guided pipeline (`upload → detect → map → validate → preview → confirm → schedule`), filename variant parser (`CJ001-01.jpg`, `RWM001-video.mp4`, `NX001-cover.png`), MIME/size/SHA-256/ratio checks, watermark presets, and 4 storage adapters (`local_meta`, `firebase_storage`, `cloudflare_r2`, `s3_compatible` — paid adapters disabled until configured).
- **Commercial SaaS, AI Agents & Ecosystem (`server/services/sociviOsServices.ts`)**: Expanded to 6 plan structures (`free`, `creator`, `professional`, `business`, `agency`, `enterprise`) with `billingEnabled: false` and `checkWorkspaceQuota()`, enriched 8 AI Agents with `knowledgeScope`, `generationType`, and `costLimitUsd`, and added 9 standardized ecosystem business events.
- **ROAR Coffee & NEXO Pilot (`server/services/roarCoffeePilot.ts`)**: Added `NEXO Social` series (`NX001`), expanded `ROAR_CONTENT_CODES` to 9 codes (`CJ, CWA, RWM, RCF, RB, RP, RL, J, NX`), and updated 3-image content packs to **Image 01: `4:5`, Image 02: `1:1`, Image 03: `1:1`** in isolated `DEMO` mode.
- **Verification**: Added `tests/socivi-v21.test.ts` (7/7 PASS, including 150 content items + 450 images stress test). Full automated suite: **59/59 PASS** (`test:emulator` `BLOCKED` — Java 11+ unavailable in container).

## V2.0.0-rc.1 — SOCIVI AI Social Automation OS (2026-12-21)

### Added & Transformed
- **Official SOCIVI Rebranding (`src/config/brand.ts`, `src/components/SociviLogo.tsx`, `public/icon.svg`, `index.html`, `vite.config.ts`)**: Flat design system (`#101C35`, `#2DD4BF`, `#6366F1`, `#F8FAFC`, zero gradients), PWA manifest, footers, and HTML metadata updated to **SOCIVI** (*One Platform. Infinite Possibilities.*). Legacy routes (`/api/platform`, `/api/v13`) remain backward-compatible.
- **Magic Upload & Portable Content Package (`server/services/magicUploadService.ts`)**: Security-hardened ZIP/upload guards (path traversal, executable extensions, ZIP bomb ratio/size limits, SSRF URL check), DOCX safe XML extraction, VI/EN language detection, semantic duplicate check, multi-image content-code linking (tested with 150 items × 3 images = 450 links), and **`campaign.socivi.zip` v2.0** export/import with SHA-256 checksums and automatic secret stripping.
- **Flow Studio AI Mode & 30 Templates (`server/workflows/aiFlowGenerator.ts`, `server/workflows/workflowTemplates.ts`)**: Bilingual VI/EN natural-language workflow generator emitting validated `draft` graphs with mandatory Human Review Gate (`n8nCompatible: false`). Expanded template catalog from 20 to **30** validated templates.
- **Brand Brain, Campaign Autopilot, 8 AI Agents, 19 Universal Connect Adapters & 10 Ecosystem Contracts (`server/services/sociviOsServices.ts`)**: Scoped agent governance (`autonomousPublishAllowed: false`), forbidden-word compliance checker, multi-day campaign planner, SSRF-guarded integration hub, and feature-gated commercial SaaS plan blueprints (`billingEnabled: false`).
- **ROAR Coffee Pilot V2.0 (`server/services/roarCoffeePilot.ts`)**: 9 content series, 8 content codes (`CJ`, `CWA`, `RWM`, `RCF`, `RB`, `RP`, `RL`, `J`), 3-image packs per item, 2 posts/day + 30s video demo inside isolated DEMO workspace `roar-coffee-pilot`.
- **16-Section SOCIVI V2.0 OS UI & Landing Showcase (`src/features/socivi/*`)**: Mounted as lazy-loaded tab **`SOCIVI V2.0 OS`** in `OverviewView`, with Simple/Advanced mode toggle and flat public showcase (zero fabricated testimonials/metrics).
- **Tests & Docs**: `tests/socivi-v2.test.ts` (6/6 PASS). Total automated tests: **52/52 PASS** (Emulator `BLOCKED` — no Java 11+).

## V1.4.0-rc.1 — SF-MP02 AI Social Automation Platform (2026-12-21)

### Added
- **Unified Platform API (`/api/platform/*`)**: Workspace-scoped diagnostics, execution mode (`DEMO | SANDBOX | LIVE`), feature flags, Content Master Data, Bulk Import, Media Library, Brand Center, AI Content Factory, Visual Workflow Studio, Ecosystem Integrations, ROAR Coffee Pilot seeder, and short-batch scheduler tick.
- **Durable Workspace Platform Store (`server/persistence/workspacePlatformStore.ts`)**: Atomic JSON persistence on Node.js servers with honest `memory-ephemeral` reporting on read-only serverless runtimes.
- **Visual Workflow Studio (`src/features/platform/VisualWorkflowStudio.tsx`)**: Powered by `@xyflow/react` with `Controls`, `MiniMap`, `Background`, drag/click 30-node library (`server/workflows/nodeRegistry.ts`), safe JSON expression inspector (zero `eval`), validation, node testing, human approval resume/reject, cancel, DLQ inspection, JSON import/export, and 20 templates (`server/workflows/workflowTemplates.ts`). Explicitly marks `n8nCompatible: false`.
- **Bulk Content Import Center (`server/services/bulkImportService.ts`, `src/features/platform/BulkImportCenter.tsx`)**: Supports XLSX, CSV, JSON, TXT, Markdown, and ZIP (`fflate`), content code detection (`CJ001`/`RWM001`/`RCF001`/`NX001`/`J001`/`RB001`), media filename matching, duplicate skipping, partial imports, rollback, and downloadable CSV template.
- **Content Master Data (`src/features/platform/ContentMasterData.tsx`)**: 5 views (Table, Calendar, Kanban, Gallery, Timeline), bulk approve, search/filter, CSV/JSON export, version tracking.
- **Media Library & Brand Center**: Folders/tags/aspect ratio/watermark presets/quota bar (`MediaLibraryView.tsx`), Brand DNA editor & 7/30/90/365-day planner (`BrandCenterFactory.tsx`).
- **11 Social Provider Adapters & 8 Ecosystem Contracts**: Extended 6 core providers with Threads, X, Pinterest, Telegram, and WordPress (`server/integrations/social/extendedProviders.ts`); added 8 ecosystem contracts (`nexo_erp`, `nexo_one`, `vinaoffice`, `roar_coffee`, `ntrip`, `nestra`, `bizbox`, `vista24`) with SHA-256 hashed scoped API keys and HMAC webhook signing.
- **ROAR Coffee Pilot (`server/services/roarCoffeePilot.ts`)**: Isolated `roar-coffee-pilot` DEMO workspace with all 8 content series and 6 sample items.
- **13-Section Platform Shell (`src/features/platform/SocialFlowPlatformHub.tsx`)**: Lazy-loaded `SF-MP02 Platform` tab in `OverviewView`, preserving all existing screens and reusing `V13GrowthHubView`. Footer version badges synced to `v1.4.0-rc.1`.
- **Tests & Docs**: `tests/sf-mp02.test.ts` (6/6 PASS). Total automated tests: **46/46 PASS** (Emulator `BLOCKED` — no Java 11+).

## V1.3.0-rc.1 — Social Commerce & AI Growth Engine (2026-12-20)

### Added
- **Social Connect Hub (`server/integrations/social/*`)**: 6 official provider adapters (`facebook_pages` Graph API v21.0, `instagram_professional`, `zalo_oa`, `tiktok`, `youtube`, `linkedin_org`), 9 connection statuses, strict capability matrix, server-side-only token storage, per-account fan-out publishing with retry-failed-only guard.
- **Omnichannel Publisher (`src/features/publisher/publisherEngine.ts`)**: Platform validation rules, local AI content adaptation for 6 platforms, canonical 14-state pipeline, and approval workflow requiring re-approval on edits.
- **Unified Social Inbox (`server/services/inboxService.ts`)**: Multi-workspace conversation store, `eventId` webhook idempotency, out-of-order sorting, SLA tracking, internal notes.
- **Business Knowledge Base (`server/services/knowledgeBaseService.ts`)**: Versioned docs, approved-only effective-date retrieval, live catalog price/stock overlay, prompt-injection sanitization.
- **AI Sales Assistant (`server/services/aiSalesAssistantService.ts`)**: 11 buyer intents, `OFF | ASSIST | AUTO_FAQ` modes (default `ASSIST`), mandatory human handoff for payment/refund/complaint/missing KB evidence, KB citations.
- **Customer 360 CRM (`src/features/crm/customer360Engine.ts`)**: Duplicate detection (never auto-merges by name alone), confirm-merge, transparent lead scoring `0–100`, dynamic segmentation, 9-stage pipeline audit, opt-out guard.
- **Workflow Engine (`src/features/workflows/workflowEngine.ts`)**: Trigger→Condition→Action→Delay→Approval→End with loop guard, quiet hours, frequency cap, opt-out, idempotency, dry-run.
- **Revenue Attribution (`src/features/attribution/revenueEngine.ts`)**: PII-free UTM link builder, tx deduplication, AOV/CR/ROAS/ROI with zero-denominator `N/A` honesty.
- **Coffee Business Suite (`src/features/coffee/coffeeSuiteEngine.ts`)**: Optional workspace module with g↔kg conversion, COGS/wastage/break-even, repurchase forecast, grounded consultant.
- **AI Daily Business Briefing (`server/services/briefingService.ts`)**: Backend-calculated metrics with Local Engine rule-based summary and 3 priority actions.
- **API & UI**: `/api/v13/*` router (`server/routes/v13Routes.ts`) and lazy-loaded `V13GrowthHubView.tsx` (`36.50 kB` / `8.73 kB` gzip) mounted in `OverviewView`.
- **Tests**: `tests/v13.test.ts` (8/8 PASS) and `tests/e2e/v13.e2e.test.ts` (1/1 PASS). Total: **40/40 PASS**.

## V1.2.0 — Production Hardening & Architecture Upgrade (2026-12-19)

### Fixed (P0 False-Positive & Reliability Bugs)
- Removed fake `"published"` / `"dispatched"` / fake shipping tracking code behavior across `server/autonomousRuntime.ts`, `src/utils/publishBridge.ts`, `src/utils/localApiRouter.ts`, `src/components/SchedulerView.tsx`, `src/components/OrdersAndLabelsTab.tsx`, and `src/components/RoasterMobileView.tsx`.
- Static browser fallback router now returns honest `503 STATIC_BACKEND_UNAVAILABLE` for proxy-only endpoints (`/api/webhooks/test`, `/api/alerts/telegram`, `/api/social/publish-facebook`, `/api/webhooks/shipping-dispatch`).
- Classified outbound HTTP timeouts as `unknown_delivery` so jobs pause at `confirmation_pending` instead of blindly retrying into duplicate posts.

### Added
- Canonical 12-state automation job machine (`src/types/automation.ts`) with `Asia/Ho_Chi_Minh` timezone parsing, jittered exponential backoff (`1m/3m/10m/30m`), and `Retry-After` handling.
- Atomic worker lease claiming & expired-lease recovery plus durable JSON persistence (`server/persistence/jobQueueStore.ts`) with honest `memory-ephemeral` serverless fallback.
- Structured JSON logger with secret redaction (`server/utils/structuredLogger.ts`).
- New backend endpoints in `server.ts`: `GET /api/system/health`, `GET /api/system/logs`, `GET /api/social/capabilities`, `POST /api/automation/mode`, `GET /api/automation/jobs`, `POST /api/automation/jobs/:id/retry`, `POST /api/automation/jobs/:id/cancel`, `POST /api/automation/jobs/:id/confirm`.
- `src/components/SystemHealthPanel.tsx` mounted in `AutonomousOpsTab.tsx` for real backend diagnostics, `DEMO`/`LIVE` mode toggle, job filtering/retry/cancel, and structured log inspection.
- Multi-tenant `workspaces/{workspaceId}` rules (`automationJobs`, `automationLogs`, `automationSettings`) in `firestore.rules`.
- Order/payment/shipping reliability helpers (`server/utils/orderReliability.ts`), bank/shipping webhook idempotency deduplication, AI provider abstraction (`src/utils/aiProvider.ts`, `auto | gemini | local` mode, request deduplication, `X-AI-Engine-Used` / `X-AI-Fallback` headers).
- Automated test suite (`tests/v12.test.ts`, 14 tests via `node:test`) and GitHub Actions CI workflow (`.github/workflows/ci.yml`).
