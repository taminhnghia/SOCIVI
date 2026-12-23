# SOCIVI V2.8.0-rc.1 — Security Audit

## Summary
- **Dependency Audit (`bun audit --audit-level=high`)**: **0 high or critical vulnerabilities** across 918 checked packages (4 advisories below `--audit-level=high`, exit code `0`).
- **Repository Security Scan (`npm run security:scan`)**: **251 files checked, 0 critical findings**.
- **Firestore Rules Lint (`eslint firestore.rules`)**: **PASS**.

## Resolved Advisories (MP86)
1. **`xlsx@0.18.5`** (2 high advisories): Completely removed from `package.json`; replaced by `exceljs` (`^4.4.0`), RFC-4180 CSV parsing, and `fflate` zip-safe XML parsing.
2. **`@grpc/grpc-js@1.9.16`** (1 high transitive advisory under `@firebase/firestore`): Pinned to `1.14.7` via `package.json` `overrides`.
3. **`unzipper@0.10.14`** (`GHSA-2756-j7rr-9464`, transitive under `exceljs`): Pinned to `0.12.5` via `package.json` `overrides`.

## Application Safeguards
- **OAuth & Token Vault (MP87)**: PKCE S256 challenge, single-use state with TTL and workspace binding, replay rejection, and AES-256-GCM server-side encryption (raw tokens never returned to client payloads; env vars never infer `CONNECTED`).
- **Publishing Integrity (MP88–MP89)**: Idempotency keys, exclusive worker leases, exponential backoff, dead-letter isolation, published-item reset guards, and zero silent caption truncation.
- **Workspace Isolation**: `/api/socivi/v28` verifies workspaces via `resolveVerifiedWorkspace` and returns HTTP `403` for unallowlisted workspace IDs (covered by HTTP E2E test).
- **Media Validation (MP91)**: Magic-byte header verification rejects spoofed extensions; SHA-256 hashes deduplicate uploads; `durableCloudStored` honestly reports `false` until object storage is configured.
- **Server-Side AI & Billing Safety (MP92)**: Gemini calls run strictly server-side using `process.env.GEMINI_API_KEY` (`store: false`), with zero client API key UI. All drafts require human approval. `billingEnabled=false`.

## Residual Risks / Open Items
- **4 low/moderate transitive advisories** remain below the `--audit-level=high` CI gate. Monitor upstream updates.
- **Live OAuth secrets & provider review**: Production encryption key (`SOCIVI_TOKEN_ENCRYPTION_KEY`) and social OAuth app credentials remain `CONFIGURATION_REQUIRED`.
- **Durable object storage**: Media files currently report `durableCloudStored: false`.
- **Local Emulator**: Requires Temurin Java 21 in CI to run `test:emulator`.
