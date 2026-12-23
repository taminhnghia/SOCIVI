# SOCIVI V2.7.0-rc.1 — Operator & User Guide

SOCIVI V2.7 preserves the 8 primary + 6 admin workspaces while adding 6 practical operational panels wired directly into live backend endpoints.

## New V2.7 Panels & Where to Find Them

1. **Settings → CI/CD, Vercel & Firebase Readiness (V2.7)**
   - Inspect live Bun `1.4.5` / Node `22` lockfile alignment, Vercel API/SPA/cron checks, Firestore rules & index presence, and the `LIVE` mode gate status.
2. **Integrations → Official API Connection Matrix (6 States)**
   - Review all 7 core platforms with honest states: `CONNECTED`, `CONFIGURATION_REQUIRED`, `TOKEN_EXPIRED`, `PERMISSION_REQUIRED`, `MANUAL_ONLY`, or `UNSUPPORTED`, plus missing environment variable names.
3. **Calendar → Smart Content Calendar & Conflict Detection**
   - Filter by channel or status, spot channel+hour schedule collisions and 14-day gap days, move a post to a new timestamp, duplicate as a draft, or cancel a schedule in one click.
4. **Content → Content Master Sync Preview (Dry-Run)**
   - Paste JSON rows to preview `CREATE`, `UPDATE`, `PROTECTED_APPROVED`, and `INVALID` actions across 15 canonical fields. Approved items are never silently overwritten.
5. **AI Studio → AI Content Factory (Draft-Only)**
   - Enter any topic to generate a bilingual caption pair (VI/EN), hashtags, flat editorial image prompt, and 3-beat video script outline grounded in Brand DNA. Every output stays a draft requiring explicit human approval.
6. **Agency → ROAR Coffee & 14-Brand NEXO Ecosystem Pilots**
   - View ROAR Coffee's 5 configurable content series (`CJ`, `RWM`, `RCF` *ROAR Coffee Fast*, `J`, `NP`) alongside all 14 isolated NEXO ecosystem brands.

## Localization & Modes

- Switch seamlessly between Vietnamese (`VI`) and English (`EN`) and between Light and Dark themes.
- `billingEnabled` stays `false` during internal operations.
