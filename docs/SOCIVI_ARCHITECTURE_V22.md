# SOCIVI V2.2.0-rc.1 Architecture

- **Product**: SOCIVI AI Social Automation OS
- **Tagline**: *One Platform. Infinite Possibilities.* — *Create. Automate. Publish. Convert.*
- **Deployment Target**: Vercel-first (`https://socivi.vercel.app/`) with optional standalone Node worker (`npm run worker`)
- **Flat Design Tokens**: Navy `#101C35` | Teal `#2DD4BF` | Indigo `#6366F1` | Light `#F8FAFC` (zero gradients)

## Layers
1. **Persistence (`server/persistence/repositories.ts`)**: 10 typed repositories over 15 collections (`organizations`, `workspaces`, `workspaceMembers`, `brands`, `contentItems`, `campaigns`, `mediaAssets`, `workflows`, `workflowRuns`, `scheduledJobs`, `socialAccounts`, `approvalRequests`, `integrationEvents`, `auditLogs`, `usageRecords`). Backends: `FirestoreDomainRepository` (durable, opt-in via `FIREBASE_ADMIN_ENABLED=true` or emulator), `LocalJsonDomainRepository` (dev/single-node atomic writes), `DemoMemoryDomainRepository` (explicitly non-durable).
2. **Security (`server/middleware/authMiddleware.ts`, `workspaceGuard.ts`)**: 12 RBAC roles + legacy aliases, permission checks, unauthenticated access restricted to allowlisted demo workspaces (`default`, `demo`, `roar-coffee-pilot`, `nexo-pilot`), sliding-window rate limiting, HMAC-SHA256 replay-safe webhook verification (timestamp + nonce).
3. **Media Storage (`server/services/mediaStorageAdapters.ts`)**: `MediaStorageProvider` with native-crypto AWS SigV4 presigned URLs for Cloudflare R2 & S3-compatible buckets, Firebase Storage endpoint, magic-byte file signature checks, SHA-256 checksum enforcement, Smart Organizer (`CJ001-01.jpg`, `RWM001-video.mp4`, `NX001-cover.png`), and orphan detection.
4. **Scheduler 2.0 (`server/scheduler/schedulerAdapter.ts`, `worker.ts`)**: 5 selectable modes (`vercel-cron-daily`, `github-actions`, `external-cron`, `dedicated-worker`, `manual`), quiet hours, publishing windows, pause/resume state, and standalone worker entrypoint.
5. **Social Publishing & Fallback (`server/integrations/social/extendedProviders.ts`)**: 6 core + 5 extended official adapters + `buildManualPublishPackage()` fallback.
6. **Creative Studio (`server/services/creativeStudioService.ts`, `src/features/socivi/SociviCreativeStudio.tsx`)**: Local browser `<canvas>` crop/overlay/watermark PNG export, 5 aspect presets, 3 brand kits, 3-scene storyboard builder, and SRT subtitle export.
7. **Workflows (`server/workflows/workflowTemplates.ts`)**: 34 validated templates including `tpl-product-launch`, `tpl-order-confirmation`, `tpl-customer-follow-up`, and `tpl-weekly-business-reporting`.
8. **AI Agent Team (`server/services/sociviOsServices.ts`)**: 10 governed agents with daily execution caps, workspace/brand scope, mandatory human approval before external actions, 7/30/90/365-day Campaign Autopilot planner, and honest AI Daily Briefing.
9. **Social Commerce (`server/services/socialCommerceService.ts`)**: UTM builder, lead SLA evaluator, opt-out guard, and honest `null`/`N/A` attribution summary.
10. **Ecosystem & Pilots (`server/integrations/ecosystem/ecosystemAdapters.ts`, `roarCoffeePilot.ts`, `nexoPilot.ts`)**: 15 TIM ecosystem contracts with timestamped HMAC webhook signing, isolated `roar-coffee-pilot` (incl. `NP` Nutrition 360 & Coffee Journey spec validator), and isolated `nexo-pilot` (`NX` codes, 2 approved posts/day).
