# SOCIVI V2.7.0-rc.1 — Security Audit & Safeguards

## 1. Repository Secret & Static Scan

- Scanner: `scripts/security-scan.mjs` (`npm run security:scan`)
- Result: **246 files checked, 0 critical findings**.
- Hardcoded credentials: None detected. Secret environment values are never exposed in API responses (`/api/socivi/v27/readiness` and `/connections/matrix` return boolean flags and missing key names only).

## 2. Dependency Advisories (`bun audit --audit-level=high`)

CI keeps `bun audit --audit-level=high` strict and does **not** suppress findings. Three real upstream advisories exist in the current dependency tree:

1. **`@grpc/grpc-js@1.9.16, 1.14.7`** (transitive dependency of `firebase` & `firebase-admin`): `GHSA-m9gg-hp2v-232j` (high, `<1.13.6`).
   - *Remediation*: Upgrade `firebase` / `firebase-admin` when compatible major/minor releases pass `test:emulator` and production smoke checks.
2. **`xlsx@0.18.5`** (direct dependency, npm registry freezes SheetJS at `0.18.5`):
   - `GHSA-4r6h-8v6p-xvw6` (Prototype Pollution, `<0.19.3`)
   - `GHSA-5pgg-2g8v-p4x9` (ReDoS, `<0.20.2`)
   - *Remediation*: Migrate spreadsheet parsing to `exceljs` or the official SheetJS CDN tarball (`>=0.20.2`) in a dedicated dependency maintenance PR.

## 3. Application-Level Security Controls Verified in V2.7

- **Tenant / Workspace Isolation**: `/api/socivi/v27/*` enforces `resolveVerifiedWorkspace`; unallowlisted workspaces receive HTTP `403` (verified by `test:v27`).
- **Rate Limiting**: `sociviV27Router` enforces `240 req/min` per client prefix.
- **Upload Safety**: `validateMediaUploadSpec` blocks path traversal (`..`, `/`, `\`), enforces MIME allowlist, and caps image/PDF (`20 MB`) and video (`100 MB`).
- **Content Integrity**: `previewContentMasterSync` marks already-approved records `PROTECTED_APPROVED` so sync previews never silently overwrite approved posts.
- **AI & Publishing Gate**: `buildAiContentFactoryDraft` always emits `status: "draft"`, `requiresHumanApproval: true`, and `billingEnabled: false`.
- **Firestore Security Rules**: `eslint firestore.rules` passes with zero errors.
