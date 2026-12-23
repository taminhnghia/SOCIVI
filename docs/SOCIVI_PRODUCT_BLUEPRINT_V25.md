# SOCIVI V2.5.0-rc.1 — Product Blueprint (MP41–MP55)

## 1. Product Vision
SOCIVI (`2.5.0-rc.1`) is a unified, practical AI Social & Marketing Operating System built around a single operational loop:
**Create → Automate → Publish → Convert** (*Sáng tạo → Tự động hóa → Lan tỏa → Chuyển đổi*).

Rather than expanding raw feature counts, V2.5 consolidates MP01–MP40 capabilities into reliable daily workflows, faster startup performance, clean Light/Dark design tokens, honest persistence disclosures, and clear manual fallbacks when external APIs or cloud databases are unconfigured.

## 2. Core Architecture & Non-Negotiable Constraints
- **Stack Preserved:** React, TypeScript, Vite, Express, Firebase, XYFlow.
- **Deployment Target:** Vercel-first (`https://socivi.vercel.app/`) with full Node.js local server parity (`tsx server.ts`).
- **Billing Invariant:** `billingEnabled = false` across all commercial plan blueprints; no paid services auto-activate.
- **Honest Operating Modes:**
  - `DEMO_ONLY` — deterministic sample workspaces (`roar-coffee-pilot`, `nexo-pilot`, `demo`).
  - `MANUAL` — real draft creation, TXT/JSON packaging, and operator-confirmed publishing/metrics (`MANUAL_REPORTED`).
  - `LIVE` — blocked until durable cloud persistence and provider credentials are explicitly verified.
  - `CONFIGURATION_REQUIRED` — external social APIs, object storage, and unprovisioned integrations.

## 3. Capability Pillars (MP41–MP55)
| Pillar | Primary Route / Module | Status |
| --- | --- | --- |
| MP41–MP42 UX Consolidation & Startup Performance | `SociviOsHub.tsx`, `sociviApiClient.ts`, `/api/socivi/v25/dashboard` | `VERIFIED` |
| MP43 Flat Semantic Design System (Light/Dark) | `src/index.css`, `src/components/ui/SociviPrimitives.tsx` | `VERIFIED` |
| MP44 Canonical 8+6 Navigation & Experience Modes | `src/config/navigation.ts` | `VERIFIED` |
| MP45 Command Center & Notification Center | `SociviOsHub.tsx`, `/api/socivi/v25/dashboard` | `VERIFIED` |
| MP46 Canonical Content Lifecycle (12 States) | `SociviV25Panels.tsx`, `/api/socivi/v25/content/lifecycle-summary` | `VERIFIED` |
| MP50 Planning Gaps & Campaigns | `SociviV25Panels.tsx`, `/api/socivi/v25/planning/gaps` | `VERIFIED` |
| MP52 Honest Manual Analytics Reporting | `v24OperationalStore.ts` (v5), `/api/socivi/v25/analytics/manual-report` | `VERIFIED` |
| MP54 Persistence Matrix & Safe Local Backup | `src/utils/localBackup.ts`, `/api/socivi/v25/persistence-matrix` | `VERIFIED` |
| External Live Social Publishing & Cloud Firestore Admin | Provider OAuth / IAM service account | `CONFIGURATION_REQUIRED` |
| Firestore Emulator Suite (`test:emulator`) | Requires Java 11+ runtime | `BLOCKED` |

## 4. Compatibility Promise
All V1.3, MP02, V2.0, V2.1, V2.2, V2.3, and V2.4 API paths (`/api/v13`, `/api/platform`, `/api/socivi`, `/api/socivi/v23`, `/api/socivi/v24`), route aliases, workspace records, and test suites remain active and backward compatible.
