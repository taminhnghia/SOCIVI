# SocialFlow V1.2 — Test Report

Executed on: 2026-12-19 (Node.js v22.24.0)

| Command | Exit Code | Result |
| --- | --- | --- |
| `npm run typecheck` (`tsc --noEmit`) | 0 | PASS |
| `npm run lint` (`npx eslint firestore.rules && tsc --noEmit`) | 0 | PASS |
| `npm run test` (`NODE_ENV=test tsx --test tests/v12.test.ts`) | 0 | PASS (15/15 tests, 0 failed, 0 skipped, 416.85 ms) |
| `npm run build` (`vite build`) | 0 | PASS (4.03 s, PWA precache 141 entries / 9322.83 KiB) |

## Automated Test Coverage (`tests/v12.test.ts`)
1. `timezone parsing parses Asia/Ho_Chi_Minh without 7-hour drift` — PASS
2. `job state machine enforces valid transitions and blocks fake jumps` — PASS
3. `retry backoff follows 1m/3m/10m/30m schedule and honors Retry-After` — PASS
4. `error classifier categorizes auth, rate limit, server, and timeout errors` — PASS
5. `cron sweep skips future jobs and simulates due jobs in demo mode (never published)` — PASS
6. `atomic lease prevents duplicate claim and recovers expired lease` — PASS
7. `live mode returns configuration_required without webhook, never published` — PASS
8. `live webhook HTTP 2xx marks dispatched; explicit confirm transitions to published` — PASS
9. `live timeout marks confirmation_pending instead of blind retry` — PASS
10. `live retryable error enters retry_wait and exhausts into failed` — PASS
11. `RBAC role mapping, workspace isolation, and secret verification` — PASS
12. `order reliability: server integer VNĐ totals, transitions, shipping out-of-order guard, and idempotency` — PASS
13. `AI provider helpers: JSON guard, deduplication, and attribution headers` — PASS
14. `structured logger redacts sensitive secrets` — PASS
15. `DurableQueueStore persists queue across instance restart and reports memory-ephemeral on Vercel` — PASS

## Tests Not Run in This Environment
- Playwright browser E2E tests (Playwright is not installed).
- Firebase Emulator Suite rules execution tests (emulator is not installed; rules were statically linted via `@firebase/eslint-plugin-security-rules`).
- Live third-party social publishing tests against Meta/TikTok/YouTube/Zalo OA (credentials not configured).
