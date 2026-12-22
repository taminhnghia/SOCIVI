# SocialFlow V1.3 — Known Limitations & Production Checklist (`1.3.0-rc.1`)

## Known Limitations

1. **In-memory V1.3 services (`SocialHubService`, `UnifiedInboxService`, `KnowledgeBaseService`, `AiSalesAssistantService`):** Currently scoped per server process in RAM for safe demo/RC testing. Migrate storage to Firestore subcollections (`workspaces/{workspaceId}/...`) before multi-instance production scaling.
2. **Real Firestore IAM & Emulator:** Live server-side `firebase-admin` writes remain disabled until project ownership (`ai-studio-applet-webapp-d1040` or custom project) and `roles/datastore.user` are confirmed. Real emulator testing requires Java 11+.
3. **Provider Credentials & App Review:** Meta (Facebook/Instagram), Zalo OA, TikTok, YouTube, and LinkedIn live credentials are not configured in this environment. No provider claims `Live Verified`.
4. **External Cron on Vercel:** `vercel.json` retains daily `0 1 * * *` fallback; configure an external 1–5 min authenticated cron (`GET /api/automation/cron/tick`) for 24/7 operation.

## Potential Costs Before Enabling Live Services

- Google Gemini API usage (billed per token when `GEMINI_API_KEY` is active; Local Engine fallback is free).
- Cloud Firestore reads/writes/storage beyond free tier (upgrade/pay-as-you-go applies if exiting Starter Tier).
- Vercel Pro (optional — free Hobby works with external cron like GitHub Actions / cron-job.org).

## Production Checklist Before Promoting `1.3.0-rc.1` → `1.3.0`

- [ ] Confirm GCP/Firebase project ownership & grant `roles/datastore.user` via ADC/WIF (no service account JSON keys).
- [ ] Pass `npx firebase emulators:exec --only firestore "npm run test:emulator"` on a Java 11+ host.
- [ ] Configure `REQUIRE_DURABLE_QUEUE=true`, `REQUIRE_CRON_SECRET=true`, `REQUIRE_WEBHOOK_SECRET=true`, `REQUIRE_BACKEND_AUTH=true`.
- [ ] Verify Facebook Pages App credentials & live Graph API v21.0 sandbox publish + webhook signature verification.
- [ ] Persist V1.3 Inbox/KB/Social Account metadata in Firestore (encrypted/secret-manager backed for tokens).
- [ ] Set up external 1–5 min cron and confirm `/api/health` returns `version: "1.3.0-rc.1"`, `firestoreStatus: "FIRESTORE_READY"`, `ready24x7: true`.
