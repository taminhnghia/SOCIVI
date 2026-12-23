# SOCIVI V2.5.0-rc.1 — Production Readiness Checklist

## Ready & Verified (DEMO / MANUAL Operation)
- [x] `npm run build` succeeds cleanly (Vite production bundle)
- [x] `npm run lint` (`eslint firestore.rules && tsc --noEmit`) passes cleanly
- [x] 12/12 runnable automated test suites pass (**81/81 PASS**)
- [x] `billingEnabled = false` invariant verified across all commercial plans
- [x] Aggregated `/api/socivi/v25/dashboard` replaces 14-request startup fan-out
- [x] Canonical 8+6 navigation preserves all legacy route deep links
- [x] Flat Light/Dark design tokens, focus rings, and reduced motion verified
- [x] Rate limiting and `resolveVerifiedWorkspace` enforced on `/api/socivi/v25/*`
- [x] Secret-stripping local draft backup export/import implemented
- [x] Honest `DEMO` / `MANUAL` / `LIVE` / `CONFIGURATION_REQUIRED` disclosures active

## Required Before Enabling LIVE Mode
- [ ] Provision durable Cloud Firestore Admin credentials on deployment target
- [ ] Configure signed object storage (R2/S3/GCS) for binary media uploads
- [ ] Configure OAuth apps & callback URLs for target social providers (Meta, TikTok, YouTube, LinkedIn, X, Threads)
- [ ] Add authorized production domains (e.g., `socivi.vercel.app`) to Firebase Auth Console
- [ ] Set `CRON_SECRET` for scheduled heartbeat/worker invocations on Vercel
- [ ] Run `npm run test:emulator` on a CI runner with Java 11+ installed
- [ ] Complete dry-run migration check via `POST /api/socivi/v24/migrations/dry-run`
- [ ] Review external API terms and operator maker-checker SOP before flipping any workspace to `LIVE`
