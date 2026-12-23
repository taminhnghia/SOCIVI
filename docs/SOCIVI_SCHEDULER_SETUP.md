# SOCIVI Scheduler 2.0 Setup (MP13)

- **5 Selectable Modes**: `vercel-cron-daily`, `github-actions`, `external-cron`, `dedicated-worker`, `manual`.
- **Vercel Reality**: Default Hobby cron runs once daily (`0 1 * * * UTC` / `08:00 Asia/Ho_Chi_Minh`). `ready24x7` honestly reports `false` until both durable storage and a sub-daily active scheduler are confirmed.
- **Dedicated Worker**: Run `SCHEDULER_MODE=dedicated-worker npm run worker` outside Vercel (`server/scheduler/worker.ts`) with SIGINT/SIGTERM graceful shutdown.
- **Controls**: Quiet hours (`isWithinQuietHours`), publishing windows (`isWithinPublishingWindow`), and operator pause/resume (`POST /api/socivi/scheduler/pause` & `/resume`).
