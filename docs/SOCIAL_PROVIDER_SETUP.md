# SocialFlow V1.3 — Social Provider Setup Guide

All integrations use official provider APIs only. Never commit App Secrets or Access Tokens to Git or `localStorage`.

## 1. Facebook Pages (Priority #1 — Meta Graph API v21.0)
- **Env Vars:** `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`
- **Required Scopes:** `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`
- **Docs:** https://developers.facebook.com/docs/pages-api/
- **Notes:** Photo/video publishing requires publicly accessible HTTPS media URLs.

## 2. Instagram Professional (Instagram Graph API)
- **Env Vars:** `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`
- **Required Scopes:** `instagram_basic`, `instagram_content_publish`, `pages_read_engagement`
- **Docs:** https://developers.facebook.com/docs/instagram-platform/
- **Constraint:** Text-only posts are **unsupported**; media is mandatory.

## 3. Zalo Official Account (Zalo OA API v3)
- **Env Vars:** `ZALO_APP_ID`, `ZALO_APP_SECRET`
- **Docs:** https://developers.zalo.me/docs/official-account/
- **Constraint:** Business-verified OA required. Promotional messages require valid consent/interaction windows.

## 4. TikTok (Content Posting API v2)
- **Env Vars:** `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`
- **Required Scopes:** `user.info.basic`, `video.publish`, `video.upload`
- **Docs:** https://developers.tiktok.com/doc/content-posting-api-get-started
- **Constraint:** Public direct publishing requires TikTok App Review. Text-only **unsupported**.

## 5. YouTube (YouTube Data API v3)
- **Env Vars:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- **Required Scopes:** `youtube.upload`, `youtube.readonly`
- **Docs:** https://developers.google.com/youtube/v3
- **Constraint:** Video/Shorts only; subject to daily YouTube Data API quota.

## 6. LinkedIn Organization (LinkedIn Marketing API)
- **Env Vars:** `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`
- **Required Scopes:** `w_organization_social`, `r_organization_social`
- **Docs:** https://learn.microsoft.com/en-us/linkedin/marketing/
- **Constraint:** Requires Community Management API approval.
