# SOCIVI V2.6.0-rc.1 — Architecture Overview (MP56–MP70)

**Version:** `2.6.0-rc.1`
**Baseline:** `2.5.0-rc.1` (MP01–MP55)
**Repository:** https://github.com/taminhnghia/SOCIVI.git
**Deployment:** https://socivi.vercel.app/

## 1. Layered System Architecture
- **Presentation Layer (`src/`):** React 19, TypeScript, Vite, Tailwind v4 with semantic `:root` / `html.dark` tokens (`#101C35` Navy, `#2DD4BF` Teal, `#6366F1` Indigo, `#F8FAFC` Light, zero gradients). Preserves the canonical **8 primary + 6 administration** workspaces and all legacy deep-link aliases.
- **API & Middleware Layer (`server/`, `server.ts`, `api/index.ts`):** Express app serving `/api/socivi/v26` alongside backward-compatible `/api/socivi/v25`, `/api/socivi/v24`, `/api/socivi/v23`, `/api/socivi`, `/api/platform`, and `/api/v13`. Every `/api/socivi/v26/*` route is rate-limited (`240 req/min`) and gated by `resolveVerifiedWorkspace`.
- **Operational Services (`server/services/sociviV26Service.ts`):** Unified persistence audit, multi-brand hierarchy and isolation guard, social connection diagnostics, multi-timezone scheduler diagnostics, brand import templates, unified composer validation, media storage diagnostics, contextual AI operations assistant, ROAR/NEXO pilot summaries, and 10-point Operations Control Center.
- **Persistence Layer (`server/persistence/`):**
  - Repository abstraction (`repositories.ts`) supporting `firestore`, `local_json`, and `demo_memory`.
  - Operational snapshot store (`v24OperationalStore.ts`, `schemaVersion: 5`) with atomic temp-file + rename writes on Node.js and honest `demo_memory` fallback on Vercel serverless.
  - Hard LIVE gate: `assertDurablePersistenceForLive()` and `buildPersistenceAudit()` refuse silent ephemeral fallback in `LIVE` mode.
- **CI & Deployment Gate (`.github/workflows/ci.yml`):** Standardized on `bun.lock` (`bun install --frozen-lockfile`), Node 22, full test suite (`npm run test:all`), security/secret scan (`npm run security:scan`), `bun audit`, Java 21 Temurin Firebase Emulator job, and `deploy-gate`.
