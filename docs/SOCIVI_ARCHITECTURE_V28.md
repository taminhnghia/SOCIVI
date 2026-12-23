# SOCIVI V2.8.0-rc.1 — Architecture Overview

- **Version**: `2.8.0-rc.1`
- **Release Label**: *Intelligent Operations & Live Integration* (MP86–MP100)
- **Repository**: `https://github.com/taminhnghia/SOCIVI.git`
- **Deployment Target**: `https://socivi.vercel.app/`
- **Billing Flag**: `billingEnabled=false`
- **Default Timezone**: `Asia/Ho_Chi_Minh` (UTC storage, timezone-aware presentation)

## Layered Architecture (Backward-Compatible with MP01–MP85)

1. **Client SPA (React 19, Vite, TypeScript, Tailwind CSS)**
   - Preserves all 8 primary + 6 admin workspaces, flat visual system (`#101C35` Navy, `#2DD4BF` Teal, `#6366F1` Indigo, `#F8FAFC` Light, zero gradients, zero static pills), and VI/EN localization.
   - New V2.8 UI panels (`src/features/socivi/SociviV28Panels.tsx`) mounted in `SociviOsHub.tsx`:
     - `SociviV28ConnectionCenterPanel` (`integrations`)
     - `SociviV28SyncPanel` (`content`)
     - `SociviV28AiFactoryPanel` (`ai-studio`)
     - `SociviV28WorkflowDryRunPanel` (`workflows` / `templates`)
   - Spreadsheet compatibility layer (`src/utils/spreadsheetCompat.ts`) built on `exceljs` + RFC-4180 CSV parser (completely replacing vulnerable `xlsx`).

2. **Server API (Express + TypeScript)**
   - Existing routes (`/api/health`, `/api/system`, `/api/platform`, `/api/v13`, `/api/socivi`, `/v23`–`/v27`) remain untouched and backward compatible.
   - New router mounted at `/api/socivi/v28` (`server/routes/sociviV28Routes.ts`):
     - Rate-limited (`240 req/min`) and workspace-isolated via `resolveVerifiedWorkspace`.
   - Core V2.8 backend services:
     - `server/services/sociviV28OAuthAndPublishService.ts` — OAuth PKCE S256 sessions, single-use TTL state, AES-256-GCM server-side token vault, durable publish queue with idempotency keys, worker leases, exponential backoff, dead-letter queue, external post ID reconciliation, published-reset guard, UTC/timezone formatters, and Studio 3.0 validation (zero silent truncation, dedicated first-comment map, clean duplication).
     - `server/services/sociviV28OperationsService.ts` — Content Master Sync 2.0 (uncapped batch sync + rollback snapshots), Smart Media magic-byte/PNG-dimension/SHA-256 verification, server-side Gemini (`@google/genai` `ai.interactions.create`, `model: "gemini-helium"`, `store: false`) with explicit fallback labeling, Brand DNA store, Smart Calendar 3.0 conflict checks, Workflow Studio 3.0 dry-run tracer, honest Analytics (`null` vs `0`), Inbox approval-gated drafts, and ROAR/NEXO pilot registries.
     - `server/services/bulkImportService.ts` — RFC-4180 CSV parser (`parseCsvRowsSafe`), sync zip-safe XLSX reader (`fflate`), and async `exceljs` reader (`parseXlsxRowsAsync`).

3. **Persistence & Security**
   - Firebase Firestore (`ai-studio-71000a06-0271-4576-b40e-285fb49b3f03`) rules linted via ESLint.
   - Dependency tree locked with Bun `1.4.5` (`bun.lock`) and overrides `@grpc/grpc-js: "1.14.7"` and `unzipper: "0.12.5"`.
   - Zero high/critical advisories across 918 checked packages (`bun audit --audit-level=high`).

4. **CI/CD Gate (`.github/workflows/ci.yml`)**
   - Node.js 22 + Bun `1.4.5` frozen-lockfile install.
   - Jobs: `verify` (typecheck, lint, `test:all`, build), `security` (`security:scan`, `bun audit --audit-level=high`), `firebase-emulator` (Temurin Java 21 + `firebase-tools@14.3.1`), and `deploy-gate`.
