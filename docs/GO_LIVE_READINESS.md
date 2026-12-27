# SOCIVI V2.12.1 RC — Go-Live Readiness (Customer Zero Hardening | MP181–MP185)

Date: 2026-12-27  
Release: `2.12.1-rc.1`  
Default UI: Classic `/` | Redesigned UI: `/v2` (shared auth, DB, API, queue, billing disabled)

## 1. 3-Step Customer Zero Experience Diagram

```text
ONE-TIME SETUP (per workspace, Owner/Admin auth required, zero tokens exposed in UI)
  [1. Brand / CIP & Channel] -> [2. Google Sheet & Drive R/W Test] -> [3. Meta Minimal OAuth + Canonical Page + Cadence + Dry-Run]

DAILY OPERATIONS (1 primary action per step, authenticated RBAC + replay nonce + audit log)
  STEP 1: Import Content & Media   --> Check source / dry-run diff / missing assets HOLD ("Thiếu ảnh 03")
       |
       v
  STEP 2: Approve & Schedule       --> Ordered 01->02->03 manifest / revision+hash approval lock / next-code continuation (2–5 slots/day)
       |
       v
  STEP 3: Track & Verify           --> Single POST /feed / mandatory GET readback / GET-only reconcile / Sheet write-back retry ONLY
```

## 2. Gap Matrix (Baseline -> V2.12.1 Customer Zero Hardening)

| Area | Previous Baseline (`2.12.0-rc.1`) | Hardened Release (`2.12.1-rc.1`) | Status |
|---|---|---|---|
| Customer Zero API Auth & RBAC (MP181) | Default `resolveVerifiedWorkspace` allowed preview mutations when auth optional | `allowPreviewWhenAuthOptional: false`, explicit `OWNER_ADMIN_ROLES` / `OWNER_ADMIN_MANAGER_ROLES`, CSRF defense-in-depth separated from auth, `409 REPLAY_DETECTED` nonce guard, `403 CROSS_WORKSPACE_DENIED`, quota & metrics tamper guards, immutable secret-redacted audit log (`GET /audit`) | `IMPLEMENTED_AND_TESTED` |
| 15-Step Customer Zero Workflow (MP182) | 3-step summary only | Persistent 15-step tracked rollout workflow (`GET /workflow`, `POST /workflow/steps/:stepId`, `POST /workflow/reset`) with status, timestamp, actor, verification result, evidenceRef, and UI tracker inside Admin Advanced panel | `IMPLEMENTED_AND_TESTED` |
| Durability & Cold-Start Report (MP183) | Scattered health indicators | `GET /readiness/durability` reporting Firestore active state, cloud media adapters (`CONFIGURATION_REQUIRED` when unset), queue/DLQ/idempotency counts, scheduler heartbeat, backup/rollback snapshots, zero Vercel `/tmp` reliance | `IMPLEMENTED_AND_TESTED`; `CONFIGURATION_REQUIRED` (live Firestore ADC + cloud bucket) |
| 8-Platform Matrix (MP184) | 4-platform contract | All 8 platforms (`facebook_pages`, `instagram_professional`, `tiktok`, `youtube`, `zalo_oa`, `linkedin_org`, `threads`, `x_twitter`) + Google Sheets/Drive status; marks `CONNECTED` strictly only when credentials AND verified account exist in store | `IMPLEMENTED_AND_TESTED`; `CONFIGURATION_REQUIRED` (live OAuth apps) |
| Canonical Publisher (`sociviV211LiveService.ts`) | Multi-photo binary upload, single `POST /feed`, GET readback | Preserved & version synced | `IMPLEMENTED_AND_TESTED` (offline mock); `CONFIGURATION_REQUIRED` (live Meta OAuth) |
| Master Data Importer & Google Sync | HTTPS allowlist, binary Drive read, write-back-only retry | Preserved behind Owner/Admin/Manager RBAC + audit trail | `IMPLEMENTED_AND_TESTED`; `CONFIGURATION_REQUIRED` (live Google OAuth) |

## 3. Honest Live Readiness Checklist

- [ ] `CONFIGURATION_REQUIRED` — Cloud Firestore Admin (`FIREBASE_ADMIN_ENABLED=true`, project/database ADC) & `SOCIVI_STRICT_PROD_PERSISTENCE=true`.
- [ ] `CONFIGURATION_REQUIRED` — Meta OAuth App (`FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `META_REDIRECT_URI`) + verified minimal scopes (`pages_show_list`, `pages_read_engagement`, `pages_manage_posts`).
- [ ] `CONFIGURATION_REQUIRED` — Google OAuth App (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`) + workspace-scoped Sheets/Drive consent.
- [ ] `CONFIGURATION_REQUIRED` — Durable cloud media bucket (`FIREBASE_STORAGE_BUCKET` / Cloudflare R2 / S3).
- [ ] `CONFIGURATION_REQUIRED` — Additional platform OAuth apps (TikTok, YouTube, Zalo OA, LinkedIn, Threads, X).
- [ ] `CONFIGURATION_REQUIRED` — Production secrets (`REQUIRE_BACKEND_AUTH=true`, `CRON_SECRET`, `INBOUND_WEBHOOK_SECRET`, `SOCIVI_TOKEN_ENCRYPTION_KEY`, `SOCIVI_WORKER_SECRET`).
- [ ] `MANUAL_GATE` — Verify visual order (4:5 hero first, 1:1 second, 1:1 third) on one newly approved post on a test Page **before** flipping live rollout. Never republish RWA001.
- [ ] `BLOCKED_IN_SANDBOX` — Remote git commit/push/PR/Vercel Preview deploy (no `.git` directory or remote credentials in sandbox), Firestore Emulator Java tests (`JAVA_MISSING`), headless Playwright screenshots.
