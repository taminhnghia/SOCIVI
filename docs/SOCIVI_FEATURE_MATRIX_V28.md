# SOCIVI V2.8.0-rc.1 — Feature Matrix (MP86–MP100)

| Mega Prompt | Capability | Status | Verification / Notes |
|---|---|---|---|
| **MP86** | Dependency security & CI recovery (`xlsx` → `exceljs` + `fflate`, `@grpc/grpc-js@1.14.7`, `unzipper@0.12.5`, Bun `1.4.5` frozen lockfile) | `VERIFIED` | `bun audit --audit-level=high`: **0 vulnerabilities (918 packages)**; `bun install --frozen-lockfile --dry-run` exit `0`. |
| **MP87** | OAuth PKCE S256, single-use state TTL, AES-256-GCM server token vault, honest `DISCONNECTED` state | `IMPLEMENTED` / `CONFIGURATION_REQUIRED` | Logic verified by `test:v28`; live social provider apps/credentials & review required for production OAuth. |
| **MP88** | Unified durable publish queue (idempotency keys, leases, exponential backoff, dead-letter, reconciliation, published guard, UTC/TZ) | `VERIFIED` | Unit-tested in `test:v28`; live external publishing requires connected OAuth accounts. |
| **MP89** | Studio 3.0 (no silent caption truncation, dedicated first comment, unique content code, clean duplicate reset) | `VERIFIED` | Unit-tested in `test:v28`. |
| **MP90** | Content Master Sync 2.0 (no 200-row cap, intra-batch dedupe, `protect_approved`/`skip_existing`/`update_drafts`, pagination, rollback) | `VERIFIED` | 507-row batch (505 created, 1 invalid, 1 dup) + rollback verified in `test:v28`. |
| **MP91** | Smart Media (magic-byte checks, PNG dimensions, SHA-256 dedupe, honest `durableCloudStored: false`) | `VERIFIED` / `CONFIGURATION_REQUIRED` | Spoof rejection + PNG dimensions + dedupe verified; durable cloud object storage bucket not yet wired. |
| **MP92** | AI Content Factory (`@google/genai` `gemini-helium`, `store: false`, Brand DNA claim check, Jaccard dedupe, fallback transparency) | `IMPLEMENTED` / `CONFIGURATION_REQUIRED` | Server-side SDK integrated; live `GEMINI_LIVE` mode activates when `GEMINI_API_KEY` is configured server-side; fallback explicitly labeled `LOCAL_TEMPLATE_FALLBACK`. |
| **MP93** | Brand DNA registry (tone, palette, approved hashtags, prohibited claims, publishing rules) | `VERIFIED` | Unit-tested in `test:v28`. |
| **MP94** | Smart Calendar 3.0 (timezone day boundaries, per-account conflict detection excluding cancelled/past items) | `VERIFIED` | Verified in `test:v28`. |
| **MP95** | Workflow Studio 3.0 dry-run tracer (pauses at `Approval`, zero external side effects) | `VERIFIED` | Unit-tested and mounted in `workflows` / `templates` UI. |
| **MP96** | Honest Analytics (`null` vs `0`, recommendations gated on ≥ 10 measured posts) | `VERIFIED` | Unit-tested in `test:v28`. |
| **MP97** | Social Inbox draft replies with mandatory human approval | `VERIFIED` | Unit-tested in `test:v28`. |
| **MP98** | Ecosystem pilots (ROAR `CJ/RWM/RCF/J/NP` & 14 NEXO brands; official ROAR schedule marked `false`) | `VERIFIED` / `DEMO_ONLY` | Confirmed via `/api/socivi/v28/pilots` E2E test. |
| **MP99** | Automated security, build, lint, and 15-suite test verification | `VERIFIED` | **104/104 PASS** locally; `test:emulator` is `BLOCKED` locally (no Java) and runs in CI on Java 21. |
| **MP100** | Documentation, release readiness, and honest status matrix (10 V2.8 docs) | `VERIFIED` | All 10 files written under `/docs/SOCIVI_*_V28.md`. |
