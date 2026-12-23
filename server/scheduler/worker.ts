/**
 * SOCIVI V2.2 — Dedicated Standalone Scheduler Worker (MP13).
 *
 * Run outside Vercel (e.g., Railway, Fly.io, Render, VPS, or Docker):
 *   SCHEDULER_MODE=dedicated-worker npx tsx server/scheduler/worker.ts
 *
 * Features:
 * - Graceful SIGINT/SIGTERM shutdown.
 * - Transactional job claiming via initializeAutonomousRuntime() & runCronSweepAsync().
 * - Honors quiet hours and manual pause state.
 * - Logs honest heartbeat, processed counts, and storage backend status.
 */
import "dotenv/config";
import { initializeAutonomousRuntime, runCronSweepAsync, getSchedulerHealth } from "../autonomousRuntime";
import {
  DEFAULT_SCHEDULER_TIMEZONE,
  getSchedulerPauseState,
  isWithinQuietHours,
  resolveSchedulerAdapterConfig,
} from "./schedulerAdapter";

const workerId = `worker_${process.pid}_${Math.random().toString(36).slice(2, 7)}`;
let stopping = false;

async function main() {
  const cfg = resolveSchedulerAdapterConfig();
  const intervalMs = Math.max(10_000, cfg.intervalMs ?? 30_000);
  const timeZone = cfg.defaultTimezone || DEFAULT_SCHEDULER_TIMEZONE;

  console.log(`[SOCIVI Worker] Starting ${workerId} (mode=${cfg.mode}, interval=${intervalMs}ms, tz=${timeZone})`);
  await initializeAutonomousRuntime();

  const runTick = async () => {
    if (stopping) return;
    const pause = getSchedulerPauseState();
    if (pause.paused) {
      console.log(`[SOCIVI Worker] Skipped tick (paused: ${pause.reason})`);
      return;
    }
    if (process.env.RESPECT_QUIET_HOURS === "true" && isWithinQuietHours({ timeZone })) {
      console.log(`[SOCIVI Worker] Skipped tick (quiet hours in ${timeZone})`);
      return;
    }
    try {
      const result = await runCronSweepAsync({ workerId, maxBatch: cfg.maxJobsPerSweep });
      const processedCount =
        result.dispatchedIds.length +
        result.simulatedIds.length +
        result.failedIds.length +
        result.configRequiredIds.length;
      const health = getSchedulerHealth();
      console.log(
        `[SOCIVI Worker] Tick OK | processed=${processedCount} | overdue=${health.overdueJobs} | ready24x7=${health.ready24x7} | backend=${health.queueStorage.backend}`,
      );
    } catch (err) {
      console.error("[SOCIVI Worker] Tick error:", err instanceof Error ? err.message : String(err));
    }
  };

  await runTick();
  const timer = setInterval(() => {
    void runTick();
  }, intervalMs);

  const shutdown = (signal: string) => {
    if (stopping) return;
    stopping = true;
    clearInterval(timer);
    console.log(`[SOCIVI Worker] Received ${signal}, shutting down cleanly...`);
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

// Run only when executed directly
const invokedDirectly = process.argv[1]?.includes("scheduler/worker");
if (invokedDirectly) {
  void main();
}

export { main as startDedicatedSchedulerWorker };
