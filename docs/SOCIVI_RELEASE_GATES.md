# SOCIVI V3.0 — Release Gates & Honest Status Report

Baseline on disk: `2.13.1` | Target Release: `3.0.0` (NOT yet live commercially)
Flags: `billingEnabled = false`, `SOCIVI_AUTO_LIVE_PUBLISH = false`, `pricingPublished = false`, `trialDays = null` (pending TIM approval).

## Gate Summary

| Gate | Scope | Code Status | External / Live Status |
| :--- | :--- | :--- | :--- |
| **Gate A** | PWA Service Worker fallback denylist (`/api`, `/webhooks`, `/oauth`, `/assets`, `/health`, `/ready`), `NetworkOnly` runtime caching, V3 brand & single commercial config, `index.html` metadata | `PASS` | `MANUAL_VERIFICATION_REQUIRED` (verify live headers/SW on `socivi.vercel.app`) |
| **Gate B** | 16-Page canonical registry (all disabled/manual by default) + 35-slot Operations Registry (16 `VERIFIED_IN_MASTER` with `sociviOAuthVerified: false`, 19 `HOLD_MISSING_DESTINATION`), REAL P11 `Hàng đợi xuất bản` A:V 22-column contract, `SINGLE_IMAGE` & `THREE_IMAGE_CAROUSEL`, normalized QC, 9:1 mix planner, atomic leased dispatch marker + stale-lease `PROVIDER_UNCERTAIN`, `executePublishingPipelineStep()` POST -> GET readback -> `NEEDS_VISUAL_REVIEW` -> `WRITEBACK_PENDING`, authenticated `POST /rwa/visual-review`, private answer comment jobs (C208 protected), ICT digest snapshot (`08:30 / 13:30 / 21:00`, `autoSent: false`), `RWA001–RWA005` & `C208` repost block, ROAR Master V2.5 pricing tiers | `PASS` (V2.14.2) | `BLOCKED` / `CONFIGURATION_REQUIRED` (requires live Google OAuth, Meta token, Firebase ADC env, PR #1 remote diff check) |
| **Gate C** | Server-side durable Consent & suppression engine (client flags ignored; simulation labeled `dryRun: true, authoritative: false`), Customer 360 safe merge from verified server persistence (no client-supplied `verifiedPhone`/`verifiedEmail`), Brand Brain freshness & prompt-injection guard, 9-role AI Sales Agent (`SUGGEST_ONLY` default), immutable quotation snapshot & VAT gate, official PayOS canonical HMAC-SHA256 webhook contract + atomic durable replay protection, 8-channel capability matrix | `PASS` (V2.14.1) | `CONFIGURATION_REQUIRED` (no live Zalo/WhatsApp/Viber/PayOS/SMTP keys in sandbox) |
| **Gate D** | Clean `SocialFlow` branding from commercial landing, remove conflicting 14-day trial text & fabricated `-68%` quote, frame ROAR Coffee as `PILOT_IN_PROGRESS`, upgrade B2B calculator with ROAR V2.5 tiers & explicit consent checkbox, Customer Zero UI wired to real readiness/registry/operations digest/capabilities APIs | `PASS` (V2.14.2) | `MANUAL_VERIFICATION_REQUIRED` (commercial launch awaits TIM approval) |

## Honest Sandbox Limitations
- `test:emulator`: `NOT_RUN` (`JAVA_MISSING` in sandbox).
- GitHub PR #1 remote diff/merge, GitHub Actions CI run, and Vercel production deploy: `NOT_RUN` (no `.git`/GitHub/Vercel credentials in sandbox).
- Live Meta/Google/R2/PayOS/Zalo/WhatsApp calls: `CONFIGURATION_REQUIRED`.
- See `docs/DATA_HYGIENE_AND_SETUP.md` (updated for exact `firebaseAdmin.ts` env contract) and `docs/SOCIVI_V2142_RELEASE_REPORT.md` for full 14-section V2.14.2 hardening report.


