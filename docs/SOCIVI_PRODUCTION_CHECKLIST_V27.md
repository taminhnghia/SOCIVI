# SOCIVI V2.7.0-rc.1 — Production Promotion Checklist

Check every item honestly before flipping `LIVE` mode for any real brand workspace.

## Completed & Verified in Repository
- [x] Bun `1.4.5` pinned across `.bun-version`, `.github/workflows/ci.yml`, matching `bun.lock` (`lockfileVersion: 2`)
- [x] Node `22` pinned in `.node-version` and `package.json` `engines`
- [x] `firebase-tools@14.3.1` + Temurin Java `21` configured in CI emulator job
- [x] `deploy-gate` blocked until `verify`, `security`, and `firebase-emulator` succeed on `main`
- [x] `firestore.indexes.json` (8 composite indexes) linked in `firebase.json`
- [x] `eslint firestore.rules && tsc --noEmit` passing
- [x] `npm run security:scan` passing (246 files checked, 0 critical findings)
- [x] `npm run test:all` passing (**96/96 PASS**, 0 fail, 0 skipped across 14 suites)
- [x] `vite build` (`compile_applet`) succeeding
- [x] `billingEnabled = false` verified across APIs and UI
- [x] Workspace isolation enforced (`403` on unallowlisted workspaces)
- [x] Approved content protected from silent overwrite in Content Master dry-run sync

## Pending External / Owner Actions Before LIVE Promotion
- [ ] Run `test:emulator` in GitHub Actions CI (Temurin Java 21) or local workstation with Java installed
- [ ] Resolve or formally accept the 3 `bun audit --audit-level=high` upstream advisories (`@grpc/grpc-js`, `xlsx@0.18.5`)
- [ ] Deploy `firestore.rules` and `firestore.indexes.json` to your production Firebase project
- [ ] Grant `roles/datastore.user` IAM role before setting `FIREBASE_ADMIN_ENABLED=true`
- [ ] Set real social OAuth app credentials (`FACEBOOK_APP_ID`, etc.) for channels moving from `CONFIGURATION_REQUIRED` to `CONNECTED`
- [ ] Set `VERCEL_DEPLOY_HOOK_URL` in GitHub Secrets if automatic Vercel promotion is desired after `deploy-gate`
