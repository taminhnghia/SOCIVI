# SOCIVI Production Checklist (Updated for V2.3.0-rc.1)

- [x] `package.json` renamed to `socivi` and bumped to `2.3.0-rc.1`
- [x] Production Vite build & TypeScript/ESLint checks passing
- [x] 69/69 automated unit, integration, smoke & E2E tests passing
- [x] `billingEnabled: false` across all plan blueprints
- [x] Manual Publish Assistant clearly separated from provider-verified publishing
- [x] Non-destructive V2.2 → V2.3 lifecycle mapping & repository sync endpoint available
- [ ] Configure `REQUIRE_BACKEND_AUTH=true` in production
- [ ] Configure Firebase Admin service account / durable Firestore backend for LIVE publishing
- [ ] Configure `CRON_SECRET` and external scheduler/worker (Vercel daily cron alone does not guarantee minute-level timing)
- [ ] Configure S3 / R2 / GCS signed object storage before enabling live binary media uploads
- [ ] Configure official OAuth credentials for Meta, TikTok, YouTube, LinkedIn, Zalo OA
- [ ] Run `npm run test:emulator` in CI with Java 11+
- [ ] Execute rollback check against baseline commit `0565bbf0850284bd017ed92cd3b9d318f6a72b29`
