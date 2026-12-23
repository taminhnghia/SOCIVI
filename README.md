# SOCIVI V2.3.0-rc.1 — Unified Social & Content OS

**One Platform. Infinite Possibilities.**
*Create. Automate. Publish. Convert.* · *Sáng tạo. Tự động hóa. Lan tỏa. Chuyển đổi.*

- **Package:** `socivi` (`2.3.0-rc.1`, renamed from `socialflow` after compatibility audit)
- **Repository:** https://github.com/taminhnghia/SOCIVI.git
- **Production URL:** https://socivi.vercel.app/
- **Baseline:** `2.2.0-rc.1` (reviewed commit `0565bbf0850284bd017ed92cd3b9d318f6a72b29`)
- **Brand Colors (Flat, Zero Gradients):** Navy `#101C35` · Teal `#2DD4BF` · Indigo `#6366F1` · Light `#F8FAFC`
- **Billing Safety:** `billingEnabled: false` (no paid services auto-activated)

## What's New in V2.3.0-rc.1 (MP21–MP30)

- **MP21 Unified UX & Navigation:** 8 intention-based primary workspaces + 4 Administration items, persistent Universal Create menu, Command Palette (`Ctrl/Cmd+K`), breadcrumbs, favorites, recent items, legacy route aliases, and 3 presentation-only Experience Modes (`Simple`, `Professional`, `Agency`).
- **MP22 Smart Onboarding & Command Center:** Progressive 5-step onboarding wizard (no external API credentials needed) and task-oriented Home Command Center with accurate setup checklist progress and actionable cards.
- **MP23 Unified Content Hub:** 6 views (List, Kanban, Calendar, Grid, Spreadsheet, Timeline), canonical lifecycle (`IDEA → DRAFT → IN_REVIEW → APPROVED → SCHEDULED → PUBLISHING → PUBLISHED` + exception states), saved filters, bulk approve/archive, duplicate, and Content Detail Workspace drawer.
- **MP24 Magic Upload 3.0:** Fuzzy content-code matching with confidence indicators and ambiguity flagging, reusable import templates, batch dry-run validation, and ROAR Coffee Journey 150-content / 450-image acceptance dry-run fixture.
- **MP25 Creative Studio & Brand DNA:** Integrated Content/Image/Video studio with deterministic, explainable Brand DNA quality scoring (no arbitrary AI scores).
- **MP26 OnePost 3.0:** Three-stage publisher (`Compose → Destinations & Preview → Publish / Schedule`), derived Provider Capability Matrix, and Manual Publish Assistant (`manual_reported` distinctly separated from provider-verified publishing).
- **MP27 Automation Studio, AI Workforce & Copilot:** Simple `WHEN → CONDITION → ACTION` builder alongside Advanced Flow Builder (34 templates), 10 governed AI roles with pause/resume, and a global local rule-based Copilot drawer.
- **MP28 Social Inbox, CRM & Honest Analytics:** Unified Growth Hub integration and `N/A` reporting for unmeasured metrics.
- **MP29 TIM Ecosystem & Pilots:** 15 ecosystem contracts and strictly isolated `roar-coffee-pilot` (`CJ000–CJ150`) and `nexo-pilot` (`NX`) DEMO workspaces.
- **MP30 Technical Hardening:** Non-destructive repository sync bridge, worker heartbeat endpoints, midnight-crossing quiet hours checks, and V2.3 regression suite.

## Commands

```bash
npm run dev          # Express + Vite dev server (port 3000)
npm run build        # Production Vite build
npm run lint         # ESLint firestore.rules + tsc --noEmit
npm run worker       # Standalone scheduler worker
npm run test:v23     # SOCIVI V2.3 regression & 150-item acceptance tests
npm run test:smoke   # Server boot & health smoke test
npm run test:e2e     # Live HTTP E2E flow (port 3098)
```

## Documentation Index (`/docs`)

- `SOCIVI_ARCHITECTURE_V23.md`
- `SOCIVI_UX_FLOW_V23.md`
- `SOCIVI_NAVIGATION_MAP_V23.md`
- `SOCIVI_FEATURE_MATRIX_V23.md`
- `SOCIVI_DATA_MODEL_V23.md`
- `SOCIVI_SECURITY_AUDIT_V23.md`
- `SOCIVI_TEST_REPORT_V23.md`
- `SOCIVI_PRODUCTION_CHECKLIST.md`
- `SOCIVI_DEFERRED_SERVICES.md`
- `SOCIVI_ROAR_PILOT.md`
- `SOCIVI_NEXO_PILOT.md`
