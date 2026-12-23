# SOCIVI V2.7.0-rc.1 — Deployment & Rollback Guide

- **Target Hosting**: Vercel (`https://socivi.vercel.app/`)
- **API Entry**: `api/index.ts` (re-exports Express `app` from `server.ts`)
- **SPA Routing**: `vercel.json` rewrites `/api/(.*) -> /api/index` and `/(.*) -> /index.html`
- **Scheduled Tick**: Cron `/api/automation/cron/tick` at `0 1 * * *`

## 1. Pre-Deployment Verification

1. Ensure Bun `1.4.5` and Node `22` are active (`.bun-version`, `.node-version`).
2. Run `bun install --frozen-lockfile`.
3. Run `npm run security:scan && npm run lint && npm run test:all && npm run build`.
4. Confirm GitHub Actions `verify`, `security`, and `firebase-emulator` jobs all pass before `deploy-gate` runs on `main`.
5. Note: `bun audit --audit-level=high` currently flags 3 upstream advisories (`@grpc/grpc-js`, `xlsx@0.18.5`); plan remediation before promoting to high-compliance commercial production.

## 2. Firestore Rules & Indexes Deployment

When deploying to your production Firebase project:
```bash
npx firebase-tools@14.3.1 deploy --only firestore:rules,firestore:indexes
```
Ensure `roles/datastore.user` is granted before setting `FIREBASE_ADMIN_ENABLED=true`.

## 3. Rollback Procedure

- **Vercel**: Promote the previous immutable deployment in the Vercel Deployments dashboard, or execute:
  ```bash
  vercel rollback <previous-deployment-url>
  ```
- **Data Safety**: V2.7 introduces zero destructive migrations; V2.6 and earlier API routes remain mounted and backward compatible.
