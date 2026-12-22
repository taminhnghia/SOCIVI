# SocialFlow V1.2.1 — Scheduler Deployment Guide

## 1. Deployment Modes

SocialFlow supports three scheduler execution strategies without relying on `setInterval` inside serverless runtimes:

| Mode | `schedulerMode` | Best For | Cadence | Limitations |
|---|---|---|---|---|
| **Long-Running Node.js Worker** | `node-interval` | VPS, Railway, Render, Fly.io, Docker | Every 30 seconds (`setInterval`) | Requires persistent process; `server.ts` handles `SIGTERM`/`SIGINT` graceful shutdown cleanly. |
| **Vercel Hobby/Pro Cron** | `vercel-cron-daily` | Serverless preview / low-frequency sweep | Currently `0 1 * * *` (once/day UTC) in `vercel.json` | Cannot run sub-daily on Vercel Hobby tier; `getSchedulerHealth()` reports `degraded` with an explicit warning. |
| **External Scheduler (Recommended for Serverless)** | `external-cron` | Vercel serverless needing multi-run/day | Configurable (e.g., every 5–15 min via GitHub Actions, cron-job.org, Cloud Scheduler) | Must call `GET /api/automation/cron/tick` with `Authorization: Bearer <CRON_SECRET>`. |

## 2. Environment Variables

| Variable | Purpose |
|---|---|
| `CRON_SECRET` | Bearer secret required by `/api/automation/cron/tick` (fail-closed on Vercel or when `REQUIRE_CRON_SECRET=true`). |
| `REQUIRE_CRON_SECRET=true` | Enforces `CRON_SECRET` verification on both `GET` and `POST` cron ticks. |
| `REQUIRE_DURABLE_QUEUE=true` | Forces `resolveDefaultQueueRepository()` to require a durable server-side Firestore client (never falls back to RAM). |
| `REQUIRE_BACKEND_AUTH=true` | Requires authenticated session token on `/api/automation/*` routes to resolve `workspaceId`. |
| `SCHEDULER_MODE=external-cron` | Declares that an external scheduler drives `/api/automation/cron/tick`. |

## 3. External Scheduler Example (Free Option)

Using an external HTTP cron runner (e.g., GitHub Actions scheduled workflow or cron-job.org) — **no paid service required**:

```bash
curl -fsS -H "Authorization: Bearer ${CRON_SECRET}" \
  "https://your-domain.example/api/automation/cron/tick"
```

When `CRON_SECRET` is configured:
- Missing or wrong token returns HTTP `401`.
- Valid token sweeps all workspace buckets independently and returns `sweptWorkspaces`, `dispatchedIds`, `simulatedIds`, `configRequiredIds`, `firedRoutines`, and `schedulerHealth`.

## 4. Health Monitoring Telemetry

Poll `GET /api/system/health` (or view the **SystemHealthPanel** UI):

- `schedulerHealth.lastCronExecution`: ISO timestamp of the latest sweep attempt.
- `schedulerHealth.lastSuccessfulExecution`: ISO timestamp of the latest completed sweep.
- `schedulerHealth.nextExpectedExecution`: Next expected run (`+30s` on Node worker, next `01:00 UTC` on Vercel daily cron, `null` for external cron).
- `schedulerHealth.overdueJobs`: Number of claimable jobs past their scheduled UTC timestamp (or `nextRetryAt`).
- `schedulerHealth.schedulerDelayMs`: Age of the oldest overdue job in milliseconds (`null` when none overdue).
- `schedulerHealth.workerHealth`: `"healthy" | "degraded" | "configuration_required" | "stopped"`.
- `schedulerHealth.queueStorage`: Active repository backend (`firestore`, `file-atomic`, `memory-ephemeral`, or `configuration_required`).
- `schedulerHealth.warning`: Explicit human-readable warning when storage is unconfigured, Vercel daily cron is active, or jobs are overdue.

## 5. Graceful Shutdown on Node.js

`server.ts` listens for `SIGTERM` and `SIGINT`, calls `stopAutonomousCronWorker()` and `stopWorkflowCronTicker()`, closes the HTTP server, and exits cleanly with status `0` (with a 5-second unref'd safety timeout). Both interval tickers are skipped when `process.env.VERCEL` or `NODE_ENV=test` is set.
