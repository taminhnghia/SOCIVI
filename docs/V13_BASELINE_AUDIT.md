# SocialFlow V1.3 — Baseline Audit (`1.3.0-rc.1`)

Date: 2026-12-20  
Baseline Version: `1.2.2-rc.1`

## Verified Baseline Evidence

| Check | Result | Notes |
| --- | --- | --- |
| `npm run typecheck` | **PASS** | `tsc --noEmit` exit `0` |
| `npm run lint` | **PASS** | `eslint firestore.rules && tsc --noEmit` exit `0` |
| `npm test` | **PASS** | `tests/v12.test.ts` **23/23 PASS** (`1587.65 ms`) |
| `npm run test:integration` | **PASS** | `tests/integration/firestoreQueue.integration.test.ts` **7/7 PASS** (`4723.42 ms`) |
| `npm run test:smoke` | **PASS** | Prior verified **1/1 PASS** (`tsx server.ts` HTTP `200`, `SIGTERM` exit `0`) |
| `npm run test:emulator` | **BLOCKED** | Container lacks Java 11+ (`FIRESTORE_EMULATOR_HOST` unset); `firebase.json` ready |
| Live Cloud Firestore IAM | **BLOCKED** | Project ownership & `roles/datastore.user` for `ai-studio-applet-webapp-d1040` not yet confirmed |
| Vercel Daily Cron (`0 1 * * *`) | **PARTIAL** | `vercel.json` kept compatible; honestly reports `ready24x7: false` until external 1–5 min cron is configured |

## Existing Assets Reused for V1.3

- Queue & Runtime: `server/persistence/firebaseAdmin.ts`, `server/persistence/queueRepository.ts`, `server/persistence/jobQueueStore.ts`, `server/scheduler/schedulerAdapter.ts`, `server/autonomousRuntime.ts`
- Auth & Security: `server/middleware/authMiddleware.ts`, `server/memberAuth.ts`, `firestore.rules`, `server/utils/structuredLogger.ts`
- Frontend Modules: `SocialConnectionsView.tsx`, `SchedulerView.tsx`, `PostizPublisherTab.tsx`, `UnifiedInboxTab.tsx`, `B2BSalesKanbanTab.tsx`, `RfmSegmentationTab.tsx`, `WorkflowCanvasTab.tsx`, `B2BCafeProfitCalculatorView.tsx`, `UtmCampaignTrackerSection.tsx`, `RoiProfitSection.tsx`, `OverviewView.tsx`, `SystemHealthPanel.tsx`, `TeamApprovalQueueTab.tsx`, `SkuInventoryTab.tsx`
- Existing Capabilities: `src/utils/socialCapabilities.ts`, `src/types/automation.ts`, `src/utils/aiProvider.ts`

## Safety Gates Carried Into V1.3

- No V1.3 feature claims `Live Verified` without real provider credentials and confirmation evidence.
- No access token is stored in `localStorage` or written to logs.
- No automatic deployment to production, no real posts/messages/payments/shipping in tests.
- All 23 V1.2.x regression tests and 7 integration tests remain preserved.
