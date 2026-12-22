# SOCIVI V2.1 — Test Report (`2.1.0-rc.1`)

Executed on Node.js v22 in Linux container environment (`2026-12-22`).

| Suite / Command | Result | Passed / Total | Notes |
| --- | --- | --- | --- |
| `npm run test:v21` | **PASS** | 7 / 7 | Auth/tenant isolation, role denial, `CRON_SECRET`, HMAC webhook, schema v1→v2 migration & backup/restore, scheduler modes, 150×450 stress test, storage adapters, 6 SaaS plans, ROAR/NEXO pilot |
| `npm run test:socivi` | **PASS** | 6 / 6 | Multi-image linking (150×450), ZIP/SSRF guards, DOCX/VI-EN/duplicate detection, `.socivi.zip` checksums & secret stripping, Flow AI + 30 templates, Brand Brain & ROAR/NEXO pilot |
| `npm run test:mp02` | **PASS** | 6 / 6 | Bulk import, durable workflow engine, node registry, templates, ecosystem adapters |
| `npm test` (v12) | **PASS** | 23 / 23 | Queue, retries, leases, scheduler health, order reliability |
| `npm run test:v13` | **PASS** | 8 / 8 | Social hub, inbox webhook idempotency, KB, AI sales, CRM, workflows, attribution |
| `npm run test:integration` | **PASS** | 7 / 7 | Firestore queue contract & concurrency locks (in-memory fake) |
| `npm run test:smoke` | **PASS** | 1 / 1 | `tsx server.ts` starts cleanly, HTTP 200 on `/api/health` & `/api/system/health` (`v2.1.0-rc.1`), exits `0` on `SIGTERM` |
| `npm run test:e2e` | **PASS** | 1 / 1 | Live HTTP E2E flow across V1.3 routes on isolated port `3098` |
| `npm run test:emulator` | **BLOCKED** | 0 / 0 | Java 11+ is not installed in the container (`java: not found`). Run locally/CI with Temurin 21 + Firebase CLI Emulator. |
| `npm run typecheck` | Pending final check | — | Re-run alongside `compile_applet` + `lint_applet` |

**Total automated tests executed and passing: 59 / 59 PASS (1 suite `BLOCKED` by missing Java 11+).**
