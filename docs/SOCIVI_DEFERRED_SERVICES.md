# SOCIVI Deferred Services (`billingEnabled: false`)

The following external services remain intentionally disabled / `CONFIGURATION_REQUIRED` so no paid charges or fake live connections occur automatically:

| Service | Status | Activation Requirement |
| --- | --- | --- |
| Cloud Object Storage (S3 / Cloudflare R2 / GCS) | `CONFIGURATION_REQUIRED` | Bucket credentials & CORS rules |
| Cloud Video Rendering | `CONFIGURATION_REQUIRED` | External render worker API & billing opt-in |
| Official Social Publishing OAuth (Meta, TikTok, YouTube, LinkedIn, Zalo OA, X, Threads, Pinterest, Telegram, WordPress) | `CONFIGURATION_REQUIRED` | Approved developer app keys & OAuth tokens |
| Google Sheets / Drive Live Sync | `CONFIGURATION_REQUIRED` | Google OAuth client scopes |
| Dedicated 24/7 Minute-Level Cron Worker | `CONFIGURATION_REQUIRED` | External worker host (`npm run worker`) + `CRON_SECRET` |
| Paid AI Model Calls (Gemini text/TTS) | `CONFIGURATION_REQUIRED` | Server-side `GEMINI_API_KEY` |
| Live Commercial Billing | `PLANNED` | Explicit merchant activation (`billingEnabled` stays `false`) |
