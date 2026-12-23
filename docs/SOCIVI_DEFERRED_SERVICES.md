# SOCIVI V2.5.0-rc.1 — Deferred & External Services Register

In accordance with SOCIVI non-negotiable operating rules, **no paid services, external provider connections, or destructive infrastructure changes are activated automatically**.

| Service / Dependency | Current State | Reason Deferred | Unblock Requirement |
| --- | --- | --- | --- |
| Live Social Publishing (Meta, Instagram, TikTok, YouTube, LinkedIn, X, Threads) | `CONFIGURATION_REQUIRED` | Requires external developer app review, OAuth tokens & explicit workspace authorization | Supply provider OAuth credentials; keep Manual Workbench active until approved |
| Automated Social Insights / External Analytics Sync | `CONFIGURATION_REQUIRED` | No live provider tokens configured | Connect verified provider APIs; use `MANUAL_REPORTED` logs meanwhile |
| Binary Media Object Storage (Cloudflare R2 / AWS S3 / GCS) | `CONFIGURATION_REQUIRED` | Avoids auto-provisioning paid storage buckets | Set S3/R2 bucket env vars (SigV4 presigner already implemented) |
| Production Firestore Admin Durability on Vercel | `CONFIGURATION_REQUIRED` | Starter-tier IAM constraints on serverless runtime | Configure service account permissions when scaling past Node.js / MANUAL mode |
| Firebase Auth Authorized Domains | `CONFIGURATION_REQUIRED` | Console setting managed externally | Ensure `socivi.vercel.app` and preview domains are allowlisted in Firebase Console |
| Firestore Emulator Integration Tests (`test:emulator`) | `BLOCKED` | Java 11+ runtime is not installed in this container | Run in CI environment with JDK 11+ |
| Commercial Billing, Subscriptions & Checkout | `PLANNED` | `billingEnabled` stays `false` until internal ops stabilize | Explicitly enable in a future release after legal/payment setup |
| External ERP / CRM Live Webhooks (15 TIM Ecosystem Pilots) | `DEMO_ONLY` | Live endpoints not yet connected | Configure verified webhook endpoints and HMAC signing secrets |
