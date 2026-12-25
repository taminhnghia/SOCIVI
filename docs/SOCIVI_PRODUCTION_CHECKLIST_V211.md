# SOCIVI Production Checklist — V2.11.0-rc.1

Clearly distinguishes **implemented & tested code** from **owner-supplied live configuration** and **verified live execution**.

| # | Area | Status | Evidence / Blocker |
|---|---|---|---|
| 1 | Canonical Architecture & Demo Guard (MP131) | Implemented & Automated Tested | `V211_CANONICAL_DOMAINS`, `isDemoContentItem`, `tests/socivi-v211.test.ts` |
| 2 | Versioned Build, Lint, Typecheck & Lockfile | Implemented & Automated Tested | `vite build` PASS, `tsc --noEmit` PASS, `eslint firestore.rules` PASS, `bun install --frozen-lockfile --dry-run` PASS |
| 3 | Security Scan & Dependency Audit | Implemented & Automated Tested | 263 files checked (0 critical), 0 high/critical advisories across 918 packages |
| 4 | Regression & E2E Suites | Implemented & Automated Tested | 18 suites, **125/125 PASS** (0 fail, 0 skipped) |
| 5 | Local Firestore Emulator (`test:emulator`) | BLOCKED (local) | `JAVA_MISSING` locally; runs in GitHub Actions on Temurin Java 21 |
| 6 | Closed Direct Confirm Bypass (MP133) | Implemented & Automated Tested | V2.9 & V2.10 confirm routes return `403 PROVIDER_VERIFICATION_REQUIRED` |
| 7 | Durable Multi-Instance Nonce Replay Guard (MP135) | Implemented & Automated Tested | Persisted in workspace-scoped `idempotencyRecords` |
| 8 | Raw-Body Meta Webhook HMAC (MP138) | Implemented & Automated Tested | `req.rawBody` verified via timing-safe SHA-256 HMAC |
| 9 | Split Scheduler vs Provider Health & Go-Live UI (MP140) | Implemented & Automated Tested | `GET /api/socivi/v211/health/split`, `SociviV211GoLiveCenterPanel` |
| 10 | Meta App Secrets & Live OAuth (`FACEBOOK_APP_ID/SECRET`, `META_REDIRECT_URI`) | `CONFIGURATION_REQUIRED` | Owner must supply Meta App credentials & complete Page OAuth |
| 11 | Cloud Media Bucket (`FIREBASE_STORAGE_BUCKET`) | `CONFIGURATION_REQUIRED` | Owner must configure bucket & verify live remote object HEAD/checksum |
| 12 | Worker/Cron Secret & External Scheduler | `CONFIGURATION_REQUIRED` | Owner must set `SOCIVI_WORKER_SECRET` / `CRON_SECRET` & enable scheduler |
| 13 | Gemini Live API Key (`GEMINI_API_KEY`) | `CONFIGURATION_REQUIRED` | Owner must set server-side key for live AI generation |
| 14 | Official ROAR Coffee / NEXO Schedules | `NOT_CONFIGURED` | Official schedules not loaded; demo content blocked from live publishing |
| 15 | Commercial Billing Flag | `DISABLED` | `billingEnabled = false` preserved |

## Sign-Off Rule

SOCIVI V2.11.0-rc.1 is **code-verified release candidate ready**, **not** live-verified for production social publishing until items 10–14 are configured and one approved non-demo post is published and confirmed on a verified Facebook Page.
