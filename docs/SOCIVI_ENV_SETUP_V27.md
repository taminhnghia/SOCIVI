# SOCIVI V2.7.0-rc.1 — Environment Setup Guide

Never commit real secrets. Store production values only in Vercel Environment Variables or your CI secret store.

## 1. Runtime & Tooling Versions

- **Node.js**: `22.x` (pinned in `.node-version`)
- **Bun**: `1.4.5` (pinned in `.bun-version` and all `.github/workflows/ci.yml` jobs)
- **Java (for local Firebase Emulator)**: Temurin `21`
- **Firebase CLI (CI)**: `firebase-tools@14.3.1`

## 2. Core & Persistence Flags

| Variable | Purpose | Default / Safe Value |
| --- | --- | --- |
| `FIREBASE_ADMIN_ENABLED` | Enable server-side Firestore Admin persistence | `false` (until user IAM project is configured) |
| `REQUIRE_BACKEND_AUTH` | Require verified Firebase Auth bearer tokens | `true` in production LIVE mode |
| `REQUIRE_DURABLE_QUEUE` | Block non-durable local queue in LIVE mode | `true` in production LIVE mode |
| `FIRESTORE_EMULATOR_HOST` | Local emulator endpoint for CI/emulator tests | unset in production |
| `VERCEL_DEPLOY_HOOK_URL` | Optional Vercel promotion hook triggered by `deploy-gate` | unset (manual promotion fallback) |

## 3. Optional External Integrations (Unset = Honest `CONFIGURATION_REQUIRED`)

- **AI Drafting**: `GEMINI_API_KEY` (when unset, AI Content Factory emits safe local Brand DNA drafts with `externalAiCalled = false`)
- **Meta (Facebook Pages / Instagram Professional)**: `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`
- **Threads**: `THREADS_APP_ID`, `THREADS_APP_SECRET`
- **TikTok**: `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`
- **YouTube**: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- **LinkedIn**: `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`
- **X (Twitter)**: `X_CLIENT_ID`, `X_CLIENT_SECRET`

`billingEnabled` remains strictly `false` regardless of environment configuration.
