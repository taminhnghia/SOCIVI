# Changelog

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
