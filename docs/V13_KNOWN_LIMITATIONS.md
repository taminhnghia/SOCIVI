# SocialFlow V1.3 — Known Limitations

See `docs/V13_PRODUCTION_CHECKLIST.md` and `docs/V13_FEATURE_MATRIX.md` for full status breakdown.

Key items requiring external action:
- Official provider OAuth apps & App Review (Meta, Zalo OA, TikTok, YouTube, LinkedIn).
- Real Firestore IAM (`roles/datastore.user`) and Java 11+ host for Firebase Emulator suite.
- Moving V1.3 Inbox/KB/Social Hub stores from per-process memory to durable Firestore collections prior to multi-region/serverless production GA.
- External 1–5 minute scheduler hitting `/api/automation/cron/tick` with `CRON_SECRET`.
