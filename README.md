# SOCIVI — Unified AI Social & Content Operating System

**Version:** `2.5.0-rc.1` (MP41–MP55)
**Baseline:** `2.4.0-rc.1` (reviewed commit `e3879f08caf98864e1235060e2ed5780fa683b60`)
**Deployment:** https://socivi.vercel.app/
**Repository:** https://github.com/taminhnghia/SOCIVI.git
**Tagline:** *One Platform. Infinite Possibilities.* — *Create. Automate. Publish. Convert.* / *Sáng tạo. Tự động hóa. Lan tỏa. Chuyển đổi.*

## Operating Principles
- **Flat Brand Identity:** Navy `#101C35`, Teal `#2DD4BF`, Indigo `#6366F1`, Light `#F8FAFC` (zero gradients).
- **Honest Operating Modes:** Explicit separation of `DEMO`, `MANUAL`, `LIVE`, and `CONFIGURATION_REQUIRED`.
- **Zero Auto-Billing:** `billingEnabled = false` across all commercial plan blueprints.
- **No Fabricated Results:** External connections, metrics, and uploads are never fabricated.
- **Bilingual UI:** Full Vietnamese and English localization with responsive mobile-first layouts.

## Quick Start
```bash
npm install
npm run dev        # Express + Vite middleware on port 3000
npm run lint       # ESLint firestore.rules + tsc --noEmit
npm run build      # Production Vite build
```

## V2.5.0-rc.1 Highlights (MP41–MP55)
- **Canonical 8 + 6 Navigation (`src/config/navigation.ts`):** 8 primary workspaces (`home`, `planning`, `content`, `creative-studio`, `publishing`, `engagement`, `automation`, `analytics`) and 6 administration workspaces (`brand-management`, `connections`, `settings`, `team-permissions`, `agency-center`, `help-center`), preserving all legacy deep-link aliases.
- **Semantic Design System (`src/index.css` & `src/components/ui/SociviPrimitives.tsx`):** Clean `:root` / `html.dark` custom properties, `@custom-variant dark`, `:focus-visible` outlines, `prefers-reduced-motion` support, zero gradients, and reusable `SociviButton`, `SociviCard`, `SociviSectionHeader`, `SociviEmptyState`, `SociviErrorState`, `SociviSkeleton`, and `SociviToast` primitives.
- **Aggregated Dashboard API (`server/routes/sociviV25Routes.ts`):** Single rate-limited `/api/socivi/v25/dashboard` request replaces the previous 14-request startup fan-out, returning KPIs, daily workbench priorities, setup checklist, scheduler health, notifications, and honest storage status.
- **Canonical Lifecycle, Content Gaps & Manual Reporting:** `/content/lifecycle-summary` (12 states), `/planning/gaps` (7–30 day detector), and durable `/analytics/manual-report` (`MANUAL_REPORTED`) persisted in `V24OperationalStore` `schemaVersion: 5`.
- **Safe Local Backup Utility (`src/utils/localBackup.ts`):** Secret-stripping JSON export/import and preference helpers strictly for unconfigured MANUAL/DEMO workflows.
- **Workspace-Scoped Modular Panels (`src/features/socivi/SociviV25Panels.tsx`):** Dedicated Lifecycle Strip, Planning Gaps, Manual Analytics Reporting, Persistence & Backup, and Team Permissions views wired into `SociviOsHub.tsx` alongside the live Notification Center dropdown.

## Verification
- **Automated Tests:** **81/81 PASS** across 12 runnable suites (`test:v25` through `test:e2e`).
- **Emulator Tests (`test:emulator`):** `BLOCKED` (Java 11+ not installed in container).
- See `docs/SOCIVI_TEST_REPORT_V25.md` and `docs/SOCIVI_FEATURE_MATRIX_V25.md` for full evidence.
