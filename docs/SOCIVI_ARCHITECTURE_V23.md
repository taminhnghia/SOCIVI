# SOCIVI Architecture V2.3 (`2.3.0-rc.1`)

## Architectural Overview

SOCIVI V2.3 evolves the existing V2.2 platform without rebuilding from scratch. It preserves all legacy routes (`/api/platform`, `/api/v13`) and adds a cohesive V2.3 layer (`/api/socivi/v23/*`).

```
Browser SPA (React 19 + Vite + Tailwind v4, flat Navy/Teal/Indigo palette)
  ├── SociviOsHub (8 primary + 4 admin workspaces, 3 presentation modes)
  │     ├── SociviOnboardingModal (5-step wizard, zero API credentials required)
  │     ├── ContentMasterData (6 views + Content Detail drawer)
  │     ├── BulkImportCenter + Magic Upload 3.0 (7-step wizard + ROAR 150 dry-run)
  │     ├── SociviCreativeStudio (Canvas image tools + Storyboard + SRT)
  │     ├── SociviOnePost (3-stage publisher + Capability Matrix + Manual Assistant)
  │     ├── VisualWorkflowStudio + Simple WHEN->CONDITION->ACTION builder
  │     ├── V13GrowthHubView (Unified Inbox, CRM, Analytics)
  │     └── SociviAiCopilotDrawer (local rule-based contextual assistant)
  └── Express Backend (server.ts, port 3000 dev / Vercel compatible)
        ├── /api/socivi/v23/* (sociviV23Routes.ts — MP21–MP30)
        ├── /api/socivi/*     (sociviRoutes.ts — V2.0–V2.2)
        ├── /api/platform/*   (platformRoutes.ts — SF-MP02 legacy alias)
        └── /api/v13/*        (v13Routes.ts — V1.3 legacy alias)
```

## Key Architectural Decisions

1. **Experience Mode ≠ Authorization:** `Simple`, `Professional`, and `Agency` control UI visibility only. Every backend route independently enforces `resolveVerifiedWorkspace()` and RBAC rules.
2. **Non-Destructive Lifecycle Mapping:** Canonical V2.3 lifecycle states (`IDEA → DRAFT → IN_REVIEW → APPROVED → SCHEDULED → PUBLISHING → PUBLISHED` + exceptions) map directly onto existing `approvalStatus`, `publishStatus`, and `tags` fields so existing data remains valid.
3. **Deterministic Quality Scoring:** Content quality checks compute transparent rule-based pass/fail explanations (lengths, markdown syntax, forbidden words, required hashtags, media, URL/CTA) rather than arbitrary AI scores.
4. **Honest Storage & Publishing Boundaries:** Metadata-only rows are never reported as uploaded binary files. Manual publish confirmations are tagged `manual_reported` and kept separate from provider-verified external post IDs.
5. **Single Authoritative Migration Path:** `POST /api/socivi/v23/repositories/sync-from-store` provides a non-destructive bridge from `defaultPlatformStore` into `defaultRepositoryBundle` (Firestore when configured, atomic local JSON in dev, explicit DEMO memory otherwise).
6. **Package Rename:** `package.json` `"name"` renamed from `socialflow` to `socivi` after verifying no build, TypeScript, or deployment config depended on the old name.

## Rollback Strategy

- Revert to commit `0565bbf0850284bd017ed92cd3b9d318f6a72b29` (`2.2.0-rc.1`).
- No destructive schema migrations are executed automatically; existing JSON/Firestore documents remain fully compatible with V2.2.
