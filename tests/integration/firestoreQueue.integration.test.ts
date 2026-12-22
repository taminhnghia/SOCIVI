import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  FileQueueRepository,
  FirestoreQueueRepository,
  type FirestoreTransactionClient,
  type FirestoreTransactionHandle,
  type PersistedJobRecord,
} from "../../server/persistence/queueRepository";
import {
  configureQueueRepository,
  registerSafeUrlValidator,
  resetAutonomousRuntimeForTest,
  runCronSweepAsync,
  setExecutionModeAsync,
  syncCronQueueAsync,
} from "../../server/autonomousRuntime";
import {
  computeActualFrequencySeconds,
  evaluateSchedulerAdapterStatus,
} from "../../server/scheduler/schedulerAdapter";

/**
 * Realistic atomic in-memory FirestoreTransactionClient double for contract-level
 * integration testing (NOT a substitute for real Firebase Emulator tests in tests/emulator/).
 */
function createTransactionalStoreDouble(options?: {
  failWith?: () => Error | null;
}): {
  client: FirestoreTransactionClient;
  rawStore: Map<string, Record<string, unknown>>;
} {
  const rawStore = new Map<string, Record<string, unknown>>();
  let chain = Promise.resolve();

  const maybeFail = () => {
    const err = options?.failWith?.();
    if (err) throw err;
  };

  const client: FirestoreTransactionClient = {
    async runTransaction<T>(fn: (tx: FirestoreTransactionHandle) => Promise<T>): Promise<T> {
      const exec = chain.then(async () => {
        maybeFail();
        const staging = new Map<string, Record<string, unknown>>();
        const tx: FirestoreTransactionHandle = {
          async get(docPath) {
            maybeFail();
            const val = staging.get(docPath) ?? rawStore.get(docPath);
            return val ? (JSON.parse(JSON.stringify(val)) as Record<string, unknown>) : null;
          },
          set(docPath, data, opts) {
            const existing = staging.get(docPath) ?? rawStore.get(docPath);
            const next =
              opts?.merge && existing
                ? { ...JSON.parse(JSON.stringify(existing)), ...JSON.parse(JSON.stringify(data)) }
                : JSON.parse(JSON.stringify(data));
            staging.set(docPath, next);
          },
        };
        const out = await fn(tx);
        for (const [k, v] of staging.entries()) {
          rawStore.set(k, v);
        }
        return out;
      });
      chain = exec.then(
        () => undefined,
        () => undefined,
      );
      return exec;
    },
    async getDoc(docPath) {
      maybeFail();
      const val = rawStore.get(docPath);
      return val ? (JSON.parse(JSON.stringify(val)) as Record<string, unknown>) : null;
    },
    async setDoc(docPath, data, opts) {
      maybeFail();
      const existing = rawStore.get(docPath);
      const next =
        opts?.merge && existing
          ? { ...JSON.parse(JSON.stringify(existing)), ...JSON.parse(JSON.stringify(data)) }
          : JSON.parse(JSON.stringify(data));
      rawStore.set(docPath, next);
    },
    async listDocs(collectionPath, opts) {
      maybeFail();
      const prefix = `${collectionPath}/`;
      const out: Array<{ id: string; data: Record<string, unknown> }> = [];
      for (const [k, v] of rawStore.entries()) {
        if (!k.startsWith(prefix)) continue;
        const remainder = k.slice(prefix.length);
        if (remainder.includes("/")) continue;
        out.push({ id: remainder, data: JSON.parse(JSON.stringify(v)) as Record<string, unknown> });
      }
      return opts?.limit ? out.slice(0, opts.limit) : out;
    },
    async ping() {
      maybeFail();
    },
  };

  return { client, rawStore };
}

test("INT-1/2/13: Document-per-job write, fresh repository reload, and cold-start recovery", async () => {
  const { client, rawStore } = createTransactionalStoreDouble();
  const repo1 = new FirestoreQueueRepository(client, { databaseId: "test-db" });
  const initStatus = await repo1.initialize();
  assert.equal(initStatus.code, "FIRESTORE_READY");

  const job: PersistedJobRecord = {
    id: "j-100",
    jobId: "j-100",
    workspaceId: "ws-cold",
    status: "queued",
    title: "Cold Start Post",
    scheduledAtUtcMs: Date.now() - 10_000,
    updatedAt: new Date().toISOString(),
  };
  const saved = await repo1.upsertJob("ws-cold", job);
  assert.equal(saved.ok, true);
  assert.ok(rawStore.has("workspaces/ws-cold/automationJobs/j-100"));

  // Simulate cold start with a brand-new repository instance
  const repoCold = new FirestoreQueueRepository(client, { databaseId: "test-db" });
  const loaded = await repoCold.loadWorkspace("ws-cold");
  assert.equal(loaded.jobs.length, 1);
  assert.equal(loaded.jobs[0].jobId, "j-100");
  assert.equal(loaded.jobs[0].title, "Cold Start Post");
});

test("INT-3: Child process restart recovers FileQueueRepository jobs intact", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sf-proc-restart-"));
  const filePath = path.join(tmpDir, "queue.json");
  try {
    const writeCode = `
      (async () => {
        const { FileQueueRepository } = await import("./server/persistence/queueRepository.ts");
        const r = new FileQueueRepository({ filePath: ${JSON.stringify(filePath)} });
        await r.upsertJob("ws-proc", {
          id: "proc-job-1",
          jobId: "proc-job-1",
          workspaceId: "ws-proc",
          status: "queued",
          title: "Cross-Process Job",
          updatedAt: new Date().toISOString()
        });
      })().catch((e) => { console.error(e); process.exit(1); });
    `;
    const r1 = spawnSync("./node_modules/.bin/tsx", ["-e", writeCode], { encoding: "utf8" });
    assert.equal(r1.status, 0, r1.stderr);

    const readCode = `
      (async () => {
        const { FileQueueRepository } = await import("./server/persistence/queueRepository.ts");
        const r = new FileQueueRepository({ filePath: ${JSON.stringify(filePath)} });
        const j = await r.getJob("ws-proc", "proc-job-1");
        console.log(JSON.stringify(j));
      })().catch((e) => { console.error(e); process.exit(1); });
    `;
    const r2 = spawnSync("./node_modules/.bin/tsx", ["-e", readCode], { encoding: "utf8" });
    assert.equal(r2.status, 0, r2.stderr);
    const parsed = JSON.parse(r2.stdout.trim()) as PersistedJobRecord;
    assert.equal(parsed.id, "proc-job-1");
    assert.equal(parsed.title, "Cross-Process Job");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("INT-4/5/6/7: Dual-worker atomic claim, expired lease recovery, and stale worker overwrite guard", async () => {
  const { client } = createTransactionalStoreDouble();
  const workerA = new FirestoreQueueRepository(client);
  const workerB = new FirestoreQueueRepository(client);

  await workerA.upsertJob("ws-lock", {
    id: "lock-1",
    jobId: "lock-1",
    workspaceId: "ws-lock",
    status: "queued",
    updatedAt: new Date().toISOString(),
  });

  const t0 = Date.now();
  const [cA, cB] = await Promise.all([
    workerA.claimJobAtomic({ workspaceId: "ws-lock", jobId: "lock-1", workerId: "wA", nowMs: t0, leaseMs: 30_000 }),
    workerB.claimJobAtomic({ workspaceId: "ws-lock", jobId: "lock-1", workerId: "wB", nowMs: t0, leaseMs: 30_000 }),
  ]);
  assert.equal([cA, cB].filter((c) => c.claimed).length, 1);

  const firstOwner = cA.claimed ? "wA" : "wB";
  const secondOwner = cA.claimed ? "wB" : "wA";

  // After lease expiry, the other worker reclaims the job
  const reclaimed = await workerB.claimJobAtomic({
    workspaceId: "ws-lock",
    jobId: "lock-1",
    workerId: secondOwner,
    nowMs: t0 + 45_000,
    leaseMs: 30_000,
  });
  assert.equal(reclaimed.claimed, true);

  // Stale first worker MUST NOT overwrite the newer worker's job!
  const staleComplete = await workerA.completeJob({
    workspaceId: "ws-lock",
    jobId: "lock-1",
    workerId: firstOwner,
    nextStatus: "published",
    patch: { externalPostId: "stale-post" },
    nowMs: t0 + 46_000,
  });
  assert.equal(staleComplete.ok, false);
  assert.equal(staleComplete.reason, "lease_lost");

  // Current owner completes cleanly
  const validComplete = await workerB.completeJob({
    workspaceId: "ws-lock",
    jobId: "lock-1",
    workerId: secondOwner,
    nextStatus: "published",
    patch: { externalPostId: "valid-post" },
    nowMs: t0 + 47_000,
  });
  assert.equal(validComplete.ok, true);
  assert.equal(validComplete.job?.externalPostId, "valid-post");
});

test("INT-8/9: Workspace A & B same jobId isolation and sync safety", async () => {
  const { client } = createTransactionalStoreDouble();
  const repo = new FirestoreQueueRepository(client);
  await repo.syncWorkspaceJobs("ws-a", [
    { id: "same-id", jobId: "same-id", workspaceId: "ws-a", status: "queued", title: "A", updatedAt: new Date().toISOString() },
  ]);
  await repo.syncWorkspaceJobs("ws-b", [
    { id: "same-id", jobId: "same-id", workspaceId: "ws-b", status: "queued", title: "B", updatedAt: new Date().toISOString() },
  ]);

  // Empty sync on A must leave B intact
  await repo.syncWorkspaceJobs("ws-a", []);
  const bJob = await repo.getJob("ws-b", "same-id");
  assert.equal(bJob?.title, "B");
});

test("INT-10/11: Firestore outage, permission error, and missing credentials never report ready/saved", async () => {
  // Missing credentials
  const unconfigured = new FirestoreQueueRepository(null);
  assert.equal((await unconfigured.getHealthStatus()).code, "FIRESTORE_NOT_CONFIGURED");
  assert.equal((await unconfigured.upsertJob("ws", { id: "x", jobId: "x", workspaceId: "ws", status: "queued", updatedAt: "" })).ok, false);

  configureQueueRepository(unconfigured as unknown as FileQueueRepository<import("../../server/autonomousRuntime").PersistedMultiWorkspaceSnapshot>);
  const liveAttempt = await setExecutionModeAsync("live", "ws-err");
  assert.equal(liveAttempt.ok, false);
  assert.equal(liveAttempt.errorCode, "configuration_required");

  // Outage (UNAVAILABLE)
  let shouldFail: Error | null = new Error("14 UNAVAILABLE: backend unreachable");
  const failingStore = createTransactionalStoreDouble({ failWith: () => shouldFail });
  const failingRepo = new FirestoreQueueRepository(failingStore.client);
  const failedSave = await failingRepo.upsertJob("ws", {
    id: "f1",
    jobId: "f1",
    workspaceId: "ws",
    status: "queued",
    updatedAt: new Date().toISOString(),
  });
  assert.equal(failedSave.ok, false);
  assert.equal(failedSave.errorCode, "FIRESTORE_UNAVAILABLE");
  assert.equal((await failingRepo.getHealthStatus()).durable, false);
  assert.equal((await failingRepo.getHealthStatus()).lastPersistedAt, null);

  // Permission error
  shouldFail = new Error("7 PERMISSION_DENIED: missing or insufficient permissions");
  const permSave = await failingRepo.upsertJob("ws", {
    id: "f2",
    jobId: "f2",
    workspaceId: "ws",
    status: "queued",
    updatedAt: new Date().toISOString(),
  });
  assert.equal(permSave.ok, false);
  assert.equal(permSave.errorCode, "FIRESTORE_PERMISSION_ERROR");

  resetAutonomousRuntimeForTest({ executionMode: "demo" });
});

test("INT-12/14/15: Full async sweep runtime — retry safety, published guard, parallel multi-worker no data loss", async () => {
  const { client } = createTransactionalStoreDouble();
  const repo = new FirestoreQueueRepository(client);
  configureQueueRepository(repo as unknown as FileQueueRepository<import("../../server/autonomousRuntime").PersistedMultiWorkspaceSnapshot>);
  registerSafeUrlValidator((url) => url.startsWith("https://example.com/"));

  const pastIso = new Date(Date.now() - 60_000).toISOString();
  await syncCronQueueAsync({
    workspaceId: "ws-e2e",
    executionMode: "live",
    outboundWebhookUrl: "https://example.com/hook",
    posts: [
      { id: "j1", title: "Retry Job", content: "Body", targetPage: "P", platform: "facebook", scheduledAt: pastIso, status: "scheduled" },
      { id: "j2", title: "Publish Once", content: "Body", targetPage: "P", platform: "facebook", scheduledAt: pastIso, status: "scheduled" },
      { id: "j3", title: "Parallel Job", content: "Body", targetPage: "P", platform: "facebook", scheduledAt: pastIso, status: "scheduled" },
    ],
  });

  // First sweep: j1 gets 503 -> retry_wait; j2 & j3 get confirmed published
  const calls: string[] = [];
  const sweep1 = await runCronSweepAsync({
    workspaceId: "ws-e2e",
    workerId: "worker-1",
    maxBatch: 5,
    fetcher: async (_url, _event, payload) => {
      const job = (payload as { job: { jobId: string } }).job;
      calls.push(job.jobId);
      if (job.jobId === "j1") {
        return { ok: false, status: 503, retryAfterHeader: "60", body: null, timedOut: false };
      }
      return {
        ok: true,
        status: 200,
        retryAfterHeader: null,
        body: { confirmed: true, externalPostId: `ext_${job.jobId}` },
        timedOut: false,
      };
    },
  });
  assert.deepEqual(sweep1.retryIds, ["j1"]);
  assert.deepEqual(sweep1.dispatchedIds.sort(), ["j2", "j3"]);

  // Second sweep right away: published jobs MUST NOT repost; j1 is in retry_wait future so skipped
  calls.length = 0;
  await runCronSweepAsync({
    workspaceId: "ws-e2e",
    workerId: "worker-2",
    fetcher: async (_url, _event, payload) => {
      const job = (payload as { job: { jobId: string } }).job;
      calls.push(job.jobId);
      return { ok: true, status: 200, retryAfterHeader: null, body: { confirmed: true, externalPostId: "dup" }, timedOut: false };
    },
  });
  assert.deepEqual(calls, []);

  // Parallel sweep race check: seed 1 new due job, run 2 workers simultaneously
  await syncCronQueueAsync({
    workspaceId: "ws-race",
    executionMode: "demo",
    posts: [
      { id: "race-1", title: "Race", content: "Body", targetPage: "P", platform: "facebook", scheduledAt: pastIso, status: "scheduled" },
    ],
  });
  const [swA, swB] = await Promise.all([
    runCronSweepAsync({ workspaceId: "ws-race", workerId: "wA" }),
    runCronSweepAsync({ workspaceId: "ws-race", workerId: "wB" }),
  ]);
  const simCount = swA.simulatedIds.length + swB.simulatedIds.length;
  assert.equal(simCount, 1);

  resetAutonomousRuntimeForTest({ executionMode: "demo" });
});

test("INT-Scheduler: Scheduler 24/7 adapter tracks cadence, backlog, stall, and honest ready24x7 flag", () => {
  assert.equal(computeActualFrequencySeconds([1000, 61000, 121000]), 60);

  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  const vercelStatus = evaluateSchedulerAdapterStatus({
    lastCronExecution: new Date().toISOString(),
    lastSuccessfulExecution: new Date().toISOString(),
    previousRunTimestamps: [Date.now() - 86_400_000, Date.now()],
    overdueJobs: 2,
    maxDelayMs: 600_000,
    backlogRemaining: 3,
    workerStopped: false,
    queueStorage: {
      backend: "firestore",
      code: "FIRESTORE_READY",
      durable: true,
      configurationRequired: false,
      filePath: null,
      databaseId: "(default)",
      emulatorActive: false,
      lastPersistedAt: new Date().toISOString(),
      lastError: null,
      message: "ok",
    },
  });
  assert.equal(vercelStatus.ready24x7, false);
  assert.equal(vercelStatus.backlogRemaining, 3);
  process.env.VERCEL = prevVercel;
});
