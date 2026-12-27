# SOCIVI V2.12.1 RC — One-Time Production Setup Handbook

Keep this setup strictly server-side. Never place OAuth secrets, encryption keys, or real customer Page/Sheet/Drive tokens inside GitHub, frontend code, `localStorage`, or Google Sheets.

## 1. Environment Variable Placeholders (Server-Side Only)

| Variable | Purpose | Default / Required |
|---|---|---|
| `FIREBASE_ADMIN_ENABLED` | Enable durable Firestore persistence | `true` in production |
| `FIREBASE_PROJECT_ID` / `FIREBASE_DATABASE_ID` | Target Firestore project & database | Required for prod |
| `SOCIVI_TOKEN_ENCRYPTION_KEY` | 32-byte hex AES key for OAuth credential vault | Required for prod |
| `SOCIVI_STRICT_PROD_PERSISTENCE` | Fail closed if durable DB unavailable | `true` in production |
| `REQUIRE_BACKEND_AUTH` | Require verified backend session for API mutations | `true` in production |
| `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET` | Meta Graph API OAuth App (Facebook/Instagram/Threads) | Required for live Meta |
| `META_REDIRECT_URI` | Server OAuth callback URL | Required for live Meta |
| `META_GRAPH_API_VERSION` | Pinned Graph API version | `v21.0` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Native Google Sheets, Drive & YouTube OAuth App | Required for live Google |
| `GOOGLE_REDIRECT_URI` | Server OAuth callback URL for Google | Required for live Google |
| `TIKTOK_CLIENT_KEY` / `TIKTOK_CLIENT_SECRET` | TikTok Content Posting API | Optional (`CONFIGURATION_REQUIRED`) |
| `ZALO_APP_ID` / `ZALO_APP_SECRET` | Zalo Official Account API | Optional (`CONFIGURATION_REQUIRED`) |
| `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET` | LinkedIn Organization API | Optional (`CONFIGURATION_REQUIRED`) |
| `THREADS_APP_ID` / `THREADS_APP_SECRET` | Meta Threads API | Optional (`CONFIGURATION_REQUIRED`) |
| `X_CLIENT_ID` / `X_CLIENT_SECRET` | X (Twitter) OAuth 2.0 API | Optional (`CONFIGURATION_REQUIRED`) |
| `FIREBASE_STORAGE_BUCKET` (or R2/S3 vars) | Durable cloud binary media storage | Required for prod media |
| `GEMINI_API_KEY` | Gemini / Veo content & video generation | Optional (`local_fallback` disclosed) |
| `CRON_SECRET` / `SOCIVI_WORKER_SECRET` | Authenticate 24/7 scheduler ticks & quota worker | Required for prod worker |
| `INBOUND_WEBHOOK_SECRET` / `INBOX_WEBHOOK_VERIFY_TOKEN` | Verify raw-body Meta webhook HMAC | Required for webhooks |
| `SOCIVI_LIVE_PUBLISH_KILL_SWITCH` | Emergency global stop | `false` (flip `true` to pause all) |
| `SOCIVI_AUTO_LIVE_PUBLISH` | Auto live publishing master flag | **`false`** (never auto-enable) |
| `SOCIVI_DAILY_RENDER_QUOTA` | Hard daily render cap (incl. retries) | `150` |

## 2. One-Time Customer Onboarding (No Technical Knowledge Required)

1. **Workspace, Brand & CIP**: Select workspace, brand profile, CIP version, and target channel.
2. **Connect Google Sheet & Drive**: Paste the HTTPS Google Sheet URL and Drive project folder URL in **Setup channel** (`/v2`). Run **Test Drive/Sheet** to verify read/write permission. CSV/XLSX import remains available as fallback.
3. **Connect Meta Page (Minimal Scopes)**: Authorize only `pages_show_list`, `pages_read_engagement`, and `pages_manage_posts`. Select the **canonical Graph Page ID** returned by `/me/accounts` (note: public URL profile ID may differ). Configure cadence (2–5 posts/day, `Asia/Ho_Chi_Minh`) and keep **Dry-run ON**.

## 3. Scheduler / Worker & 24/7 Reliability

- **UI/API**: Deploy on Vercel (Preview first). Do not run `setInterval` inside serverless routes.
- **Worker**: Run `npm run worker` on a persistent Node.js 22 runtime (or invoke `/api/platform/scheduler/tick` with `Authorization: Bearer <CRON_SECRET>` from an external cron/Cloud Scheduler).
- **Backup & Rollback**: Use `/api/socivi/v212/migration/plan` (`dryRun: true` first) and `/api/socivi/v212/migration/rollback` with `backupId`. Sync batches roll back via `/api/socivi/customer-zero/google/rollback`.

## 4. Safe Pilot Activation Sequence

1. Run **Dry-run** sync and resolve all `HOLD` items (e.g., `"Thiếu ảnh 03"`).
2. Approve one **new** pilot post (never republish RWA001).
3. Run one test publish on an approved test Page and visually confirm image order (**4:5 hero first, 1:1 second, 1:1 third**).
4. Record the verified `externalPostId`, `permalink`, and Sheet write-back.
5. Only after TIM signs off on Customer Zero 7–14 day acceptance metrics, disable dry-run on selected channels. Keep commercial billing disabled.
