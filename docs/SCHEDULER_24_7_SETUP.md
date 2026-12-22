# Scheduler 24/7 Setup Guide (`V1.2.2`)

`server/scheduler/schedulerAdapter.ts` decouples cron execution from the hosting runtime so SocialFlow honestly reports whether 24/7 automation is actually active (`ready24x7`).

## 1. Execution Modes

| Mode | Where Used | Frequency | `ready24x7` Requirement |
| --- | --- | --- | --- |
| `node-interval` | Long-running Node.js server (Docker, VM, Railway, Render, local dev) | Continuous in-process interval | Durable queue (`FileQueueRepository` or `FirestoreQueueRepository`) + healthy recent sweep |
| `vercel-cron-daily` | Vercel Hobby default (`vercel.json` `0 1 * * *`) | Once per day (`01:00 UTC`) | Always reports **`ready24x7: false`** (daily cadence cannot serve time-sensitive scheduled posts) |
| `external-cron` | Vercel / serverless + external HTTP cron | Every 1–5 minutes | Durable Firestore queue (`FIRESTORE_READY`) + `EXPECTED_CRON_INTERVAL_SECONDS <= 300` + authenticated non-stalled ticks |

## 2. External Cron Setup (Recommended for Vercel Hobby — Free Tier)

Keep `vercel.json` daily cron (`0 1 * * *`) as a fallback safety net, and add a free external scheduler hitting:

```
GET https://<your-domain>/api/automation/cron/tick
Authorization: Bearer <CRON_SECRET>
```

Environment variables:

```env
SCHEDULER_MODE=external-cron
EXPECTED_CRON_INTERVAL_SECONDS=300
CRON_MAX_JOBS_PER_SWEEP=5
CRON_MAX_EXECUTION_MS=20000
CRON_SECRET=<long-random-secret>
REQUIRE_CRON_SECRET=true
```

### Option A: GitHub Actions (free scheduled workflow)

```yaml
name: SocialFlow Cron Tick
on:
  schedule:
    - cron: "*/5 * * * *"
  workflow_dispatch:

jobs:
  tick:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger authenticated sweep
        run: |
          curl --fail --silent --show-error \
            -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}" \
            "${{ secrets.APP_URL }}/api/automation/cron/tick"
```

### Option B: cron-job.org (free HTTP cron)

1. Create a job pointing to `https://<your-domain>/api/automation/cron/tick`.
2. Set schedule to every **1 to 5 minutes** (`*/5 * * * *`).
3. Add header `Authorization: Bearer <CRON_SECRET>`.
4. Set timeout to **25 seconds** (under Vercel's `maxDuration: 30`).

## 3. Batch Budget & Safety Guards

Each sweep respects:

- **`CRON_MAX_JOBS_PER_SWEEP`** (default `5`): caps jobs processed per invocation.
- **`CRON_MAX_EXECUTION_MS`** (default `20000`): stops claiming new jobs before serverless timeout (`maxDuration: 30`).
- **Transactional Lease Guard**: `claimJobAtomic` claims inside a Firestore transaction; outbound HTTP calls execute **outside** the transaction; `completeJob` / `scheduleRetry` / `failJob` verify `workerId` lease ownership so a slower worker can never overwrite a newer worker.

## 4. Telemetry Exposed in `/api/system/health`

- `ready24x7`: boolean honest readiness gate
- `actualFrequencySeconds`: measured interval between recent sweeps
- `backlogRemaining`: due/queued jobs waiting after the sweep
- `stalled`: `true` when elapsed time exceeds expected cadence threshold
- `maxJobsPerSweep` / `maxExecutionMs`: active budget limits
- `warning`: human-readable remediation hint when degraded
