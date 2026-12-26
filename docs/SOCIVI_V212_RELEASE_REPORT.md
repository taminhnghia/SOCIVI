# SOCIVI V2.12.0-rc.1 — Release & Internal Production Readiness Report (MP171–MP180)

- **Version**: `2.12.0-rc.1` (bumped from `2.11.0-rc.1`)
- **Default UI**: Classic V1 at `/` (unchanged)
- **New UI**: `/v2` and `/v2/*` (isolated, opt-in)
- **Commercial Billing**: `billingEnabled = false`
- **Architecture Rule**: Reuses existing canonical stores, workers, queues, and routers — zero database or queue duplication.

## Module Status Matrix

| Module | Status | Notes |
| --- | --- | --- |
| MP171 Architecture & Data Foundation | COMPLETE | Canonical `/api/socivi/v212` router, API version matrix, 8-state content lifecycle validator, migration dry-run & rollback audit trail |
| MP172 Media Library & Binary Storage | COMPLETE (local preview disk) / `CONFIGURATION_REQUIRED` (cloud) | Real binary upload, magic-byte inspection, script/SVG/path-traversal rejection, SHA-256 verification, image/video/audio previews, rename, download, delete, retry. R2/S3/Firebase Storage stay honestly marked `CONFIGURATION_REQUIRED` until env vars are provided. |
| MP173 Publishing Engine Governance | COMPLETE (internal) / `CONFIGURATION_REQUIRED` (live social API) | 8-platform payload limits, deterministic idempotency keys, heartbeat/DLQ summary; never simulates live publish success |
| MP174 Social Connections & OAuth | COMPLETE (framework) / `CONFIGURATION_REQUIRED` (provider credentials) | 8-platform matrix (`Facebook Pages`, `Instagram Business`, `TikTok`, `YouTube`, `Zalo OA`, `LinkedIn`, `Threads`, `X`) with exact 6 states (`CONNECTED`, `EXPIRED`, `RECONNECT_REQUIRED`, `PERMISSION_REQUIRED`, `NOT_CONFIGURED`, `ERROR`), PKCE S256 & single-use CSRF state verifier, zero frontend tokens |
| MP175 Security & Multi-Tenant | COMPLETE | Extended 8-role RBAC matrix (`owner`, `admin`, `manager`, `editor`, `creator`, `analyst`, `approver`, `viewer`), self-escalation guard, same-origin mutation guard, PII masking helper, `POST /api/auth/logout-all` device revocation, fail-closed production guard evaluator |
| MP176 AI Studio & Prompt Factory | COMPLETE (local/API) / `CONFIGURATION_REQUIRED` (live Gemini key if unset) | Explicit `engineUsed` badge (`Gemini` vs `Local Fallback`), bilingual Prompt Library (`/api/socivi/v212/ai/prompts`), budget/usage card |
| MP177 Social Inbox & CRM | COMPLETE (internal CRM) / `CONFIGURATION_REQUIRED` (live Meta messaging) | Deterministic lead scoring, pipeline stages, follow-up reminder date, consent toggle, segment filter, masked PII CSV export, live send strictly permission-gated |
| MP178 Analytics & BI | COMPLETE (internal) / `CONFIGURATION_REQUIRED` (provider Insights) | Real CSV, JSON, and PDF (`jspdf`) exports, AI usage & estimated cost card, freshness timestamp, strict `internal` vs `provider_api` attribution, explicit `Unavailable` for live reach/impressions/ROI |
| MP179 UI/UX & Pure VI/EN | COMPLETE | Flat `#101C35` / `#2DD4BF` / `#6366F1` / `#F8FAFC` palette, zero gradients, scoped `.socivi-v2-root` with zero `!important`, pure VI and pure EN labels across upgraded V2 views |
| MP180 Final QA & Release Sync | COMPLETE (sandbox checks) / `BLOCKED` (git push, Vercel deploy, Java emulator) | Version synced to `2.12.0-rc.1`; this sandbox has no `.git` directory/remote credentials and no Java runtime for Firestore Emulator |

## Required Environment Variables for Live Production
- `REQUIRE_BACKEND_AUTH=true`
- `CRON_SECRET`, `INBOUND_WEBHOOK_SECRET`, `TOKEN_ENCRYPTION_KEY`
- `GEMINI_API_KEY` (for live Gemini generation)
- `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `META_REDIRECT_URI` (and optional TikTok, Google/YouTube, Zalo OA, LinkedIn, Threads, X keys)
- `CLOUDFLARE_R2_*` or `S3_*` or `FIREBASE_STORAGE_BUCKET` (for durable cloud binary media storage)

## Environment & Test Disclosures
- Local `.git` repository / remote GitHub push / Vercel deployment access: **NOT AVAILABLE in this sandbox** (never claimed as pushed or deployed).
- Firestore Emulator suite: **BLOCKED** (`JAVA_MISSING`).
- Automated headless browser screenshot capture across `1440 / 1024 / 768 / 390 / 360`: not executed in this sandbox; responsive Tailwind layouts verified statically.

## TIM Internal Acceptance Checklist
1. Switch between Classic `/` and `/v2` without losing session or workspace data.
2. Upload a real PNG/MP4/MP3 in `/v2/media`, verify preview, rename, SHA-256 check, download, and delete.
3. Export a Graphic from `/v2/create` directly into `/v2/media`.
4. Confirm AI Studio discloses whether Gemini or local fallback produced each response.
5. Verify `/v2/connections` lists all 8 platforms honestly as `NOT_CONFIGURED` until OAuth secrets are set.
6. Verify `/v2/analytics` exports CSV, JSON, and PDF while keeping live reach/impressions/ROI honestly marked `Unavailable`.
7. Verify `/v2/team` displays all 8 roles and `Logout all devices` revokes server sessions.
