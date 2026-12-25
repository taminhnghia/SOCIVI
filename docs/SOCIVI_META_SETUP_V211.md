# SOCIVI Meta Graph API Setup — V2.11.0-rc.1 (MP132 & MP138)

## 1. Create / Configure Meta App

1. Open Meta for Developers and create or select the Business App for SOCIVI.
2. Add **Facebook Login** and **Webhooks** products.
3. Configure Valid OAuth Redirect URIs to match `META_REDIRECT_URI` (for example: `https://socivi.vercel.app/api/socivi/v211/meta/callback`).
4. Set environment variables on the server (never in browser env vars):
   - `FACEBOOK_APP_ID`
   - `FACEBOOK_APP_SECRET`
   - `META_REDIRECT_URI`
   - `META_GRAPH_API_VERSION=v21.0` (optional override)
   - `INBOX_WEBHOOK_VERIFY_TOKEN`

## 2. Required vs Optional Scopes

- **Required for live Facebook Pages publishing**:
  - `pages_show_list`
  - `pages_read_engagement`
  - `pages_manage_posts`
- **Optional (enabled after Meta App Review)**:
  - `read_insights` (for `GET /api/socivi/v211/analytics/facebook/:accountId`)
  - `pages_messaging` (for inbox webhooks)
  - `instagram_basic`, `instagram_content_publish`

## 3. OAuth Exchange & Page Verification Flow

1. Verify config status (zero secrets exposed): `GET /api/socivi/v211/meta/config`.
2. Authenticated workspace admin/publisher calls `POST /api/socivi/v211/meta/oauth/exchange` with `{ code, redirectUri }`.
   - Server exchanges code, inspects `/me/permissions`, and discovers Pages via `/me/accounts`.
3. Admin assigns the selected Page via `POST /api/socivi/v211/meta/pages/assign` with `{ brandId, pageId, pageName, pageAccessToken, grantedScopes }`.
   - Server verifies the Page token directly against `/{pageId}?fields=id,name` before encrypting it with AES-256-GCM and returning a token-free account summary.

## 4. Webhook Subscription

1. Callback URL: `https://socivi.vercel.app/api/socivi/v211/webhooks/meta` (GET verification challenge on `/api/socivi/v210/inbox/webhook` with `hub.verify_token` matching `INBOX_WEBHOOK_VERIFY_TOKEN`).
2. Every POST event is validated against `X-Hub-Signature-256` using the exact raw UTF-8 request body preserved by `express.json`'s `verify` hook and `FACEBOOK_APP_SECRET`.
3. Duplicate deliveries are deduplicated idempotently per workspace and `eventId`.
