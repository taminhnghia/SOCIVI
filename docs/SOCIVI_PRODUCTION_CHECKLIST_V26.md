# SOCIVI V2.6.0-rc.1 — Production Readiness Checklist

## Verified in V2.6.0-rc.1 (DEMO / MANUAL Ready)
- [x] CI workflow modernized to `SOCIVI V2.6 CI & Deployment Gate` (`.github/workflows/ci.yml`)
- [x] Reproducible install configured via `bun.lock` (`bun install --frozen-lockfile`)
- [x] Security & secret scanner passes (`npm run security:scan`: 243 files, 0 findings)
- [x] All 13 runnable automated test suites pass (**87/87 PASS**)
- [x] Java 21 Firebase Emulator job configured in CI ahead of `deploy-gate`
- [x] Production Vite build (`compile_applet`) and lint/typecheck (`lint_applet`) pass
- [x] `billingEnabled = false` verified across plans and automated scanner
- [x] Operations Control Center (10 real diagnostics) live inside Home & Settings
- [x] Universal Content Composer, Social Connection Center & AI Operations Assistant wired
- [x] Cross-workspace brand isolation verified (`403` on foreign brand/workspace)

## Required Before Switching Any Workspace to LIVE
- [ ] Configure durable Cloud Firestore Admin credentials & verify IAM permissions
- [ ] Configure `REQUIRE_DURABLE_QUEUE=true` and `REQUIRE_BACKEND_AUTH=true`
- [ ] Configure `CRON_SECRET` and `REQUIRE_CRON_SECRET=true` for scheduled ticks
- [ ] Configure cloud object storage (`CLOUDFLARE_R2_*`, `S3_*`, or `FIREBASE_STORAGE_BUCKET`)
- [ ] Configure official OAuth app credentials for target social networks
- [ ] Verify authorized production domain (`socivi.vercel.app`) in Firebase Auth Console
- [ ] Confirm GitHub Actions `firebase-emulator` job passes in CI
- [ ] Optionally set `GEMINI_API_KEY` on server for cloud LLM synthesis
