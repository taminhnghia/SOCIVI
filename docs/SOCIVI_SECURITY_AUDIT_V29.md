# SOCIVI Security Audit — V2.9.0-rc.1

## 1. Automated Scan Results (Measured)
- **`bun audit --audit-level=high`**: **0 vulnerabilities found** (918 packages checked, 4 below `--audit-level=high`, 348ms).
- **`npm run security:scan`**: **256 files checked, 0 critical findings**.
- **`eslint firestore.rules && tsc --noEmit`**: **PASS** (0 errors).

## 2. Security Controls Verified in V2.9
- **Strict Tenant Isolation**: Every V2.9 record path is scoped to `workspaces/{workspaceId}/{collection}/{id}`. Cross-workspace reads, backup restores, and API calls are blocked (`resolveVerifiedWorkspace`).
- **Fail-Closed Durable Storage**: Requesting `firestore` without credentials or running with `SOCIVI_STRICT_PROD_PERSISTENCE=true` throws `DURABLE_PERSISTENCE_REQUIRED` rather than silently using volatile RAM.
- **Secret Redaction in Backups & Logs**: `redactRecordSecrets()` strips tokens, secrets, passwords, API keys, ciphertext, credentials, authorization headers, and **`envelope`** fields (`accessEnvelope` / `refreshEnvelope`) before portable backup export. Structured logs redact secret fields and propagate `x-correlation-id`.
- **Key-Versioned Credential Encryption (MP103)**: AES-256-GCM envelopes (`v1:<keyId>:<iv>:<tag>:<ciphertext>`) protect stored tokens, read legacy V2.8 format transparently, and support zero-downtime key rotation via `SOCIVI_PREVIOUS_ENCRYPTION_KEYS`.
- **OAuth Replay & CSRF Protection (MP103)**: Persistent single-use TTL OAuth state with PKCE S256; replay and expired state attempts are rejected.
- **Webhook Authenticity (MP110)**: Timing-safe HMAC-SHA256 verification (`crypto.timingSafeEqual`) rejects forged inbox webhooks; event IDs deduplicate replays.
- **Input & Route Hardening**: Workflow node categories validated against an explicit allowlist (`V29_WORKFLOW_NODE_CATEGORIES`); `/api/socivi/v29` rate-limited to `240 req/min`; document/workspace IDs validated against path traversal (`isValidKey`).
- **AI Safety (MP106)**: Server-side `@google/genai` only (`store: false`), no API key UI, timeout guard, prohibited-claim check, and draft-only output (never auto-publishes).
- **Publishing Integrity (MP102)**: Monotonic `fencingToken`, lease expiry, stale-worker rejection, and `confirmation_pending` halt prevent duplicate live posts after uncertain network outcomes.

## 3. Open Security / Operational Items
- Configure strong production values for `SOCIVI_TOKEN_ENCRYPTION_KEY`, `INBOX_WEBHOOK_SECRET`, and `CRON_SECRET` before live deployment (`CONFIGURATION_REQUIRED`).
- Run `npm run test:emulator` in CI with Java 21 to verify live Firestore rules execution (`BLOCKED` locally).
- Complete provider OAuth app review prior to switching any social channel from `CONFIGURATION_REQUIRED` / `MANUAL_ONLY` to `CONNECTED`.
