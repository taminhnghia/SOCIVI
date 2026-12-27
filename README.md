# SOCIVI — Unified AI Social & Content Operating System

**Version:** `2.12.1-rc.1` (Customer Zero Hardening — MP181–MP185)
**Baseline:** `2.12.0-rc.1` (Customer Zero Foundation — MP171–MP180)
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

## V2.12.1-rc.1 Highlights (MP181–MP185)
- **MP181 — Customer Zero Security:** Real Bearer session auth (`allowPreviewWhenAuthOptional: false`), Owner/Admin/Manager RBAC matrix, replay nonce protection (`409 REPLAY_DETECTED`), cross-workspace denial (`403 CROSS_WORKSPACE_DENIED`), tamper-resistant quota & metrics endpoints, and secret-redacted immutable audit logs (`GET /api/socivi/customer-zero/audit`).
- **MP182 — 15-Step Customer Zero Workflow:** Tracked operational workflow from workspace/brand/CIP selection through incident recovery (`GET /workflow`, `POST /workflow/steps/:stepId`, `POST /workflow/reset`), storing status, timestamp, actor, verification result, and evidence reference.
- **MP183 — Durable Storage & Cold-Start Report:** Honest runtime report (`GET /readiness/durability`) covering Firestore durability, cloud media storage adapters, queue/DLQ/idempotency counts, scheduler heartbeat, backup/rollback snapshots, and zero reliance on Vercel `/tmp`.
- **MP184 — 8-Platform Verified Matrix:** Expands platform hub registry to all 8 channels (`facebook_pages`, `instagram_professional`, `tiktok`, `youtube`, `zalo_oa`, `linkedin_org`, `threads`, `x_twitter`) plus Google Sheets/Drive status; reports `CONNECTED` only when server credentials AND a verified non-expired account record exist.
- **MP185 — Release Sync & Acceptance Evidence:** Version synced to `2.12.1-rc.1`, updated `GO_LIVE_READINESS.md` & `PRODUCTION_SETUP_HANDBOOK.md`, and added `docs/SOCIVI_V2121_ACCEPTANCE_REPORT.md`.

## Verification & Documentation
- See `docs/SOCIVI_V2121_ACCEPTANCE_REPORT.md`, `docs/GO_LIVE_READINESS.md`, and `docs/PRODUCTION_SETUP_HANDBOOK.md`.
- `test:emulator` requires Java 11+ (unavailable in this sandbox environment).

