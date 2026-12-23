# SOCIVI V2.5.0-rc.1 — Security & Safety Audit

## 1. Access Control & Workspace Isolation
- Every route under `/api/socivi/v25` enforces `resolveVerifiedWorkspace(req, res)` and rate limiting (`240 req/min` sliding window).
- Arbitrary unauthenticated workspace IDs are denied with `403 PREVIEW_WORKSPACE_NOT_ALLOWLISTED` (verified by live HTTP test in `tests/socivi-v25.test.ts`).
- Experience modes (`simple`, `professional`, `agency`) are strictly presentation preferences and never bypass authorization (`experienceModesBypassAuth: false`).
- `seedRoar` / `seedNexo` client triggers in `SociviOsHub.tsx` now explicitly send `x-workspace-id` headers.

## 2. Publishing & Data Honesty Safeguards
- **No Silent Live Publishing:** Live mode remains locked unless durable persistence and verified credentials exist.
- **Maker-Checker Enforcement:** Self-approval is blocked (`MAKER_CHECKER_VIOLATION`) and edited drafts trigger reapproval (`REAPPROVAL_REQUIRED`).
- **Duplicate Manual Confirmation Guard:** Prevents duplicate `MANUAL_REPORTED` confirmations on the same workspace + content + channel.
- **No Fabricated Analytics:** Manual reports are labeled `MANUAL_REPORTED` with `externalAnalyticsConnected: false`.

## 3. Secret Hygiene & Browser Storage
- `src/utils/localBackup.ts` blocks saving preferences whose key matches `secret|token|apikey|api_key|password|credential|private_key|authorization`.
- Backup export (`createSanitizedBackupPayload`) and import (`parseSanitizedBackupPayload`) recursively strip secret-like keys before returning data.
- Portable `.socivi.zip` export verifies checksums and strips secrets (`tests/socivi-v2.test.ts`).
- No API keys or private credentials are hardcoded in source files.

## 4. Upload, Webhook & Billing Protections
- Magic Upload rejects ZIP path traversal, forbidden executable/SVG extensions, and private/metadata SSRF URLs.
- Webhook handler verifies HMAC timestamped signatures and rejects replayed nonces.
- `billingEnabled` remains `false` across all plans (`tests/socivi-v25.test.ts`, `tests/socivi-v24.test.ts`, `tests/socivi-v23.test.ts`, `tests/socivi-v22.test.ts`).

## 5. Known Constraints
- `test:emulator` is `BLOCKED` in this build container (Java 11+ unavailable). Static Firestore rules linting (`eslint firestore.rules`) runs via `npm run lint`.
- Starter-tier Firebase Admin IAM constraint remains respected; no additional IAM-requiring Admin SDK calls were added in V2.5.
