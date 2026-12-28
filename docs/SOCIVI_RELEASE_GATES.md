# SOCIVI V3.0 — Release Gates & Honest Status Report

Baseline on disk: `2.13.1` | Target Release: `3.0.0` (NOT yet live commercially)
Flags: `billingEnabled = false`, `SOCIVI_AUTO_LIVE_PUBLISH = false`, `pricingPublished = false`, `trialDays = null` (pending TIM approval).

## Gate Summary

| Gate | Scope | Code Status | External / Live Status |
| :--- | :--- | :--- | :--- |
| **Gate A** | PWA Service Worker fallback denylist (`/api`, `/webhooks`, `/oauth`, `/assets`, `/health`, `/ready`), `NetworkOnly` runtime caching, V3 brand & single commercial config, `index.html` metadata | `PASS` | `MANUAL_VERIFICATION_REQUIRED` (verify live headers/SW on `socivi.vercel.app`) |
| **Gate B** | 16-Page canonical registry (all disabled/manual by default), P11 `Hàng đợi xuất bản` A:V parser/validator, `RWA001–RWA004` repost block, `RWA005` HOLD block, idempotency key + `MEDIA_CHANGED`, visual review gate, writeback-only retry, ROAR Master V2.5 pricing tiers | `PASS` | `BLOCKED` / `CONFIGURATION_REQUIRED` (requires live Google OAuth, Meta token, PR #1 diff check) |
| **Gate C** | Consent & suppression engine (pre-dispatch + quiet hours + frequency cap), Customer 360 safe merge (no name-only merge), Brand Brain freshness & prompt-injection guard, 9-role AI Sales Agent (`SUGGEST_ONLY` default), immutable quotation snapshot & VAT gate, PayOS/VietQR HMAC/replay/amount verification, 8-channel capability matrix | `PASS` | `CONFIGURATION_REQUIRED` (no live Zalo/WhatsApp/Viber/PayOS/SMTP keys in sandbox) |
| **Gate D** | Clean `SocialFlow` branding from commercial landing, remove conflicting 14-day trial text & fabricated `-68%` quote, frame ROAR Coffee as `PILOT_IN_PROGRESS`, upgrade B2B calculator with ROAR V2.5 tiers & explicit consent checkbox | `PASS` (pre-release aligned) | `MANUAL_VERIFICATION_REQUIRED` (commercial launch awaits TIM approval) |

## Honest Sandbox Limitations
- `test:emulator`: `NOT_RUN` (`JAVA_MISSING` in sandbox).
- GitHub PR #1 remote diff/merge, GitHub Actions CI run, and Vercel production deploy: `NOT_RUN` (no `.git`/GitHub/Vercel credentials in sandbox).
- Live Meta/Google/R2/PayOS/Zalo/WhatsApp calls: `CONFIGURATION_REQUIRED`.
