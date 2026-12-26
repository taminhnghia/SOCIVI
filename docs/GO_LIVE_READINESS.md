# SOCIVI V2.12 RC — Go-Live Readiness (Customer Zero | MP171–MP185)

Date: 2026-12-26  
Release: `2.12.0-rc.1`  
Default UI: Classic `/` | Redesigned UI: `/v2` (shared auth, DB, API, queue, billing disabled)

## 1. 3-Step Customer Zero Experience Diagram

```text
ONE-TIME SETUP (per workspace, zero tokens exposed in UI)
  [1. Brand / CIP & Channel] -> [2. Google Sheet & Drive R/W Test] -> [3. Meta Minimal OAuth + Canonical Page + Cadence + Dry-Run]

DAILY OPERATIONS (1 primary action per step)
  STEP 1: Import Content & Media   --> Check source / dry-run diff / missing assets HOLD ("Thiếu ảnh 03")
       |
       v
  STEP 2: Approve & Schedule       --> Ordered 01->02->03 manifest / revision+hash approval lock / next-code continuation (2–5 slots/day)
       |
       v
  STEP 3: Track & Verify           --> Single POST /feed / mandatory GET readback / GET-only reconcile / Sheet write-back retry ONLY
```

## 2. Gap Matrix (Baseline -> Upgraded V2.12 Customer Zero)

| Area | Previous Baseline (`2.11.0-rc.1`) | Upgraded Customer Zero (`2.12.0-rc.1`) | Status |
|---|---|---|---|
| Canonical Publisher (`sociviV211LiveService.ts`) | Text + optional link on `/feed`, no multi-photo/video gating, no mandatory readback | Multi-photo binary upload (`published=false`), durable ID checkpoints, **EXACTLY ONE** `POST /feed` with versioned `attached_media` policy, exact VI–EN caption preservation, mandatory `GET` readback, no text-only fallback, no blind retry on timeout/5xx/lost ack | `IMPLEMENTED_AND_TESTED` (offline mock); `CONFIGURATION_REQUIRED` (live Meta OAuth) |
| Meta Provider Adapter (`providers.ts`) | Single media URL, timeout-only `confirmation_pending` | All 5xx & post-POST network resets return `confirmation_pending` (`retryable: false`) | `IMPLEMENTED_AND_TESTED` |
| Master Data Importer (`sociviV29EnterpriseService.ts`) | Empty `mediaFilenames`/`matchedMediaIds`, `scheduledAt: null`, hardcoded `googleSheetsStatus` | Maps `mediaFilenames`, `matchedMediaIds` (`drive:*` or local), `scheduledAt` UTC (timezone-aware), `captionEn`, protects approved/scheduled/published/confirmation_pending rows, flags missing assets `HOLD`, dry-run diff & rollback, dynamic honest Sheets status | `IMPLEMENTED_AND_TESTED` |
| Native Google Sheets / Drive Adapter | Missing | `googleWorkspaceSyncService.ts`: strict HTTPS Google URL validation, private Drive binary byte reads (`alt=media`), shortcut/trash/MIME checks, R/W permission probe, write-back-only retry queue (ZERO repost) | `IMPLEMENTED_AND_TESTED`; `CONFIGURATION_REQUIRED` (live Google OAuth) |
| Ordered Media Manifest & RWA001 Lesson | Unstructured filename arrays | Immutable manifest (`orderIndex`, `sha256`, magic MIME, aspect 4:5 + 1:1 + 1:1, rights, CIP), single-slot recovery, separated `providerUploadOrder` vs `attachedMediaOrder` policy (reverse order stays unverified pilot hypothesis -> `NEEDS_VISUAL_REVIEW`) | `IMPLEMENTED_AND_TESTED` |
| Slot Planner, Next-Code & Render Quota | Basic queue | `computeNextContentCode` (never resets to 001 when history exists), 2–5 slots/day `Asia/Ho_Chi_Minh` -> UTC, P11 max 2 QC'd videos/day, shortage alerts, Dot 150 attempts/day quota ledger (incl. retries) | `IMPLEMENTED_AND_TESTED` |
| `/v2` Customer Zero Experience | 15 full views | Streamlined 4-card + 3-step `V2CustomerZeroHub` inside `/v2` Home, one-time onboarding modal, collapsed Admin Advanced panel, pure VI/EN | `IMPLEMENTED_AND_TESTED` |
| Multiplatform / TIM Tech Hub Contract | Scattered metadata | Canonical registry contract (`DEMO / MANUAL / CONFIGURATION_REQUIRED / VERIFIED_LIVE`), per-platform media/9:16 limits | `IMPLEMENTED_AND_TESTED` |
| Sanitized 200/600 Fixture | Small seeds | `generateSanitizedCustomerZeroFixture()` (200 codes, 600 image manifests, 19 project slots, zero real customer IDs) | `IMPLEMENTED_AND_TESTED` |

## 3. Honest Live Readiness Checklist

- [ ] `CONFIGURATION_REQUIRED` — Meta OAuth App (`FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `META_REDIRECT_URI`) + verified minimal scopes (`pages_show_list`, `pages_read_engagement`, `pages_manage_posts`).
- [ ] `CONFIGURATION_REQUIRED` — Google OAuth App (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`) + workspace-scoped Sheets/Drive consent.
- [ ] `CONFIGURATION_REQUIRED` — Durable cloud media bucket (`FIREBASE_STORAGE_BUCKET` / R2 / S3).
- [ ] `CONFIGURATION_REQUIRED` — `GEMINI_API_KEY` for live Gemini/Veo calls (local fallback stays clearly labeled).
- [ ] `CONFIGURATION_REQUIRED` — Production secrets (`REQUIRE_BACKEND_AUTH=true`, `CRON_SECRET`, `INBOUND_WEBHOOK_SECRET`, `SOCIVI_TOKEN_ENCRYPTION_KEY`, `SOCIVI_WORKER_SECRET`).
- [ ] `MANUAL_GATE` — Verify visual order (4:5 hero first, 1:1 second, 1:1 third) on one newly approved post on a test Page **before** flipping live rollout. Never republish RWA001.
- [ ] `BLOCKED_IN_SANDBOX` — Remote git branch/PR/Vercel Preview deploy (no `.git` directory or remote credentials in sandbox), Firestore Emulator Java tests (`JAVA_MISSING`), headless Playwright 5-viewport screenshots.

### Customer-zero RWA three-photo worker
The authenticated worker tick uses the scoped private Google adapter. Bind the existing Google OAuth client and refresh token (Drive read-only, Sheets read/write) to the exact workspace, canonical Page, Sheet and channel folder using the five SOCIVI_GOOGLE_* / SOCIVI_PILOT_PAGE_ID variables from .env.example. No client credentials or public file links are needed. Keep live publishing off until an authorized fresh pilot.

The exact A:V "Hàng đợi xuất bản" queue schema is required. Approval, QC, AUTO, ready status, Page, caption, schedule and approved file IDs must match. Images must be PNGs named CODE-01.png, CODE-02.png, CODE-03.png, 1080x1350 then two 1080x1080, in the article folder inside the channel folder. RWA001/002 are already published; never dispatch them again.

A durable workspace/Page/code dispatch marker prevents a second feed request even after an expired lease. Photo checkpoints are bound to the media fingerprint. Provider readback without visual review leaves NEEDS_VISUAL_REVIEW. An authorized publisher opens the actual post, confirms displayed photo order, then POST /api/socivi/customer-zero/pilot/review with exact jobId, postId and visualOrderConfirmed=true. This uses GET-only provider readback and exact-row Sheet writeback. Sheet errors retry only the Sheet. Alternate ordering policies are hypotheses, not proof of Facebook display order. No bulk activation in this patch.
