# SOCIVI V2.4 Operational Workflows

## Daily Command Center Flow
1. Select time window (`today | week | month`) on Home Command Center powered by `/api/socivi/v24/command-center/summary`.
2. Jump directly via the **Daily Workbench** strip: Create, Approvals, Manual Publish, Data Health, or 15 Pilot Brands.

## Maker-Checker Approval Flow (MP37)
1. Creator submits approval request (`POST /api/socivi/v24/approvals/request`) with `contentVersion` and `makerCheckerRequired: true`.
2. Self-approval by requester is rejected with `409 MAKER_CHECKER_VIOLATION`.
3. Content version drift triggers `409 REAPPROVAL_REQUIRED` and appends `reapproval_triggered` to history.
4. Distinct reviewer decides singly or in bulk (`POST /api/socivi/v24/approvals/bulk-decide`) returning per-item partial success results.

## Manual Publishing Flow (MP36)
1. Copy caption/hashtags or download TXT package (`POST /api/socivi/v24/publishing/manual-package`).
2. Post manually to target social channel.
3. Log optional `http/https` URL via `POST /api/socivi/v24/publishing/manual-confirm`.
4. Confirmation records `MANUAL_REPORTED` for that single destination only and blocks duplicate confirmation (`409`).
