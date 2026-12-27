# SOCIVI — Unified AI Social & Content Operating System

**Version:** `2.13.0-rc.1` (Production Integration & Go Live — MP186–MP192)
**Baseline:** `2.12.1-rc.1` (Customer Zero Hardening — MP181–MP185)
**Deployment:** https://socivi.vercel.app/
**Repository:** https://github.com/taminhnghia/SOCIVI.git
**Tagline:** *One Platform. Infinite Possibilities.* — *Create. Automate. Publish. Convert.* / *Sáng tạo. Tự động hóa. Lan tỏa. Chuyển đổi.*

## Operating Principles
- **Dual UI Architecture:** Classic V1 remains default at `/`; redesigned Social Workspace runs isolated at `/v2` on shared auth, DB, API, and publishing queues.
- **Flat Brand Identity:** Navy `#101C35`, Teal `#2DD4BF`, Indigo `#6366F1`, Light `#F8FAFC` (zero unnecessary gradients).
- **Honest Operating Modes:** Explicit separation of `DEMO`, `MANUAL`, `CONNECTED`, `VERIFIED_LIVE`, and `CONFIGURATION_REQUIRED`.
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

## V2.13.0-rc.1 Highlights (MP186–MP192)
- **MP186 — Production Infrastructure:** Direct cloud media upload URL & confirmation routes (`/api/socivi/customer-zero/media/*`) enforcing SHA-256, workspace prefix isolation, and durable adapter check (local disk forbidden for prod media; returns honest `CONFIGURATION_REQUIRED` when unset).
- **MP187 — Google Workspace Integration:** Durable OAuth PKCE/state/nonce sessions (`oauthSessions`), versioned encrypted token vault (`encryptedCredentials`), token refresh (`POST /google/oauth/refresh`), and exact row upsert by unique `contentCode` (`upsertSheetRowByContentCode`, replacing duplicate `:append`). Write-back-only retry never reposts.
- **MP188 — Security & Reliability:** Atomic transactional daily render quota (`store.transact`, max 150/day incl. retries, reset `00:00 Asia/Ho_Chi_Minh` = `17:00:00.000Z`), server-authoritative preflight (`evaluateServerAuthoritativePreflight` ignoring client flags), isolated backup/restore parity & secret-redaction verification (`POST /backup/verify`), and workspace/RBAC hardening on legacy `sociviRoutes.ts`.
- **MP189–MP190 — Honest 8-Platform Matrix & ROAR Customer Zero Hub:** Strict connected/live checks across 8 platforms plus ROAR summary & batch dry-run APIs (`/roar/summary`, `/roar/batch` enforcing 2–5 posts/day, 2–3 videos/day, VI–EN bilingual, `4:5 -> 1:1 -> 1:1`, Mr. Dot quota, kill switch).
- **MP191–MP192 — Standardized Readiness & Release Sync:** Added `GET /api/ready` (returns `503 configuration_required` honestly until required cloud/OAuth integrations are set), updated V2 Customer Zero Admin controls, synced version to `2.13.0-rc.1`, and added `tests/socivi-v213.test.ts`.

## Verification & Documentation
- See `docs/SOCIVI_V213_RELEASE_REPORT.md`, `docs/SOCIVI_V2121_ACCEPTANCE_REPORT.md`, `docs/GO_LIVE_READINESS.md`, and `docs/PRODUCTION_SETUP_HANDBOOK.md`.
- `test:emulator` requires Java 11+ (unavailable in this sandbox environment).

