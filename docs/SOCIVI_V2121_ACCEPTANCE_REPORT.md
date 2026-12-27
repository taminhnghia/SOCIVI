# SOCIVI V2.12.1 RC — Customer Zero Hardening Acceptance Report (MP181–MP185)

- **Version:** `2.12.1-rc.1` (baseline `2.12.0-rc.1`)
- **Date:** 2026-12-27
- **Default UI:** Classic V1 (`/`) | **Redesigned Workspace:** `/v2`
- **Billing Flag:** `billingEnabled = false`
- **Auto Live Publishing:** `SOCIVI_AUTO_LIVE_PUBLISH = false`

## 1. Delivered Scope (MP181–MP185)

| Module | Status | Notes |
|---|---|---|
| **MP181 — Customer Zero Security** | `IMPLEMENTED_AND_TESTED` | Real Bearer auth (`allowPreviewWhenAuthOptional: false`), explicit Owner/Admin/Manager RBAC on all mutating & sensitive read routes, `verifySameOriginMutation` kept strictly as CSRF defense-in-depth (never auth), replay nonce guard (`409 REPLAY_DETECTED`), cross-workspace denial (`403 CROSS_WORKSPACE_DENIED`), quota/metrics tamper guards, secret-redacted immutable audit trail (`GET /api/socivi/customer-zero/audit`). |
| **MP182 — 15-Step Customer Zero Workflow** | `IMPLEMENTED_AND_TESTED` | Full 15-step persisted rollout tracker (`GET /workflow`, `POST /workflow/steps/:stepId`, `POST /workflow/reset`) recording status, timestamp, actor id/email/role, verification result, error summary, and evidence reference; rendered in the collapsed Admin Advanced panel of `V2CustomerZeroHub.tsx`. |
| **MP183 — Durable Storage & Cold-Start Report** | `IMPLEMENTED_AND_TESTED` / `CONFIGURATION_REQUIRED` (live cloud) | `GET /api/socivi/customer-zero/readiness/durability` reports Firestore status, cloud media adapters, queue/DLQ/idempotency counts, scheduler heartbeat, backup/rollback snapshots, and zero reliance on Vercel `/tmp`. |
| **MP184 — 8-Platform Matrix** | `IMPLEMENTED_AND_TESTED` / `CONFIGURATION_REQUIRED` (live OAuth) | Covers `facebook_pages`, `instagram_professional`, `tiktok`, `youtube`, `zalo_oa`, `linkedin_org`, `threads`, and `x_twitter` plus Google Sheets/Drive status. Marks `CONNECTED` strictly only when server credentials AND a verified non-expired account record exist in store; `VERIFIED_LIVE` requires recorded live readback. |
| **MP185 — Release Sync & Evidence** | `COMPLETE` (local sandbox) | Version bumped across 27 code/test files to `2.12.1-rc.1`; synced `README.md`, `CHANGELOG.md`, `docs/GO_LIVE_READINESS.md`, `docs/PRODUCTION_SETUP_HANDBOOK.md`; added `tests/customer-zero-mp181.test.ts` (`test:mp181`). |

## 2. Key Changed Files
- `server/services/customerZeroService.ts`
- `server/routes/customerZeroRoutes.ts`
- `src/utils/rbacAuth.ts`
- `src/v2/components/V2CustomerZeroHub.tsx`
- `tests/customer-zero-mp181.test.ts`
- `package.json`, `README.md`, `CHANGELOG.md`, `docs/GO_LIVE_READINESS.md`, `docs/PRODUCTION_SETUP_HANDBOOK.md`, `docs/SOCIVI_V2121_ACCEPTANCE_REPORT.md`
- Version string sync (`2.12.0-rc.1` → `2.12.1-rc.1`) across `src/config/brand.ts`, `server.ts`, `server/routes/*`, `server/services/*`, `src/v2/views/*`, `src/components/*`, `src/App.tsx`, and `tests/*`.

## 3. Verified Local Checks
- **Production Build (`vite build`):** PASS
- **Lint & Typecheck (`eslint firestore.rules && tsc --noEmit`):** PASS
- **Security Scan (`npm run security:scan`):** PASS (`285 files`, `0 critical findings`)
- **Automated Tests (`npm run test:all`):** PASS (`23/23 suites`, `152/152 tests`, including `test:cz` 6/6 and `test:mp181` 4/4)

## 4. Configuration Required Before Live Production
- `FIREBASE_ADMIN_ENABLED=true` + Admin ADC credentials + `SOCIVI_STRICT_PROD_PERSISTENCE=true`
- Cloud media storage bucket (`FIREBASE_STORAGE_BUCKET` or Cloudflare R2 / S3 credentials)
- Meta OAuth App (`FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `META_REDIRECT_URI`) + minimal Page scopes + canonical Page ID check
- Google OAuth App (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`)
- Optional additional channel OAuth credentials (TikTok, YouTube, Zalo OA, LinkedIn, Threads, X)
- `REQUIRE_BACKEND_AUTH=true`, `CRON_SECRET`, `INBOUND_WEBHOOK_SECRET`, `SOCIVI_TOKEN_ENCRYPTION_KEY`, `SOCIVI_WORKER_SECRET`

## 5. Honest Sandbox Limitations
- **Git / GitHub / Vercel:** This sandbox has no `.git` repository or remote credentials — no commit SHA, remote push, PR, or Vercel deployment was performed.
- **Firestore Emulator (`test:emulator`):** Java runtime is unavailable in this environment (`JAVA_MISSING`).
- **Live External APIs:** No live Meta/Google/TikTok/YouTube/Zalo/LinkedIn/Threads/X posts were sent.
- **Visual Screenshots:** No headless browser screenshot capture was run.
