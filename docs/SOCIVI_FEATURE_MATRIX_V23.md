# SOCIVI Feature Matrix V2.3 (`2.3.0-rc.1`)

Honest classification definitions:
- `VERIFIED`: Backed by executable code and passing automated tests in this release.
- `IMPLEMENTED`: Built in UI/API; not yet verified end-to-end against live external systems.
- `DEMO_ONLY`: Intentionally isolated in DEMO mode without live external side effects.
- `CONFIGURATION_REQUIRED`: Requires workspace OAuth credentials, cloud storage keys, or paid infra.
- `BLOCKED`: Blocked by unavailable container/runtime dependency.
- `PLANNED`: Future roadmap item.

| Module | Capability | Status | Evidence / Notes |
| --- | --- | --- | --- |
| MP21 | 8 primary + 4 admin nav items & legacy aliases | `VERIFIED` | `navigation.ts`, `tests/socivi-v23.test.ts` |
| MP21 | 3 Experience Modes (presentation only) | `IMPLEMENTED` | `SociviOsHub.tsx` |
| MP21 | Universal Create, Command Palette (`Ctrl+K`), Favorites/Recent | `IMPLEMENTED` | `SociviOsHub.tsx` |
| MP21 | Internal package rename `socialflow` → `socivi` | `VERIFIED` | `package.json`, full build + lint + tests |
| MP22 | 5-step Smart Onboarding Wizard (no API key required) | `IMPLEMENTED` | `SociviOnboardingModal.tsx` |
| MP22 | Accurate setup checklist & task-oriented Home | `IMPLEMENTED` | `/api/socivi/v23/workspace/setup-checklist` |
| MP23 | Canonical lifecycle state machine & LIVE approval gate | `VERIFIED` | `contentLifecycleService.ts`, `tests/socivi-v23.test.ts` |
| MP23 | Unified Content Hub (6 views, saved filters, detail drawer) | `IMPLEMENTED` | `ContentMasterData.tsx` |
| MP24 | Fuzzy code matching & ambiguity guard | `VERIFIED` | `magicUploadV3Service.ts`, `tests/socivi-v23.test.ts` |
| MP24 | ROAR 150-content / 450-image dry-run acceptance | `VERIFIED` | Metadata fixture dry-run only (`binaryUploadClaimed: false`) |
| MP24 | Live Google Sheets / Drive import | `CONFIGURATION_REQUIRED` | Requires configured Google OAuth |
| MP25 | Deterministic Brand DNA quality scoring | `VERIFIED` | `evaluateMeasurableContentQuality`, `tests/socivi-v23.test.ts` |
| MP25 | Browser Canvas Image Studio & SRT storyboard export | `VERIFIED` | `SociviCreativeStudio.tsx`, `tests/socivi-v22.test.ts` |
| MP25 | Cloud server-side video rendering | `CONFIGURATION_REQUIRED` | External paid video rendering not auto-enabled |
| MP26 | OnePost 3.0 3-stage UI + Manual Publish Assistant | `IMPLEMENTED` | `SociviOnePost.tsx`, `/publisher/manual-confirm` |
| MP26 | Official Social API OAuth publishing | `CONFIGURATION_REQUIRED` | Meta, TikTok, YouTube, LinkedIn, Zalo OA credentials required |
| MP27 | Simple Automation (`WHEN→CONDITION→ACTION`) + 34 Flow templates | `VERIFIED` | `SociviOsHub.tsx`, `workflowTemplates.ts` |
| MP27 | 10 governed AI roles + pause/resume + Copilot drawer | `IMPLEMENTED` | Local rule-based; zero paid APIs invoked |
| MP28 | Unified Inbox, CRM & honest `N/A` analytics | `VERIFIED` | `V13GrowthHubView`, `tests/v13.test.ts` |
| MP29 | 15 TIM ecosystem adapters & signed webhooks | `VERIFIED` | `tests/socivi-v22.test.ts`, `tests/sf-mp02.test.ts` |
| MP29 | ROAR (`CJ000–CJ150`) & NEXO (`NX`) isolated pilots | `DEMO_ONLY` | Isolated DEMO workspaces; zero live posts |
| MP30 | 10 repositories / 15 collections & sync bridge | `VERIFIED` | `repositories.ts`, `/repositories/sync-from-store` |
| MP30 | Quiet hours midnight-crossing & pause/resume | `VERIFIED` | `schedulerAdapter.ts`, `tests/socivi-v23.test.ts` |
| MP30 | Firestore Security Rules Emulator test suite | `BLOCKED` | Java 11+ not installed in container |
| MP30 | Cloud object storage (S3/R2/GCS) | `CONFIGURATION_REQUIRED` | `billingEnabled: false` |
