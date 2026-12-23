# SOCIVI V2.4 Production Readiness Checklist

- [x] `billingEnabled = false` enforced globally
- [x] Flat brand identity (`#101C35`, `#2DD4BF`, `#6366F1`, `#F8FAFC`) with zero gradients
- [x] Bilingual VI/EN localization preserved
- [x] Legacy routes (`/api/platform/*`, `/api/v13/*`, `/api/socivi/v23/*`) preserved
- [x] Volatile heartbeats and manual confirmations migrated to `defaultV24OperationalStore`
- [x] Workspace guards and rate limits applied to seed/migrate/heartbeat routes
- [x] 11/11 runnable automated test suites passing (75/75 PASS)
- [ ] Configure production Firestore credentials (`durable: true`) before LIVE publishing
- [ ] Set `REQUIRE_BACKEND_AUTH=true` and `CRON_SECRET` on deployment environment
- [ ] Run `npm run test:emulator` in a Java 11+ CI runner
- [ ] Configure official OAuth tokens for target social channels before switching from `MANUAL` to `LIVE`
