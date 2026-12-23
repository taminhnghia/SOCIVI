# SOCIVI V2.8.0-rc.1 — Deployment Guide

## Supported Targets
- **Primary**: Vercel (`https://socivi.vercel.app/`) — Node.js `22.x`, Bun `1.4.5`.
- **CI Gate**: GitHub Actions (`.github/workflows/ci.yml`).
- **Database**: Firebase Firestore (`ai-studio-71000a06-0271-4576-b40e-285fb49b3f03`).

## Pre-Deployment Steps
1. Verify local checks:
   ```bash
   bun install --frozen-lockfile
   bun audit --audit-level=high
   npm run security:scan
   npm run lint
   npm run test:all
   npm run build
   ```
2. Push to `main` (or open a PR against `main`). GitHub Actions executes:
   - `verify`: frozen install, typecheck, lint, full 15-suite tests, Vite production build.
   - `security`: `security:scan` + `bun audit --audit-level=high`.
   - `firebase-emulator`: Temurin Java 21 + `firebase-tools@14.3.1` Firestore rules and queue tests.
   - `deploy-gate`: triggers `VERCEL_DEPLOY_HOOK_URL` only after all three jobs pass (manual promotion when unset).

## Vercel Settings
- **Node.js Version**: `22.x` (matches `package.json` `engines.node`).
- **Install Command**: `bun install --frozen-lockfile` (Bun `1.4.5`).
- **Build Command**: `npm run build`.
- **Start Command** (self-hosted Node): `node server.ts`.
- **Billing**: Keep `billingEnabled=false` until commercial sign-off.

## Post-Deployment Verification
1. `GET /api/health` → expect `"version": "2.8.0-rc.1"`.
2. `GET /api/socivi/v28/pilots` with valid `x-workspace-id: demo` → expect `"billingEnabled": false` and `"nexoEcosystem.totalBrands": 14`.
3. `GET /api/socivi/v28/connections` with unallowlisted workspace → expect HTTP `403`.
4. Confirm UI footer and diagnostics display `v2.8.0-rc.1` / `SOCIVI V2.8 Diagnostics`.

## Rollback
If a deployment regresses, re-promote the previous verified `2.7.0-rc.1` deployment in Vercel and revert the commit on `main`. Data schemas remain backward-compatible; Content Master Sync 2.0 also provides per-batch rollback snapshots (`POST /api/socivi/v28/sync/rollback`).
