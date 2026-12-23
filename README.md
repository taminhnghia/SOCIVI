# SOCIVI — Unified AI Social & Content Operating System

**Version:** `2.4.0-rc.1` (MP01–MP40)
**Deployment:** https://socivi.vercel.app/
**Repository:** https://github.com/taminhnghia/SOCIVI.git
**Tagline:** *One Platform. Infinite Possibilities.* — *Create. Automate. Publish. Convert.* / *Sáng tạo. Tự động hóa. Lan tỏa. Chuyển đổi.*

## Operating Principles
- **Flat Brand Identity:** Navy `#101C35`, Teal `#2DD4BF`, Indigo `#6366F1`, Light `#F8FAFC` (zero gradients).
- **Honest Operating Modes:** Explicit separation of `DEMO`, `MANUAL`, `LIVE`, and `CONFIGURATION_REQUIRED`.
- **Zero Auto-Billing:** `billingEnabled = false` across all commercial plan blueprints.
- **No Fabricated Results:** External connections, metrics, and uploads are never faked.
- **Bilingual UI:** Full Vietnamese and English localization.

## Quick Start
```bash
npm install
npm run dev        # Express + Vite middleware on port 3000
npm run lint       # ESLint firestore.rules + tsc --noEmit
npm run build      # Production Vite build
```

## V2.4.0-rc.1 Highlights (MP31–MP40)
- **Durable Operational Store (`server/persistence/v24OperationalStore.ts`):** Atomic temp-file + rename persistence for manual publishing confirmations, worker heartbeats, maker-checker approvals, campaign plans, brand knowledge, content factory batch history, and migration logs.
- **Data Health & Dry-Run Migrations (`/api/socivi/v24/data-health`, `/migrations/dry-run`):** Inspect authoritative backends, integrity warnings, and non-destructive v2 → v4 dry-run reports.
- **Smart Content Factory (`/api/socivi/v24/content-factory/import`):** Bounded 50-row batch importer with explicit `merge | update | skip | create_new` policies and batch rollback.
- **Manual Publishing Workbench (`/api/socivi/v24/publishing/*`):** Destination-scoped states (`READY_FOR_MANUAL`, `MANUAL_REPORTED`, `PROVIDER_VERIFIED`, `CONFIGURATION_REQUIRED`), TXT package export, and duplicate confirmation guard.
- **Approval Center (`/api/socivi/v24/approvals/*`):** Maker-checker separation, version-drift reapproval trigger, comments, and partial-success bulk actions.
- **Campaign Planner Pro (`/api/socivi/v24/campaigns/*`):** 7/30/90/365-day plans, duplication, and overlapping channel conflict detection.
- **15 TIM Ecosystem Pilot Templates (`/api/socivi/v24/ecosystem/pilots`):** All 15 templates pre-modeled as `DEMO_ONLY` / `CONFIGURATION_REQUIRED`.
- **Redesigned Showcase Page (`SociviLandingShowcase.tsx`):** Flat editorial hero, 6-stage pipeline strip, asymmetric bento grid (`01.`–`06.`), honest mode comparison table, and FAQ.

## Verification
- **Automated Tests:** **75/75 PASS** across 11 runnable suites (`test:v24` through `test:e2e`).
- **Emulator Tests (`test:emulator`):** `BLOCKED` (Java 11+ not installed in container).
- See `docs/SOCIVI_TEST_REPORT_V24.md` for full evidence.
