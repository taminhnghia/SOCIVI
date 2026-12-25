# SOCIVI Live Pilot Guide — V2.11.0-rc.1 (ROAR Coffee & NEXO)

## Pilot Scope & Guardrails

- **Workspaces**:
  - ROAR Coffee (`roar-coffee-pilot`) — 8 content streams
  - NEXO Ecosystem (`nexo-pilot`) — isolated workspace
- **Non-negotiable Safety Rules**:
  - Demo/seed/sample content is **strictly blocked** from live publishing (`DEMO_CONTENT_BLOCKED`).
  - Official ROAR Coffee and NEXO schedules are **not** loaded by default.
  - Human approval (`approvalStatus === "approved"`) and verified provider Page assignment (`verifiedByProvider === true`) are mandatory before every live publish.
  - `billingEnabled = false`.

## Step-by-Step First Live Pilot Publish

1. Configure Meta App credentials and verify `GET /api/socivi/v211/meta/config` shows `configured: true`.
2. Connect and verify the real target Facebook Page via `POST /api/socivi/v211/meta/oauth/exchange` and `POST /api/socivi/v211/meta/pages/assign`.
3. Import official pilot content via ExcelJS preview/validate/commit (never tag production content with `demo`, `seed`, or `sample`).
4. Verify cloud media assets via `POST /api/socivi/v211/media/tickets/:ticketId/verify` so `durableCloudStored: true` is confirmed server-side.
5. Have an authorized reviewer approve **one** test post.
6. Confirm the emergency kill switch is inactive (`GET /api/socivi/v210/controls/kill-switch`).
7. Schedule the post via `POST /api/socivi/v210/publish/schedule`.
8. Allow the authenticated scheduler tick (`POST /api/socivi/v210/worker/tick`) to execute through `createCanonicalProviderPublisher`.
9. Confirm `permalink_url` on the live Facebook Page and check split health (`GET /api/socivi/v211/health/split`) shows `providerPublishingHealth.status === "VERIFIED_LIVE"`.
