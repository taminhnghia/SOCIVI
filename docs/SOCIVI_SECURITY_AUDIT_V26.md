# SOCIVI V2.6.0-rc.1 — Security Audit

## 1. Automated Repository Scan
- `scripts/security-scan.mjs` scans `src/`, `server/`, `api/`, `server.ts`, and `vercel.json` for private keys, cloud API tokens, `billingEnabled: true`, `document.write`, and `shell: true`.
- Result: **243 files scanned, 0 findings**.
- Integrated into `.github/workflows/ci.yml` (`security` job alongside `bun audit --audit-level=high`).

## 2. Authentication, Tenant Isolation & Authorization
- Every `/api/socivi/v26/*` endpoint enforces `resolveVerifiedWorkspace(req, res)` and sliding-window rate limiting (`240 req/min`).
- Cross-workspace brand lookup (`GET /api/socivi/v26/brand-switch/:brandId`) explicitly denies foreign brands with `403 CROSS_WORKSPACE_BRAND_DENIED`.
- Unlisted unauthenticated workspace IDs are denied with `403 PREVIEW_WORKSPACE_NOT_ALLOWLISTED`.
- Experience modes (`simple`, `professional`, `agency`) remain strictly client presentation preferences and never bypass backend checks.

## 3. Secret Hygiene & Safe Environment Exposure
- Social, storage, scheduler, and AI diagnostics check only boolean env presence and list missing variable **names** — never values.
- Client-side local backup helper (`src/utils/localBackup.ts`) strips secret/token/apiKey/password/credential/private_key/authorization keys on both export and import.

## 4. Operational Safety Invariants
- **No Silent Ephemeral LIVE Fallback:** `buildPersistenceAudit` and `assertDurablePersistenceForLive` block `LIVE` execution whenever durable persistence is unavailable.
- **No Silent Live Publishing:** Maker-checker approvals and human approval gates in workflow drafts remain mandatory.
- **No Auto-Billing:** `billingEnabled` remains `false` across all plans.

## 5. Deferred Verification
- Local `test:emulator` requires Java 11+ (not present in this container). CI runs it on Ubuntu with Temurin Java 21 before `deploy-gate`.
