# SOCIVI V2.1 — Known Limitations (`2.1.0-rc.1`)

1. **Serverless Ephemeral Storage (Default Vercel Without Firestore Admin)**: Without `FIREBASE_ADMIN_ENABLED=true` and `FIREBASE_PROJECT_ID` configured (plus Workload Identity / ADC), `WorkspacePlatformStore` falls back to `memory-ephemeral` on Vercel serverless instances and resets across cold starts.
2. **Vercel Hobby Cron Frequency**: `vercel.json` is configured once daily (`0 1 * * *` UTC). Sub-daily continuous publishing requires GitHub Actions (~5-minute best effort), an external cron runner, or a dedicated Node worker.
3. **Media Binary Storage**: `local_meta` stores asset metadata and filename references only. Paid object storage adapters (`firebase_storage`, `cloudflare_r2`, `s3_compatible`) remain disabled until explicitly configured with provider credentials and signed PUT URL integration in the provider SDK.
4. **External Social Platform Publishing**: Official provider adapters require your approved OAuth/App credentials (`FACEBOOK_APP_ID/SECRET`, `TIKTOK_CLIENT_KEY/SECRET`, `GOOGLE_CLIENT_ID/SECRET`, `ZALO_APP_ID/SECRET`). Without them, accounts remain `configuration_required` / `DEMO` and never fabricate live posts.
5. **External Automation Compatibility**: SOCIVI Flow Studio is an original workflow engine (`n8nCompatible: false`). Interoperability with n8n, Make, Zapier, and Postiz is via webhook/REST API contracts only.
6. **Live Analytics Metrics**: Real reach, impressions, and engagement display `N/A` until live provider insights APIs are connected and authorized.
7. **Billing & Checkout**: All 6 commercial SaaS plan structures keep `billingEnabled: false`. No payment gateway is active.
8. **Firestore Emulator Test**: Blocked in this container due to missing Java 11+ runtime.
