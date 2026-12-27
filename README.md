# SOCIVI — Unified AI Social & Content Operating System

**Version:** `2.13.1` (Production Final Patch)
**Baseline:** `2.13.0-rc.1` (Production Integration & Go Live — MP186–MP192)
**Deployment:** https://socivi.vercel.app/
**Repository:** https://github.com/taminhnghia/SOCIVI.git
**Tagline:** *One Platform. Infinite Possibilities.* — *Create. Automate. Publish. Convert.* / *Sáng tạo. Tự động hóa. Lan tỏa. Chuyển đổi.*

## Operating Principles
- **Dual UI Architecture:** Classic V1 remains default at `/`; redesigned Social Workspace runs isolated at `/v2` on shared auth, DB, API, and publishing queues.
- **Flat Brand Identity:** Navy `#101C35`, Teal `#2DD4BF`, Indigo `#6366F1`, Light `#F8FAFC` (zero unnecessary gradients).
- **Honest Operating Modes:** Explicit separation of `DEMO`, `MANUAL`, `CONFIGURED`, `CONNECTED`, `VERIFIED_LIVE`, and `CONFIGURATION_REQUIRED`.
- **Zero Auto-Billing & Safe Live Publishing:** `billingEnabled = false` and `SOCIVI_AUTO_LIVE_PUBLISH = false` by default.
- **Fail-Closed Auth & Audit:** All `/api/socivi/customer-zero/*` mutations require verified Bearer authentication and Owner/Admin/Manager RBAC — same-origin checks are CSRF defense-in-depth only.
- **Bilingual UI:** Pure Vietnamese and pure English interfaces with mobile-first responsive layouts.

## Quick Start
```bash
npm install
npm run dev           # Express + Vite middleware on port 3000
npm run lint          # ESLint firestore.rules + tsc --noEmit
npm run security:scan # Static security & secret scan
npm run test:all      # Full automated regression suite
npm run build         # Production Vite build
```

## V2.13.1 Highlights (Production Final Patch)
- **Cloud `confirm-upload` Verification:** Removes trust in client `objectVerifiedOnRemote` flags; verifies actual remote object via SigV4 `HEAD`/`GET` (R2/S3) or GCS metadata + `alt=media` readback (Firebase Storage), checking magic-byte MIME, size, and SHA-256 before persisting verified `mediaMetadata` in `defaultV29Store`.
- **Legacy Media & OAuth Unification + Local Disk Block:** Routes `/api/socivi/media-storage/*` onto the shared durable cloud adapter and `/api/socivi/v212/oauth/*` onto durable transactional `oauthSessions`. Blocks local disk writes in `sociviV212Service.ts` whenever `NODE_ENV=production`, `VERCEL`, or `SOCIVI_STRICT_PROD_PERSISTENCE=true`.
- **Hardened Google Sheets Writeback:** Adds per-sheet+tab concurrency locking, duplicate `contentCode` detection (fail-closed without overwriting wrong row), strict A1 range/column bounds validation, and explicit `ALLOWED_SHEET_WRITEBACK_FIELDS` projection so captions/schedules/approvals cannot be overwritten on writeback retry.
- **Transactional ROAR Batch Scheduling:** Runs `batchApproveAndScheduleRoar` inside `store.transact("publishingJobs")`, enforces per-channel RBAC (`allowedChannelIds`), creates real durable idempotent jobs (`duplicateSkippedCount`), and updates content records strictly after commit succeeds.
- **Strict `/api/ready` & Real OAuth Callback:** Returns `200 READY` only when `REQUIRE_BACKEND_AUTH=true` and persistence, cloud storage, Google/Meta OAuth, and scheduler have verified live evidence (clearly distinguishing `CONFIGURED` vs `VERIFIED_LIVE`). Adds `validateOAuthRedirectUri` allowlist check and real `GET /api/socivi/customer-zero/google/oauth/callback` browser redirect handler with durable state->workspace lookup and zero token leakage.

## V2.13.0-rc.1 Highlights (MP186–MP192)
- **MP186–MP192:** Direct cloud upload URLs, durable Google OAuth token vault, atomic 150/day render quota (`00:00 Asia/Ho_Chi_Minh` = `17:00:00.000Z`), server-authoritative preflight, backup/restore parity verifier, 8-platform matrix, ROAR hub, and `tests/socivi-v213.test.ts`.

## Verification & Documentation
- See `docs/SOCIVI_V2131_RELEASE_REPORT.md`, `docs/SOCIVI_V213_RELEASE_REPORT.md`, `docs/SOCIVI_V2121_ACCEPTANCE_REPORT.md`, `docs/GO_LIVE_READINESS.md`, and `docs/PRODUCTION_SETUP_HANDBOOK.md`.
- `test:emulator` requires Java 11+ (unavailable in this sandbox environment).

