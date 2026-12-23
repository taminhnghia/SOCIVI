# SOCIVI V2.2.0-rc.1 Production Checklist

- [x] Version bumped cleanly to `2.2.0-rc.1` across backend, frontend, package, and health routes.
- [x] Firebase project provisioned & `firestore.rules` deployed and lint-checked.
- [x] Unauthenticated access restricted to allowlisted demo workspaces (`403` on arbitrary IDs).
- [x] Billing strictly disabled (`billingEnabled: false`) across all 6 commercial tiers.
- [x] Zero fabricated analytics (`null` / `N/A`), zero fake uploads, zero fake social connections.
- [ ] Configure `FIREBASE_ADMIN_ENABLED=true` with service account for server-side durable Firestore.
- [ ] Run `npm run test:emulator` in a Java 11+ CI runner.
- [ ] Configure Cloudflare R2 or S3 credentials for direct object uploads.
- [ ] Configure external cron / GitHub Actions / `npm run worker` for sub-daily 24/7 scheduling.
- [ ] Complete official Meta / TikTok / YouTube / LinkedIn / Zalo OA app reviews before enabling LIVE mode.
