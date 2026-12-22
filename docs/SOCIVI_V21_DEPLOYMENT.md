# SOCIVI V2.1 — Vercel Deployment Guide (`https://socivi.vercel.app/`)

## Preserve Compatibility
- Keep existing deployment URL `https://socivi.vercel.app/` and legacy API paths (`/api/platform/*`, `/api/v13/*`).
- Primary V2.1 API alias: `/api/socivi/*`.

## Recommended Production Environment Variables
Set inside Vercel Project Settings → Environment Variables (do NOT commit secrets):
- `REQUIRE_BACKEND_AUTH=true`
- `REQUIRE_CRON_SECRET=true`
- `CRON_SECRET=<strong-random-secret>`
- `INBOUND_WEBHOOK_SECRET=<strong-random-hmac-secret>`
- `REQUIRE_WEBHOOK_SECRET=true`
- `DEFAULT_TIMEZONE=Asia/Ho_Chi_Minh`
- `FIREBASE_ADMIN_ENABLED=true` + `FIREBASE_PROJECT_ID=<your-project>` (when enabling durable Firestore on serverless)
- Optional paid storage adapters (leave blank unless you intend to activate them):
  - `FIREBASE_STORAGE_BUCKET`
  - `CLOUDFLARE_R2_ACCOUNT_ID`, `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`, `CLOUDFLARE_R2_BUCKET`
  - `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`

## Scheduler Configuration
- Default `vercel.json` runs `"0 1 * * *"` (once daily UTC / 08:00 `Asia/Ho_Chi_Minh`). The dashboard honestly marks `ready24x7: false`.
- To enable ~5-minute ticks via GitHub Actions, set repository secrets `SOCIVI_SCHEDULER_URL` (`https://socivi.vercel.app/api/platform/scheduler/tick`) and `CRON_SECRET` (matching Vercel). The workflow `.github/workflows/socivi-scheduler.yml` skips safely if either secret is missing.

## Rollback Plan
1. In Vercel Dashboard → Deployments, select the prior healthy `2.0.0-rc.1` deployment and click **Promote to Production**.
2. Export workspace backup via `GET /api/socivi/backup` before any major schema change.
3. No destructive database migration is performed; `WorkspacePlatformStore` automatically reads v1 snapshots and upgrades in memory to v2.
