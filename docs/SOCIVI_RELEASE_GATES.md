# SOCIVI V3.0 — Release Gates & Honest Status Report

Baseline on disk: `2.13.1` | Target Release: `3.0.0` (NOT yet live commercially)
Flags: `billingEnabled = false`, `SOCIVI_AUTO_LIVE_PUBLISH = false`, `pricingPublished = false`, `trialDays = null` (pending TIM approval).

## Gate Summary

| Gate | Scope | Code Status | External / Live Status |
| :--- | :--- | :--- | :--- |
| **Gate A** | PWA Service Worker fallback denylist (`/api`, `/webhooks`, `/oauth`, `/assets`, `/health`, `/ready`), `NetworkOnly` runtime caching, V3 brand & single commercial config, `index.html` metadata | `PASS` | `MANUAL_VERIFICATION_REQUIRED` (verify live headers/SW on `socivi.vercel.app`) |
| **Gate B** | 16-Page canonical registry (all disabled/manual by default), REAL P11 `Hàng đợi xuất bản` A:V 22-column contract (`post_code`..`notes`), private Drive binary/magic-byte/SHA-256 verification, durable atomic dispatch marker (`MEDIA_CHANGED` + duplicate block), dry-run scheduler tick, GET readback + `NEEDS_VISUAL_REVIEW` + exact-row `R:V` writeback, `RWA001–RWA004` repost block, `RWA005` HOLD block, ROAR Master V2.5 pricing tiers | `PASS` (V2.14.1) | `BLOCKED` / `CONFIGURATION_REQUIRED` (requires live Google OAuth, Meta token, PR #1 remote diff check) |
| **Gate C** | Server-side durable Consent & suppression engine (client flags ignored; simulation labeled `dryRun: true, authoritative: false`), Customer 360 safe merge from verified server persistence (no client-supplied `verifiedPhone`/`verifiedEmail`), Brand Brain freshness & prompt-injection guard, 9-role AI Sales Agent (`SUGGEST_ONLY` default), immutable quotation snapshot & VAT gate, official PayOS canonical HMAC-SHA256 webhook contract + atomic durable replay protection, 8-channel capability matrix | `PASS` (V2.14.1) | `CONFIGURATION_REQUIRED` (no live Zalo/WhatsApp/Viber/PayOS/SMTP keys in sandbox) |
| **Gate D** | Clean `SocialFlow` branding from commercial landing, remove conflicting 14-day trial text & fabricated `-68%` quote, frame ROAR Coffee as `PILOT_IN_PROGRESS`, upgrade B2B calculator with ROAR V2.5 tiers & explicit consent checkbox, Customer Zero UI wired to real readiness/registry/capabilities APIs | `PASS` (pre-release aligned) | `MANUAL_VERIFICATION_REQUIRED` (commercial launch awaits TIM approval) |

## Honest Sandbox Limitations
- `test:emulator`: `NOT_RUN` (`JAVA_MISSING` in sandbox).
- GitHub PR #1 remote diff/merge, GitHub Actions CI run, and Vercel production deploy: `NOT_RUN` (no `.git`/GitHub/Vercel credentials in sandbox).
- Live Meta/Google/R2/PayOS/Zalo/WhatsApp calls: `CONFIGURATION_REQUIRED`.
- See `docs/DATA_HYGIENE_AND_SETUP.md` for runtime data hygiene audit and One-Time Setup checklist.

