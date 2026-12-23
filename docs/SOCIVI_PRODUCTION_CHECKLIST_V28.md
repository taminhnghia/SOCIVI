# SOCIVI V2.8.0-rc.1 — Production Readiness Checklist

## Verified Gates
- [x] `package.json` and `SOCIVI_BRAND.version` aligned to `2.8.0-rc.1`.
- [x] `xlsx` removed; replaced with `exceljs` + `fflate` + RFC-4180 CSV parser.
- [x] `bun.lock` regenerated with Bun `1.4.5`; `bun install --frozen-lockfile --dry-run` passes.
- [x] `bun audit --audit-level=high`: **0 vulnerabilities** (918 packages checked, 4 below `--audit-level=high`).
- [x] `npm run security:scan`: **251 files checked, 0 critical findings**.
- [x] `npm run test:all`: **104/104 PASS across 15 suites** (`0` fail, `0` skipped).
- [x] `compile_applet` (`vite build`) and `lint_applet` (`eslint firestore.rules && tsc --noEmit`) pass.
- [x] `billingEnabled=false` enforced across routes, plans, and pilot endpoints.
- [x] All 4 V2.8 UI panels wired into `SociviOsHub.tsx` (`integrations`, `content`, `ai-studio`, `workflows`/`templates`).
- [x] All 10 V2.8 documents created under `/docs/SOCIVI_*_V28.md`.

## Pending External Configuration / CI Gates
- [ ] Run `npm run test:emulator` in GitHub Actions with Temurin Java 21 + `firebase-tools@14.3.1` (`BLOCKED` locally due to no Java runtime).
- [ ] Provision `SOCIVI_TOKEN_ENCRYPTION_KEY` (32+ byte secret) in Vercel / production environment (`CONFIGURATION_REQUIRED`).
- [ ] Register & complete app review for Meta/Facebook, Instagram, TikTok, YouTube, LinkedIn, Threads, X OAuth apps (`CONFIGURATION_REQUIRED`).
- [ ] Configure server-side `GEMINI_API_KEY` for live `GEMINI_LIVE` draft generation (otherwise explicitly operates in `LOCAL_TEMPLATE_FALLBACK`).
- [ ] Configure durable cloud object storage bucket for Smart Media (`durableCloudStored: false` until wired).
- [ ] Configure `VERCEL_DEPLOY_HOOK_URL` and `CRON_SECRET` / `SOCIVI_SCHEDULER_URL` GitHub secrets for automated promotion and external scheduler ticks.
- [ ] Verify official ROAR Coffee schedule dataset before toggling `officialScheduleLoaded` from `false`.
