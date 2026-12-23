# SOCIVI Provider Setup — V2.10.0-rc.1

Priority order for internal live pilot onboarding (MP118):

1. **Priority 1 — Facebook Pages**
   - Create Meta App → Add Facebook Login for Business → Request `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`.
   - Set `META_APP_ID` & `META_APP_SECRET`.
2. **Priority 2 — Instagram Professional & Threads**
   - Link Instagram Professional account to an authorized Facebook Page (`instagram_basic`, `instagram_content_publish`).
   - Enable Threads API product and set `THREADS_APP_ID` & `THREADS_APP_SECRET`.
3. **Priority 3 — LinkedIn, YouTube, TikTok & X**
   - LinkedIn: `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET`
   - YouTube: `YOUTUBE_CLIENT_ID` / `YOUTUBE_CLIENT_SECRET`
   - TikTok: `TIKTOK_CLIENT_KEY` / `TIKTOK_CLIENT_SECRET`
   - X (OAuth 2.0 PKCE): `X_CLIENT_ID` / `X_CLIENT_SECRET`

## Webhook Challenge Verification (MP126)
- Endpoint: `GET /api/socivi/v210/inbox/webhook`
- Configure `INBOX_WEBHOOK_VERIFY_TOKEN` on the server to match the provider portal verify token.
- Incoming event payloads must pass timing-safe HMAC-SHA256 verification using `INBOX_WEBHOOK_SECRET`.

## Honest Status Vocabulary
`CONFIGURATION_REQUIRED` · `PERMISSION_REQUIRED` · `CONNECTED` · `EXPIRED` · `REVOKED` · `MANUAL_ONLY` · `PROVIDER_UNAVAILABLE`
