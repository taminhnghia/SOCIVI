# SocialFlow V1.3 — Honest Feature Matrix (`1.3.0-rc.1`)

Status taxonomy: `Implemented` · `Tested with Mock` · `Tested with Emulator` · `Tested with Sandbox` · `Live Verified` · `Configuration Required` · `Pending Provider Approval` · `Unsupported` · `Not Implemented`.

| Module / Capability | Status | Notes / Evidence |
| --- | --- | --- |
| Provider Registry (6 Official Providers) | **Implemented · Tested with Mock** | `server/integrations/social/*`, `tests/v13.test.ts` |
| Facebook Pages Connection & Graph API v21.0 Publish | **Implemented · Tested with Mock · Configuration Required** | Real HTTP adapter implemented; requires `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, and valid Page Access Token for `Live Verified`. |
| Instagram Professional | **Configuration Required** | Text-only honestly marked `Unsupported`; requires HTTPS media & Meta App credentials. |
| Zalo OA | **Configuration Required** | Video/comments honestly marked `Unsupported`; requires Zalo OA business verification & App credentials. |
| TikTok | **Pending Provider Approval** | Requires TikTok Developer App Review for `video.publish`; text-only `Unsupported`. |
| YouTube | **Configuration Required** | Video/Shorts via OAuth 2.0; requires `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`. |
| LinkedIn Organization | **Pending Provider Approval** | Requires Community Management API approval; short video `Unsupported`. |
| Omnichannel Composer, Validation & AI Adaptation | **Implemented · Tested with Mock** | `src/features/publisher/publisherEngine.ts`, `V13GrowthHubView.tsx` |
| Approval Workflow (re-approval on edit) | **Implemented · Tested with Mock** | Verified in `tests/v13.test.ts` |
| Unified Social Inbox (webhook dedup & out-of-order) | **Implemented · Tested with Mock** | Verified in `tests/v13.test.ts` & `tests/e2e/v13.e2e.test.ts` |
| Business Knowledge Base (approved-only + live catalog) | **Implemented · Tested with Mock** | Verified in `tests/v13.test.ts` & `tests/e2e/v13.e2e.test.ts` |
| AI Sales Assistant (11 intents, `OFF/ASSIST/AUTO_FAQ`) | **Implemented · Tested with Mock** | Mandatory human handoff on payment/refund/complaint/missing info. |
| Customer 360 CRM (dup flag, confirm merge, score, opt-out) | **Implemented · Tested with Mock** | `src/features/crm/customer360Engine.ts` |
| Workflow Automation Engine (loop/quiet-hours/opt-out/dry-run) | **Implemented · Tested with Mock** | `src/features/workflows/workflowEngine.ts` |
| Revenue Attribution (PII-free UTM, AOV/ROAS/ROI, `N/A`) | **Implemented · Tested with Mock** | `src/features/attribution/revenueEngine.ts` |
| Coffee Business Suite (optional toggle, COGS, repurchase) | **Implemented · Tested with Mock** | `src/features/coffee/coffeeSuiteEngine.ts` |
| AI Daily Business Briefing (backend metrics, Local fallback) | **Implemented · Tested with Mock** | `server/services/briefingService.ts`, `/api/v13/briefing/daily` |
| Persistent Queue (`FileQueueRepository`) | **Implemented · Tested with Mock** | Cross-process restart verified (`INT-3`). |
| Persistent Queue (`FirestoreQueueRepository`) | **Configuration Required** | Live IAM writes blocked pending project ownership confirmation & `roles/datastore.user`. |
| Real Firebase Emulator Suite | **BLOCKED (No Java 11+ in container)** | Ready at `tests/emulator/firestoreQueue.emulator.test.ts`. |
