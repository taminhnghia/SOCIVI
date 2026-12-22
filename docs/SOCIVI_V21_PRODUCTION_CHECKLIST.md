# SOCIVI V2.1 — Production Readiness Checklist

- [x] Version bumped to `2.1.0-rc.1` across `package.json`, `src/config/brand.ts`, `server.ts`, routers, and UI footers.
- [x] Strict server-side workspace guard (`workspaceGuard.ts`) applied to `/api/socivi/*`, `/api/platform/*`, and `/api/v13/*`.
- [x] `CRON_SECRET` and HMAC webhook verification enforced securely.
- [x] `WorkspacePlatformStore` upgraded to `schemaVersion: 2` with backup/restore & secret redaction.
- [x] Honest scheduler health disclosure (`ready24x7: false` on daily Vercel cron) and optional `.github/workflows/socivi-scheduler.yml`.
- [x] Paid media storage adapters disabled by default (`billingEnabled: false` across all 6 SaaS plans).
- [x] ROAR Coffee & NEXO Pilot isolated in `roar-coffee-pilot` (`DEMO` mode, 9 series, 9 codes, `4:5 / 1:1 / 1:1` image ratios).
- [x] Automated tests passing: `59/59 PASS` (`test:v21`, `test:socivi`, `test:mp02`, `test`, `test:v13`, `test:integration`, `test:smoke`, `test:e2e`).
- [ ] Run `npm run test:emulator` in a Java 11+ CI/local environment to validate `firestore.rules`.
- [ ] Set `REQUIRE_BACKEND_AUTH=true`, `REQUIRE_CRON_SECRET=true`, `CRON_SECRET`, and `INBOUND_WEBHOOK_SECRET` in Vercel production env vars.
- [ ] Enable server-side Firebase Admin Firestore credentials for durable serverless queue persistence.
- [ ] Configure official OAuth app credentials for each social channel before enabling `LIVE` publishing mode.
- [ ] Configure a durable media storage adapter (Firebase Storage / Cloudflare R2 / S3) before uploading production media binaries.
