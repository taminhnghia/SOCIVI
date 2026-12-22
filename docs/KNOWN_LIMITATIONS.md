# SocialFlow V1.2 — Operations, Integrations & Migration Notes

## Firebase Security Rules
- Multi-tenant rules added in `firestore.rules` for `workspaces/{workspaceId}` (`automationJobs`, `automationLogs`, `automationSettings`).
- Validated locally with `npx eslint firestore.rules` (PASS).
- **Not deployed** to production in this upgrade. Deploy manually after testing in the Firebase Emulator Suite (`firebase deploy --only firestore:rules`).

## Official Social Integrations (`GET /api/social/capabilities`)
| Provider | Official API | Current Status | Notes |
| --- | --- | --- | --- |
| Facebook Pages | Meta Graph API v21.0 | `configuration_required` | Requires `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, Page Access Token with `pages_manage_posts`. |
| Instagram Professional | Instagram Graph API | `configuration_required` | Requires linked Business Account + HTTPS media URL. |
| TikTok | Content Posting API v2 | `configuration_required` | Requires TikTok Developer App review. |
| YouTube | YouTube Data API v3 | `configuration_required` | Requires Google Cloud OAuth verification & scopes. |
| Zalo OA | Zalo OA API v3 | `configuration_required` | Requires verified OA + App Secret + access token. |

## Data Migration
- Backward-compatible schema hydration in `server/autonomousRuntime.ts` (`schemaVersion: 2`) automatically upgrades legacy runtime snapshots in place without wiping data.
- No destructive Firestore migrations or resets are performed.

## Known Limitations
- Serverless environments (Vercel) cannot persist `data/socialflow-runtime.json` across cold starts (`persistence.backend = "memory-ephemeral"`).
- Official OAuth flows & App Review tokens for Meta/TikTok/YouTube/Zalo OA are not provisioned here.
- Browser E2E (Playwright) and Firebase Emulator tests were not run in this environment (no emulator/Playwright installed).
- Three frontend vendor chunks remain >500 kB (`vendor-pdf`, `vendor-firebase`, `vendor-charts`) due to third-party library sizes; main app bundle is `446.50 kB`.
