# SOCIVI Production Checklist — V2.10.0-rc.1

## Verified in Code & Automated Tests
- [x] `bun install --frozen-lockfile --dry-run` PASS (`27.00ms`)
- [x] `bun audit --audit-level=high` PASS (0 vulnerabilities; 918 packages checked, 4 below high)
- [x] `npm run security:scan` PASS (260 files, 0 critical findings)
- [x] `npm run test:all` PASS (**117/117** across 17 suites)
- [x] `vite build` PASS
- [x] `eslint firestore.rules && tsc --noEmit` PASS (0 errors)
- [x] Trust boundaries hardened (worker auth, replay guard, forged claims rejected, server-enforced approval/verified account)
- [x] Live publishing kill switch & 11-check readiness dashboard implemented
- [x] `billingEnabled=false` preserved everywhere
- [x] Version bumped to `2.10.0-rc.1`

## Remaining Operational / External Items
- [ ] Run `npm run test:emulator` in GitHub Actions CI (`BLOCKED` locally — `JAVA_MISSING`)
- [ ] Provision production Firestore Admin ADC & deploy `firestore.rules` + `firestore.indexes.json`
- [ ] Set `SOCIVI_STRICT_PROD_PERSISTENCE=true` after Firestore activation
- [ ] Set `SOCIVI_WORKER_SECRET`, `SOCIVI_TOKEN_ENCRYPTION_KEY`, `INBOX_WEBHOOK_SECRET`, `INBOX_WEBHOOK_VERIFY_TOKEN`, `CRON_SECRET`
- [ ] Configure `FIREBASE_STORAGE_BUCKET` (or R2/S3) for verified cloud media storage
- [ ] Configure `GEMINI_API_KEY` for live AI content generation
- [ ] Complete Facebook Pages (P1) OAuth credentials & App Review for first live pilot test
- [ ] Load official approved ROAR Coffee & NEXO master schedules
- [ ] Verify first live scheduler heartbeat in Vercel / GitHub Actions runtime
