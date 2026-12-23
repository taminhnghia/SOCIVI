# SOCIVI V2.8.0-rc.1 — Changelog

## Added
- **MP86 — Dependency Security**: Added `exceljs` (`^4.4.0`), `src/utils/spreadsheetCompat.ts`, and `bun` overrides (`@grpc/grpc-js: "1.14.7"`, `unzipper: "0.12.5"`). Added sync zip-safe XLSX reader (`fflate`) and async `exceljs` reader in `server/services/bulkImportService.ts`.
- **MP87–MP89 — OAuth, Publishing Queue & Studio 3.0**: Added `server/services/sociviV28OAuthAndPublishService.ts` with PKCE S256 OAuth state lifecycle, AES-256-GCM server token vault, durable publish queue (idempotency, leases, backoff, dead-letter, reconciliation, published-reset guard), UTC/timezone formatting, zero-truncation validation, dedicated first comments, and clean duplication.
- **MP90–MP98 — Operations Services**: Added `server/services/sociviV28OperationsService.ts` covering uncapped Content Master Sync 2.0 with rollback, Smart Media magic-byte/SHA-256 verification, server-side Gemini draft generation (`gemini-helium`, `store: false`) with honest fallback labeling, Brand DNA, Smart Calendar 3.0 conflicts, Workflow dry-run tracer, honest Analytics (`null` vs `0`), approval-gated Inbox drafts, and ROAR/NEXO pilot registries.
- **API Router**: Added `server/routes/sociviV28Routes.ts` mounted at `/api/socivi/v28`.
- **UI Panels**: Added `src/features/socivi/SociviV28Panels.tsx` and mounted all four panels in `src/features/socivi/SociviOsHub.tsx` (`integrations`, `content`, `ai-studio`, `workflows`/`templates`).
- **Tests**: Added `tests/socivi-v28.test.ts` (8 tests) and registered `test:v28` inside `package.json`'s `test:all` script.
- **Docs**: Added all 10 V2.8 release documents under `/docs/SOCIVI_*_V28.md`.

## Changed
- Replaced all `xlsx` imports across `MiniPnlLedgerTab.tsx`, `wave4OpsEngine.ts`, `ceoReportsAndForecast.ts`, `exportReports.ts`, and `bulkImportService.ts`.
- Removed `xlsx` from `package.json` dependencies and regenerated `bun.lock` with Bun `1.4.5`.
- Bumped version from `2.7.0-rc.1` to `2.8.0-rc.1` across `package.json`, `src/config/brand.ts`, server endpoints, UI badges, CI workflows (`.github/workflows/ci.yml`, `.github/workflows/socivi-scheduler.yml`), and test assertions.

## Security
- Eliminated all high and critical advisories reported by `bun audit --audit-level=high` (`xlsx`, `@grpc/grpc-js@1.9.16`, `unzipper@0.10.14`).
- Enforced workspace allowlist isolation (`403` for unauthorized workspace IDs) on `/api/socivi/v28`.
- Preserved `billingEnabled=false` and human approval gates across AI drafts, workflow dry-runs, and inbox replies.
