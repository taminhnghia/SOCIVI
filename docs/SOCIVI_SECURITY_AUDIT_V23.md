# SOCIVI Security Audit V2.3 (`2.3.0-rc.1`)

## Controls Verified in Code
1. **Workspace Isolation & Allowlisted DEMO Boundary:** Every workspace-scoped API calls `resolveVerifiedWorkspace()`. Unauthenticated callers can only reach `default`, `demo`, `roar-coffee-pilot`, and `nexo-pilot`; arbitrary workspace IDs return `403`.
2. **Experience Mode Separation:** `Simple`, `Professional`, and `Agency` modes are UI display preferences only and never bypass server authorization.
3. **Human Approval Gates:** `validateLifecycleTransition()` blocks scheduling/dispatching unapproved items in LIVE mode. All 10 AI roles have `autonomousPublishAllowed: false`.
4. **URL & Upload Hygiene:** Manual publish confirmation URLs accept `https://` or `http://` only. ZIP/DOCX imports reject path traversal, executable/script extensions, oversized payloads, and excessive compression ratios.
5. **Credential Safety:** Secrets stay strictly server-side in `process.env`; `.socivi.zip` exports exclude all credentials.

## Remaining Risks & Actions Required Before Full LIVE Rollout
- Configure `REQUIRE_BACKEND_AUTH=true` and real Firebase Admin credentials on production deployments.
- Complete live Firestore Security Rules emulator verification in a CI environment with Java 11+.
- Complete official OAuth app review and token rotation monitoring for Meta, TikTok, YouTube, LinkedIn, and Zalo OA.
- Migrate all remaining legacy `defaultPlatformStore` callers to the durable Firestore repository backend for serverless scale.
