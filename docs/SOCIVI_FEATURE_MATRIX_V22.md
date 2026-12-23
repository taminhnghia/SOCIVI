# SOCIVI V2.2.0-rc.1 Feature Matrix

Every capability is honestly classified using: `VERIFIED`, `IMPLEMENTED`, `DEMO_ONLY`, `CONFIGURATION_REQUIRED`, `BLOCKED`, or `PLANNED`.

| Module | Capability | Status | Evidence / Notes |
| :--- | :--- | :--- | :--- |
| MP11 | 10-repo / 15-collection abstraction (Firestore, Local JSON, Demo Memory) | `VERIFIED` | Unit-tested in `tests/socivi-v22.test.ts` |
| MP11 | Live Firestore read/write against Emulator | `BLOCKED` | Java 11+ not installed in container (`test:emulator`) |
| MP11 | Live Firestore production (Admin SDK) | `CONFIGURATION_REQUIRED` | Opt-in via `FIREBASE_ADMIN_ENABLED=true` |
| MP11 | 12-role RBAC, allowlisted demo workspaces, rate limit, replay-safe webhook | `VERIFIED` | Unit-tested in `tests/socivi-v22.test.ts` |
| MP11 | Non-destructive schema migration (dry-run + backup snapshot) | `VERIFIED` | Unit-tested in `tests/socivi-v22.test.ts` |
| MP12 | Native SigV4 presigner (R2 / S3), magic bytes, SHA-256 checksum guard | `VERIFIED` | Unit-tested in `tests/socivi-v22.test.ts` |
| MP12 | Live Cloudflare R2 / S3 / Firebase Storage bucket upload | `CONFIGURATION_REQUIRED` | Requires bucket credentials in env |
| MP12 | Smart Organizer & orphan media detection | `VERIFIED` | Unit-tested in `tests/socivi-v22.test.ts` |
| MP13 | Scheduler 2.0 (5 modes, quiet hours, windows, pause/resume) | `VERIFIED` | Unit-tested in `tests/socivi-v22.test.ts` |
| MP13 | Standalone worker (`server/scheduler/worker.ts`) | `IMPLEMENTED` | Start outside Vercel with `npm run worker` |
| MP14 | Manual publish fallback package & capability detection | `VERIFIED` | Unit-tested in `tests/socivi-v22.test.ts` |
| MP14 | Live Meta / TikTok / YouTube / LinkedIn / Zalo OA / X publishing | `CONFIGURATION_REQUIRED` | Requires official app review & OAuth tokens |
| MP15 | Creative Studio (Canvas PNG, 5 presets, 3 brand kits, storyboard, SRT) | `IMPLEMENTED` | UI + deterministic service tests pass |
| MP15 | External paid AI image/video rendering | `CONFIGURATION_REQUIRED` | Never auto-invoked |
| MP16 | 34 visual workflow templates (validated) | `VERIFIED` | All 34 pass `validateWorkflowDefinition` |
| MP17 | 10 governed AI agents + 7/30/90/365d Autopilot + Daily Briefing | `VERIFIED` | `autonomousPublishAllowed: false` enforced |
| MP18 | UTM builder, lead SLA check, opt-out guard, honest `N/A` attribution | `VERIFIED` | Zero fabricated analytics |
| MP19 | 15 TIM ecosystem contracts + timestamped HMAC webhook signer | `VERIFIED` | `ECOSYSTEM_CATALOG.length === 15` |
| MP19 | Isolated `roar-coffee-pilot` (`NP` + Coffee Journey spec validator) | `DEMO_ONLY` | Strictly isolated in DEMO mode |
| MP19 | Isolated `nexo-pilot` (`NX` codes, 2 approved posts/day) | `DEMO_ONLY` | Strictly isolated in DEMO mode |
| MP20 | Commercial SaaS billing & paid plan activation | `PLANNED` | `billingEnabled: false` across all 6 plans |
