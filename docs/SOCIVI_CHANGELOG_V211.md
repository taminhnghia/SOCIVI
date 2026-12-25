# SOCIVI Changelog — V2.11.0-rc.1 (MP131–MP140)

**Previous version**: `2.10.0-rc.1`
**Current version**: `2.11.0-rc.1`

## Key Changes

### MP131 — Canonical Architecture Consolidation & Demo Guard
- Documented canonical single-source-of-truth domain map (`V211_CANONICAL_DOMAINS`).
- Added `isDemoContentItem` guard blocking demo/seed/sample content from live publishing queues (`DEMO_CONTENT_BLOCKED`).

### MP132 — Meta Graph API OAuth & Page Verification
- Added configurable `META_GRAPH_API_VERSION` (default `v21.0`) and `getMetaGraphApiBase(env)` in `server/integrations/social/providers.ts`.
- Added video upload branch (`/{pageId}/videos`) to `FacebookPagesProvider`.
- Implemented `buildMetaOAuthConfig`, `exchangeFacebookCodeAndDiscoverPages`, and `assignVerifiedFacebookPage` in `server/services/sociviV211LiveService.ts`.
- Exposed token-free endpoints `GET /api/socivi/v211/meta/config`, `POST /api/socivi/v211/meta/oauth/exchange`, and `POST /api/socivi/v211/meta/pages/assign`.

### MP133 — Trusted Provider Publisher & Closed Confirm Bypass
- Implemented `createCanonicalProviderPublisher` enforcing workspace ownership, approval, non-demo content, AES-256-GCM credential decryption, rate-limit `429` retry-after handling, permalink lookup, optional first comment, and `uncertain` outcome halting on network reset or missing post ID.
- Injected `createCanonicalProviderPublisher` into `POST /api/socivi/v210/worker/tick`.
- Fixed a real decryption return-value bug in `sociviV211LiveService.ts` where `decryptCredentialVersioned` returns a `string` directly (caught by `tsc --noEmit`).
- Hardened both `POST /api/socivi/v29/queue/:jobId/confirm` and `POST /api/socivi/v210/worker/jobs/:jobId/confirm` to return `403 PROVIDER_VERIFICATION_REQUIRED` rather than letting worker auth alone establish `verifiedByProvider`.

### MP134 — Server-Side Cloud Media Object Verification
- Implemented `verifyCloudMediaObjectServerSide` checking workspace `objectKey` prefix, ticket expiry, remote existence, exact byte size, magic-byte MIME signature, and SHA-256 checksum before marking `durableCloudStored: true`.
- Implemented `cleanupExpiredUploadTickets` and wired `POST /api/socivi/v210/media/upload-ticket/:ticketId/verify` and `POST /api/socivi/v211/media/tickets/{cleanup,:ticketId/verify}` (removing the old `remoteObjectVerified: false` stub).

### MP135 — Durable Multi-Instance Replay Protection & Split Health
- Added `verifyAndConsumeDurableWorkerNonce` to `server/middleware/workerAuth.ts`, storing consumed nonces in workspace-scoped `idempotencyRecords`.
- Wired durable nonce verification into `/worker/tick`, `/worker/jobs/:jobId/confirm`, and V2.9 `/queue/:jobId/confirm`.
- Added `getSplitRuntimeHealth` separating `schedulerHealth` from `providerPublishingHealth`; updated `providerPublishingHealth` to prioritize `consecutiveFailures > 0` as `FAILED`.

### MP138 — Raw-Body Meta Webhook HMAC & Honest Page Insights
- Added `verify` hook to `express.json({ limit: "2mb" })` in `server.ts` preserving exact UTF-8 `rawBody`.
- Implemented timing-safe `verifyMetaRawWebhookSignature`, deduplicated `ingestMetaWebhookEvent`, and `fetchFacebookPageInsights` keeping `internalOperational` and `providerReported` metrics strictly separated.

### MP140 — Go-Live Center UI & Full Release Alignment
- Added flat bilingual VI/EN `SociviV211GoLiveCenterPanel` (`src/features/socivi/SociviV211Panels.tsx`) wired into `SociviOsHub.tsx`.
- Added 11-check `GET /api/socivi/v211/go-live-center` using exact 6 status categories.
- Added V2.11 test suite (`tests/socivi-v211.test.ts`, 8 tests including HTTP E2E on port `3098`) and registered `test:v211` in `package.json`.
- Bumped active runtime, UI, CI, and test assertions from `2.10.0-rc.1` to `2.11.0-rc.1` (while keeping `billingEnabled = false`).
