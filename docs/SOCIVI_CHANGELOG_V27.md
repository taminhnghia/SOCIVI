# SOCIVI V2.7.0-rc.1 — Changelog

## Added (MP71–MP83)
- **CI/CD Repair (MP71)**: Added `.bun-version` (`1.4.5`) and `.node-version` (`22`), aligned all GitHub Actions jobs in `.github/workflows/ci.yml` to Bun `1.4.5` (`lockfileVersion: 2`), enforced `bun install --frozen-lockfile`, pinned `firebase-tools@14.3.1` with Temurin Java `21`, added `deploy-gate` depending on `[verify, security, firebase-emulator]`, and added concurrency protection to `.github/workflows/socivi-scheduler.yml`.
- **Firestore Indexes (MP73)**: Created `firestore.indexes.json` with 8 composite indexes and wired it into `firebase.json`.
- **V2.7 Backend API & Service (`server/services/sociviV27Service.ts`, `server/routes/sociviV27Routes.ts`)**: Mounted `/api/socivi/v27` with readiness diagnostics, 6-state social provider matrix, media upload validator, Content Master 15-field dry-run sync preview (protects approved posts), studio draft/duplicate endpoints, smart calendar conflict/gap detection with reschedule/cancel actions, Workflow Studio 2.0 metadata, draft-only AI Content Factory, and ROAR + 14-brand NEXO pilot endpoints.
- **V2.7 UI Panels (`src/features/socivi/SociviV27Panels.tsx`)**: Added 6 flat, bilingual, zero-gradient operational panels wired directly into `SociviOsHub.tsx` (`settings`, `integrations`, `calendar`, `content`, `ai-studio`, `agency`).
- **Automated Tests (`tests/socivi-v27.test.ts`)**: Added 9 new tests (including HTTP workspace-isolation `403`/`200` verification on port `3094`); wired `npm run test:v27` into `test:all`.
- **Documentation**: Added all 10 V2.7 specification, audit, deployment, user, pilot, checklist, and changelog docs under `docs/`.

## Fixed
- Fixed `ContentMasterItem` field mismatches caught by `tsc --noEmit` in `sociviV27Service.ts` and `tests/socivi-v27.test.ts` (`.id` instead of `.contentId`, `scheduledAt: null` instead of `undefined`, full required `ContentMasterItem` fields on draft creation, and explicit `V27ProviderStatus` typing).
- Fixed missing closing wrapper `</div>` inside the `ai-studio` section of `SociviOsHub.tsx`.
- Updated `tests/socivi-v26.test.ts` CI title assertion from `SOCIVI V2.6 CI` to `SOCIVI V2.7 CI` and bumped version assertions across suites to `2.7.0-rc.1`.

## Unchanged Invariants
- `billingEnabled = false`, MP01–MP70 features preserved, legacy API aliases active, zero fake external connections/metrics/AI calls.
