# SOCIVI V2.5.0-rc.1 — UX Architecture (MP41–MP45)

## 1. Core UX Principles
1. **Task-First Clarity:** Operators immediately see what needs attention today (ready to publish, awaiting approval, failed runs, content gaps, quiet hours) on the Home Command Center.
2. **One Request Startup:** The workspace shell loads a single aggregated payload (`GET /api/socivi/v25/dashboard`) plus the active content list instead of firing 14 parallel requests on mount. Secondary tabs fetch on demand with `AbortController` cancellation.
3. **Honest Feedback Everywhere:** Every data panel labels its source (`REAL_WORKSPACE_RECORDS`, `MANUAL_REPORTED`, `DEMO_ONLY`, `CONFIGURATION_REQUIRED`). Disabled or unconfigured integrations explain why and offer a manual workflow fallback.
4. **Zero-Friction Bilingual Operation:** Vietnamese (`vi`) and English (`en`) copy switches cleanly across navigation, panels, empty states, and controls.
5. **Mobile-First Ergonomics:** Safe-area padding (`pt-safe`, `pb-safe`), touch-friendly targets, horizontal snap-scrolling sub-tabs, and `16px` mobile inputs to avoid iOS Safari auto-zoom.

## 2. Experience Modes (Presentation Only)
- **Simple:** Minimal sidebar showing core creation, calendar, publishing, inbox, analytics, connections, settings, and help.
- **Professional:** Adds Automation (workflows, templates, AI agents), Brand Management, CRM/ERP handoff, and Team & Permissions.
- **Agency:** Adds Agency Center for multi-brand orchestration across the 15 ecosystem pilot templates.
- **Security Guarantee:** Changing experience mode updates client presentation only (`experienceModesBypassAuth: false`). All server endpoints enforce workspace verification and role checks regardless of UI mode.

## 3. Header & Notification Center
The top workspace header surfaces workspace switching, experience mode selection, language toggle, theme toggle, Universal Create (`+`), and the **Notification Center** dropdown driven by real server-side alerts:
- Failed or dead-letter workflow runs (`error` -> `workflows`)
- Pending maker-checker approvals (`warning` -> `approvals`)
- Unlinked orphan media assets (`info` -> `media`)
- Durability notice when cloud persistence is not yet active (`warning` -> `settings`)

## 4. Accessibility & Error Resilience
- Visible `:focus-visible` indigo focus rings across interactive elements.
- `@media (prefers-reduced-motion: reduce)` disables non-essential animations.
- Shared `SociviEmptyState`, `SociviErrorState`, `SociviSkeleton`, and `SociviToast` standardize feedback across modules.
