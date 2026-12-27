# SOCIVI V2.13.0-rc.1 — Production Integration & Go Live Report (MP186–MP192)

- **Version:** `2.13.0-rc.1` (baseline `2.12.1-rc.1`)
- **Date:** 2026-12-27
- **Default UI:** Classic V1 (`/`) — preserved; Redesigned UI at `/v2` on shared backend/data
- **Financial & Safety Flags:** `billingEnabled = false`, `SOCIVI_AUTO_LIVE_PUBLISH = false`

## 1. Completed Scope (MP186–MP192)

| Milestone | Status | Summary |
| :--- | :--- | :--- |
| **MP186 — Production Infrastructure** | `IMPLEMENTED` | Preserved existing Firebase/Firestore; added `/api/socivi/customer-zero/media/adapters`, `/media/upload-url`, and `/media/confirm-upload` requiring SHA-256, workspace object prefix isolation, and durable cloud adapters (`cloudflare_r2`, `s3_compatible`, `firebase_storage`). Local disk forbidden for production media; reports honest `CONFIGURATION_REQUIRED` when unset. |
| **MP187 — Google Workspace Integration** | `IMPLEMENTED` | Added durable OAuth PKCE/state/nonce sessions (`oauthSessions`), versioned encrypted token vault (`encryptedCredentials`), refresh flow (`POST /google/oauth/refresh`), auto-refresh token lookup, and `upsertSheetRowByContentCode` (`GET` + `PUT` matched by unique `contentCode`, eliminating duplicate `:append`). Write-back-only retry never reposts (`repostedCount: 0`). |
| **MP188 — Security & Reliability** | `IMPLEMENTED` | Rewrote `consumeRenderQuotaAttempt` to use `store.transact` with exact `Asia/Ho_Chi_Minh` midnight reset (`17:00:00.000Z`). Replaced client-flag trust in `/publish/preflight` with `evaluateServerAuthoritativePreflight`. Added `verifyWorkspaceBackupAndRestore` (`POST /backup/verify`) validating record parity, secret redaction, and cross-tenant denial. Added workspace guards & RBAC to legacy `sociviRoutes.ts` endpoints including `/scheduler/pause` and `/scheduler/resume`. |
| **MP189 — Social Publishing Matrix** | `IMPLEMENTED` | Honest 8-platform matrix (`facebook_pages`, `instagram_professional`, `tiktok`, `youtube`, `zalo_oa`, `linkedin_org`, `threads`, `x_twitter`) reporting `CONNECTED` / `VERIFIED_LIVE` strictly only with server credentials + verified account record. |
| **MP190 — ROAR Customer Zero Hub** | `IMPLEMENTED` | Added `GET /roar/summary` and `POST /roar/batch` (default `dryRun: true`) enforcing 2–5 posts/day, 2–3 videos/day, VI–EN bilingual checks, `4:5 -> 1:1 -> 1:1` image rule, CIP version, Mr. Dot render quota status, and kill switch. |
| **MP191 — Dual UI Polish** | `IMPLEMENTED` | Surfaced real Google OAuth status, direct cloud upload readiness, Backup/Restore verification, and ROAR batch dry-run inside `V2CustomerZeroHub.tsx` Admin Advanced panel. Zero fake buttons or false success banners. |
| **MP192 — Release & Readiness** | `IMPLEMENTED` | Added standardized `GET /api/ready` (`503 configuration_required` when cloud/OAuth integrations are unset), synced version `2.13.0-rc.1`, deduplicated `.env.example`, updated `README.md` / `CHANGELOG.md`, and added `tests/socivi-v213.test.ts` (`test:v213`). |

## 2. Configuration Required for Live Go-Live

- **Cloud Media Storage (pick one):** `CLOUDFLARE_R2_*` OR `S3_*` OR `FIREBASE_STORAGE_BUCKET` (no auto-enable of paid services).
- **Google Workspace OAuth:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (plus `SOCIVI_TOKEN_ENCRYPTION_KEY` for persistent server-side encryption key).
- **Meta / Social OAuth:** `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `META_REDIRECT_URI` (and optional `TIKTOK_*`, `ZALO_*`, `LINKEDIN_*`, `THREADS_*`, `X_*` keys).
- **Production Auth / Ops:** `REQUIRE_BACKEND_AUTH=true`, `CRON_SECRET`, `INBOUND_WEBHOOK_SECRET`, `SOCIVI_AUTO_LIVE_PUBLISH=false` (keep `false` until pilot test post is visually verified).

## 3. Honest Sandbox & Verification Limits

- No `.git` remote / GitHub credentials exist in this sandbox: **no commit SHA, push, PR, GitHub Actions run, or Vercel production deploy is claimed**.
- Java 11+ is unavailable in this sandbox: `npm run test:emulator` is **not executed** (`JAVA_MISSING`).
- Live external OAuth/publishing calls against Google/Meta/TikTok APIs were **not executed** due to absent live credentials.
- All automated verification uses real server code, HTTP handlers, isolated stores, and deterministic mocked provider fetch layers.

## 4. Minimal One-Time Actions for TIM Before Live Pilot

1. Configure one durable cloud storage bucket (`R2` / `S3` / `Firebase Storage`) and set `SOCIVI_TOKEN_ENCRYPTION_KEY` in production environment variables.
2. Add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, and complete Google OAuth once in the workspace.
3. Add `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `META_REDIRECT_URI`, connect the official test Page, and verify its canonical Page ID.
4. Confirm `GET /api/ready` returns `200`, run a `dry-run` batch in Customer Zero Hub, visually inspect 1 pilot post (`4:5 -> 1:1 -> 1:1`), then decide whether to enable live publishing.
