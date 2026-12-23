# SOCIVI Production Readiness Checklist — V2.9.0-rc.1

Use this checklist before enabling live external publishing for any workspace.

## A. Code & Automated Gates (Verified)
- [x] `bun install --frozen-lockfile --dry-run` passes (28ms)
- [x] `bun audit --audit-level=high` reports 0 vulnerabilities
- [x] `npm run security:scan` passes (256 files, 0 critical findings)
- [x] `npm run test:all` passes **111/111** across 16 suites
- [x] `vite build` succeeds
- [x] `eslint firestore.rules && tsc --noEmit` succeeds with 0 errors
- [x] `billingEnabled=false` enforced across API, UI, and pilot views
- [x] Version bumped consistently to `2.9.0-rc.1`

## B. External Infrastructure Required Before Go-Live (`CONFIGURATION_REQUIRED` / `BLOCKED`)
- [ ] Run `npm run test:emulator` in GitHub Actions CI (Java 21) and confirm green (`BLOCKED` locally)
- [ ] Configure Firebase Admin ADC / service account for Firestore DB `ai-studio-71000a06-0271-4576-b40e-285fb49b3f03`
- [ ] Deploy `firestore.rules` and the 5 composite indexes from `firestore.indexes.json`
- [ ] Set `SOCIVI_STRICT_PROD_PERSISTENCE=true` once Firestore is active
- [ ] Set strong `SOCIVI_TOKEN_ENCRYPTION_KEY`, `SOCIVI_TOKEN_ENCRYPTION_KEY_ID`, `INBOX_WEBHOOK_SECRET`, and `CRON_SECRET`
- [ ] Configure cloud object storage (R2/S3 or Firebase Storage bucket) so media reports `durableCloudStored: true`
- [ ] Configure `GEMINI_API_KEY` (and optional `GEMINI_MODEL`) for live server-side AI generation
- [ ] Complete social provider OAuth app credentials & platform app review (Meta/Threads/LinkedIn/X/YouTube/TikTok)
- [ ] Connect official ROAR Coffee content calendar (currently `officialScheduleLoaded: false`)
