# SOCIVI V2.1 — Feature Matrix (`2.1.0-rc.1`)

| Domain | Feature | Status | Honest Mode / Notes |
| --- | --- | --- | --- |
| MP03 Security | Server-side tenant isolation (`workspaceGuard`) | Implemented & Tested | `401` when `REQUIRE_BACKEND_AUTH=true`; `403` on cross-workspace override |
| MP03 Security | `CRON_SECRET` enforcement | Implemented & Tested | Enforced when configured or `REQUIRE_CRON_SECRET=true` |
| MP03 Security | Inbound HMAC webhook verification | Implemented & Tested | Enforced when secret set or `LIVE` mode |
| MP03 Persistence | `schemaVersion: 2`, migration, backup/restore | Implemented & Tested | `file-atomic` on Node; `memory-ephemeral` warning on Vercel without Firestore |
| MP03 Scheduler | Multi-mode scheduler (`vercel-cron-daily`, `github-actions`, `external-cron`, `dedicated-worker`) | Implemented & Tested | Default TZ `Asia/Ho_Chi_Minh`; daily cron discloses `ready24x7: false` |
| MP04 UI/UX | 9-item unified navigation + 3 modes (`Simple`, `Pro`, `Agency`) | Implemented | All 16 legacy views accessible via contextual submenus |
| MP04 UI/UX | Collapsible sidebar, `Ctrl+K` search, Quick Create, Favorites, Recent, Breadcrumbs | Implemented | Favorites & Recent persisted in `localStorage` |
| MP05 Magic Upload | 7-step guided workflow (`Upload → Schedule`) | Implemented & Tested | Supports XLSX, CSV, JSON, TXT, MD, ZIP, `.socivi.zip` |
| MP05 Magic Upload | Variant parser (`-01/-02/-03`, `_1`, `-video`, `-cover`) | Implemented & Tested | Stress-tested: 150 items + 450 images (450 links) |
| MP05 Media Storage | 4 adapters (`local_meta`, `firebase_storage`, `cloudflare_r2`, `s3_compatible`) | Implemented & Tested | Paid adapters disabled until env vars configured |
| MP06 OnePost | 11 official provider adapters | Preserved | Honest states; no fabricated live publishing |
| MP07 Flow Studio | 30 nodes, 30 templates, AI draft mode, 8 AI Agents | Enhanced & Tested | `n8nCompatible: false`; `autonomousPublishAllowed: false`; cost/scope metadata |
| MP08 Ecosystem | 10 named contracts + 9 standardized business events | Implemented & Tested | HMAC-signed contract events, SHA-256 hashed scoped API keys |
| MP09 Analytics | Unified honest dashboard (`N/A` for unavailable live metrics) | Implemented | Zero fabricated reach/engagement/revenue |
| MP10 SaaS | 6 plans (`Free`→`Enterprise`), quota metering, feature flags | Implemented & Tested | `billingEnabled: false` (no auto-billing) |
| Pilot | ROAR Coffee & NEXO Pilot (`roar-coffee-pilot`) | Implemented & Tested | 9 series incl. `NEXO Social`, 9 codes incl. `NX`, `4:5 / 1:1 / 1:1` packs, `DEMO` |
| Firebase Rules | Firestore Emulator tests | **BLOCKED** | Java 11+ not installed in container environment |
