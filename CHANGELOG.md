# Changelog

## 2.3.0-rc.1 — 2026-12-22 (MP21–MP30)

### Added
- **MP21:** 8 primary intention-based navigation workspaces + 4 Administration items (`Connections`, `Workspace Settings`, `Help Center`, `Agency Center`), `UNIVERSAL_CREATE_OPTIONS`, legacy route alias resolver (`resolveSociviRouteAlias`), and dynamic catalog endpoint `GET /api/socivi/v23/catalog/summary`.
- **MP22:** Progressive 5-step onboarding modal (`SociviOnboardingModal.tsx`), accurate server-backed setup checklist `GET /api/socivi/v23/workspace/setup-checklist`, and task-oriented Home Command Center.
- **MP23:** Canonical Content Lifecycle service (`contentLifecycleService.ts`) and upgraded Unified Content Hub (`ContentMasterData.tsx`) with 6 views (List, Kanban, Calendar, Grid, Spreadsheet, Timeline), saved filters, bulk archive, duplicate, and Content Detail Workspace drawer.
- **MP24:** Magic Upload 3.0 service (`magicUploadV3Service.ts`) with reusable templates, fuzzy content-code matching with ambiguity guard, dry-run validation, and ROAR 150-content / 450-image acceptance fixture endpoint.
- **MP25:** Deterministic measurable Brand DNA quality scoring (`POST /api/socivi/v23/content/quality-score`) with human-readable rule explanations.
- **MP26:** Three-stage OnePost 3.0 publisher (`SociviOnePost.tsx`), derived capability matrix (`GET /api/socivi/v23/publisher/capabilities`), and Manual Publish confirmation logging (`POST /api/socivi/v23/publisher/manual-confirm`, `manual_reported`).
- **MP27:** Simple Automation (`WHEN → CONDITION → ACTION`) quick rule builder, AI Workforce pause/resume controls, and persistent local rule-based AI Copilot drawer (`SociviAiCopilotDrawer.tsx`).
- **MP30:** Worker heartbeat endpoints (`/api/socivi/v23/scheduler/heartbeat`), non-destructive store-to-repository sync bridge (`POST /api/socivi/v23/repositories/sync-from-store`), and `tests/socivi-v23.test.ts`.
- Complete V2.3 documentation suite in `/docs`.

### Changed
- Renamed internal `package.json` package name from `socialflow` to `socivi` after verifying zero config dependencies on the legacy package name.
- Bumped version to `2.3.0-rc.1` across `package.json`, `server.ts`, `sociviRoutes.ts`, `platformRoutes.ts`, `brand.ts`, `App.tsx`, `LoginGateView.tsx`, and `SaaSLandingView.tsx`.
- Removed legacy gradient card background from Content Hub gallery view for strict flat SOCIVI styling.

### Security & Honesty
- Maintained `billingEnabled: false` across all commercial plan blueprints.
- Enforced allowlisted DEMO workspaces (`default`, `demo`, `roar-coffee-pilot`, `nexo-pilot`).
- Enforced human approval gates before LIVE lifecycle transitions and separated `manual_reported` posts from provider-verified publishes.

## 2.2.0-rc.1 — 2026-12-22 (MP11–MP20)
- Added 10 typed durable repositories over 15 collections, SigV4 media storage verification, Scheduler 2.0 modes & quiet hours, Creative Studio canvas/storyboard/SRT, 34 workflow templates, 10 governed AI roles, 15 TIM ecosystem adapters, social commerce helpers, and isolated `nexo-pilot` workspace.
