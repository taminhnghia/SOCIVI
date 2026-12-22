# SocialFlow V1.2 — Setup & Deployment Guides

## Local Setup
1. Install Node.js 22.x and run `npm ci`.
2. Copy `.env.example` to `.env` and fill only the keys you need (never commit real secrets).
3. Run `npm run dev` to start Express + Vite on port 3000.
4. Run verification checks: `npm run typecheck && npm run lint && npm run test && npm run build`.

## Environment Variables
- `GEMINI_API_KEY`: Optional server-side key for Gemini AI endpoints.
- `CRON_SECRET` & `REQUIRE_CRON_SECRET=true`: Bearer secret for `GET /api/automation/cron/tick`.
- `INBOUND_WEBHOOK_SECRET` & `REQUIRE_WEBHOOK_SECRET=true`: Shared `x-webhook-secret` header for inbound order, bank payment, and shipping webhooks.
- `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET`, `TIKTOK_CLIENT_KEY` / `TIKTOK_CLIENT_SECRET`, `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, `ZALO_APP_ID` / `ZALO_APP_SECRET`: Official social API credentials (optional).

## External Scheduler Setup
Vercel Hobby cron only runs once daily (`0 1 * * *`). For frequent execution on production:
- Configure an external scheduler (GitHub Actions, cron-job.org, or Cloud Scheduler) to call `GET https://<your-domain>/api/automation/cron/tick` every 1–5 minutes with header `Authorization: Bearer $CRON_SECRET`.
- Verify execution timestamps via `GET /api/system/health`.

## Deployment Checklist
- Do NOT deploy Firestore rules or production builds automatically without reviewing `docs/PRODUCTION_CHECKLIST.md`.
- On serverless hosts (Vercel), local file storage is ephemeral — attach a durable queue/database before running high-volume `live` automation.
- Set `REQUIRE_CRON_SECRET=true` and `REQUIRE_WEBHOOK_SECRET=true` in production.
- Default `executionMode` starts in `demo`; switch to `live` only after verifying webhooks and official social API credentials.
