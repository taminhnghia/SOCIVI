# SOCIVI V2.6.0-rc.1 — Operations Guide

## 1. Daily Operator Check (Operations Control Center)
Open **Home (Tổng quan)** or **Settings (Cài đặt)** to review all 10 live checks:
1. **Database:** Confirms `CONNECTED`, `LOCAL_ATOMIC`, or `EPHEMERAL_MEMORY` and whether `LIVE` is allowed.
2. **Scheduler:** Shows mode, active timezone (default `Asia/Ho_Chi_Minh`), quiet-hours state, and last worker heartbeat.
3. **Queue & Failed Jobs:** Surfaces pending, failed, and dead-letter workflow runs.
4. **Social Connections & Token Expiration:** Shows configured vs. unconfigured official API providers without simulating connections.
5. **Media Storage:** Shows active storage adapter, metadata record count, and orphan assets.
6. **Pending Approvals:** Shows requests awaiting maker-checker review.
7. **Configuration Requirements & Deployment Version:** Exact missing setup items and running version (`2.6.0-rc.1`).

## 2. Publishing Workflow (One Unified Composer)
Open **Publishing (Xuất bản)** to use the **Universal Content Composer**:
- Select target channels (`Facebook`, `Instagram`, `Threads`, `TikTok`, `YouTube`, `LinkedIn`, `X`).
- Write bilingual VI/EN captions, add hashtags and media filenames, and pick your timezone.
- Run **Validate channels** to catch character overflows, forbidden Brand DNA terms, missing Instagram/TikTok media, or duplicate content codes.
- Export the **Manual TXT** package when operating without live OAuth credentials, then record published URLs in **Manual Workbench** (`MANUAL_REPORTED`).

## 3. Using the AI Operations Assistant
From **Home (Tổng quan)**, enter an operational goal and click **Generate Plan**. The assistant summarizes live issues, missing dates over the next 14 days, a draft campaign plan, and a validated draft workflow with a mandatory approval gate.

## 4. Scheduler Operation on Vercel
- Vercel serverless functions must not rely on persistent in-memory timers.
- `vercel.json` defines the daily cron route `/api/automation/cron/tick` (`0 1 * * *`).
- For 5-minute external cadence, configure repository secrets `SOCIVI_SCHEDULER_URL` and `CRON_SECRET` for `.github/workflows/socivi-scheduler.yml`.
