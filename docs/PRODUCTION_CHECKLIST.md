# SocialFlow V1.2 — Production Readiness Checklist

- [x] No fake `published` status when webhook/API is missing (`configuration_required` in `live`, `simulated` in `demo`).
- [x] No fabricated shipping tracking codes when carrier webhook is missing.
- [x] Static browser fallback router returns HTTP 503 honestly instead of fake delivery success.
- [x] Atomic lease claiming + expired lease recovery implemented for automation jobs.
- [x] Timeout / unknown outbound delivery pauses at `confirmation_pending` to prevent duplicate posting.
- [x] `Asia/Ho_Chi_Minh` timezone parsing avoids UTC 7-hour scheduling drift.
- [x] Bank payment (`bankRef`) and shipping status callback idempotency deduplication implemented.
- [x] Fail-closed `CRON_SECRET` / `INBOUND_WEBHOOK_SECRET` flags documented and verified.
- [x] Structured logs redact sensitive tokens, Bearer headers, and API keys.
- [x] `typecheck`, `lint` (`eslint firestore.rules`), `test` (14/14), and `build` PASS.
- [ ] Set `REQUIRE_CRON_SECRET=true`, `REQUIRE_WEBHOOK_SECRET=true`, and real secrets in production environment.
- [ ] Configure external cron scheduler (`GET /api/automation/cron/tick` every 1–5 min) — Vercel Hobby cron runs only once daily.
- [ ] Provision durable database/queue backing if deploying to ephemeral serverless hosts.
- [ ] Test & deploy updated `firestore.rules` with Firebase Emulator Suite before going live.
- [ ] Complete official App Review / OAuth setup for Meta, TikTok, YouTube, and Zalo OA before enabling live social publishing.
