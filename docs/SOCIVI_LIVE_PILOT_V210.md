# SOCIVI Live Pilot Plan — V2.10.0-rc.1

**Mode:** Internal Live Pilot (`billingEnabled=false`)  
**Official Schedule Loaded:** `false` · **Auto-Publish Demo Content:** `false`  
**First Live Publish Rule:** Mandatory human confirmation + authorized Facebook test Page.

## PILOT 01 — ROAR Coffee (`roar-coffee-pilot`)
- **Tagline (VI):** `Khơi bản lĩnh. Đậm chất riêng.`
- **Tagline (EN):** `Igniting Courage. Defining Character.`
- **8 Content Streams:**
  1. `Coffee Journey`
  2. `Coffee World Menu`
  3. `Coffee Fast`
  4. `Coffee Journal`
  5. `Nutrition 360`
  6. `Coffee Lab`
  7. `World Atlas`
  8. `Coffee Market News`
- **Target Channel:** Authorized Facebook test Page (`CONFIGURATION_REQUIRED`).

## PILOT 02 — NEXO Ecosystem (`nexo-pilot`)
- Multi-brand, multi-product announcements, educational content, cross-promotion, campaign management, centralized approval, and brand-specific templates.
- Official NEXO master data will be imported only when supplied and authorized.

## Live Verification Evidence Checklist
- [ ] Connected Facebook test Page (`status = CONNECTED`, `verifiedByProvider = true`)
- [ ] Approved post scheduled via `POST /api/socivi/v210/publish/schedule`
- [ ] Scheduler tick authenticated with `SOCIVI_WORKER_SECRET` + timestamp + nonce
- [ ] Real provider post ID recorded in `publishingJobs` & `contentItems.externalPostIds`
- [ ] `scheduler_heartbeat_latest` verified with real timestamp
