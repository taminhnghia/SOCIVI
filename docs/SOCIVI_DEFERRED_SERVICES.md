# Deferred & Configuration-Required Services

SOCIVI V2.2.0-rc.1 never automatically activates paid external services.

| Service | Default State | Required Configuration |
| :--- | :--- | :--- |
| Cloud Object Storage (R2 / S3 / Firebase Storage) | Disabled (`local_meta`) | Bucket endpoint, region, bucket name, access keys |
| Firebase Admin SDK (server-side Firestore) | Opt-in disabled | `FIREBASE_ADMIN_ENABLED=true` + service account |
| Official Social APIs (Meta, TikTok, YouTube, LinkedIn, Zalo OA, Threads, X, Pinterest, Telegram, WordPress) | `CONFIGURATION_REQUIRED` | Official OAuth App credentials & review approval |
| External AI Video/Image Rendering | Disabled | Provider API key (never auto-invoked) |
| SaaS Billing & Subscriptions | `billingEnabled: false` | Deferred until internal pilot completes |
| 24/7 Continuous Scheduler | Daily cron on Vercel | External cron / GitHub Actions / `npm run worker` |
