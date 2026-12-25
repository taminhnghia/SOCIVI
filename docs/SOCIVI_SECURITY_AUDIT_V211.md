# SOCIVI Security Audit — V2.11.0-rc.1

- **Static Security Scan**: 263 files checked, **0 critical findings** (`npm run security:scan`)
- **Dependency Advisories**: **0 high/critical vulnerabilities** across 918 packages (`bun audit --audit-level=high`; 4 below `--audit-level=high`)
- **TypeScript & Firestore Rules Lint**: **0 errors** (`eslint firestore.rules && tsc --noEmit`)

## Key Security Controls Enforced in V2.11

1. **No Forged Publishing Proof (MP133)**: Worker authentication alone no longer sets `verifiedByProvider = true`. Both `/api/socivi/v29/queue/:jobId/confirm` and `/api/socivi/v210/worker/jobs/:jobId/confirm` reject direct confirmation claims with `403 PROVIDER_VERIFICATION_REQUIRED` and write an audit event.
2. **Durable Multi-Instance Replay Protection (MP135)**: Worker nonces are persisted inside workspace-scoped `idempotencyRecords` via `verifyAndConsumeDurableWorkerNonce`, blocking replayed requests across serverless cold starts and parallel instances.
3. **Demo Content Isolation (MP131/MP140)**: `createCanonicalProviderPublisher` blocks any item matching demo/seed/sample markers (`DEMO_CONTENT_BLOCKED`) before invoking external provider APIs.
4. **Raw-Body Webhook Verification (MP138)**: `express.json` preserves exact UTF-8 `rawBody` for timing-safe HMAC-SHA256 verification against `X-Hub-Signature-256`. Whitespace tampering and forged signatures fail with `401`.
5. **Server-Side Media Integrity Verification (MP134)**: Upload tickets enforce workspace-scoped `objectKey` prefixes, expiry, remote existence, byte size, magic-byte file signature, and SHA-256 checksum before marking `durableCloudStored: true`.
6. **Zero Secret / Token Leakage (MP132)**: Page access tokens are encrypted at rest with versioned AES-256-GCM (`SOCIVI_TOKEN_ENCRYPTION_KEY`) and never returned by `assignVerifiedFacebookPage` or `/api/socivi/v211/meta/config`. OAuth exchange and Page assignment require an authenticated admin or publisher session.
7. **Uncertain Outcome Safety (MP133)**: Network resets and HTTP 200 responses lacking a post ID transition to `uncertain` (`confirmation_pending`) rather than triggering blind duplicate retries.

## Bugs Found & Fixed During V2.11 Audit

- **Credential decrypt return type mismatch**: `createCanonicalProviderPublisher` and `fetchFacebookPageInsights` initially accessed `.plaintext` on `decryptCredentialVersioned(...)`, which returns a `string`. Caught by `tsc --noEmit` and fixed; regression test now asserts the exact decrypted token appears in the outgoing POST body.
- **Provider health masking recent failures**: `getSplitRuntimeHealth` initially checked `lastSuccessAt` before `consecutiveFailures > 0`. Reordered so recent failures always surface as `FAILED`.
- **Stale direct confirm bypass & media stub**: Closed `verifiedByProvider: worker.authSource === "worker_secret"` in both V2.9 and V2.10 confirm routes and replaced the `remoteObjectVerified: false` stub with `verifyCloudMediaObjectServerSide`.

## Open Operational Prerequisites (NOT Code Vulnerabilities)

- External credentials remain unconfigured in this workspace (`CONFIGURATION_REQUIRED`): `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `META_REDIRECT_URI`, `SOCIVI_WORKER_SECRET` / `CRON_SECRET`, `SOCIVI_TOKEN_ENCRYPTION_KEY`, `FIREBASE_STORAGE_BUCKET`, `INBOX_WEBHOOK_VERIFY_TOKEN`, `GEMINI_API_KEY`.
- Local Firestore Emulator verification is blocked by missing Java (`JAVA_MISSING`) and executes in CI on Temurin Java 21.
