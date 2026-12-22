/**
 * SocialFlow V1.2.2 — REAL Firebase Firestore Emulator Integration Test Suite.
 *
 * How to run locally (requires Java 11+ and firebase-tools):
 *   npx firebase emulators:exec --only firestore "npm run test:emulator"
 *
 * This suite intentionally refuses to fake PASS results using mocks.
 * If FIRESTORE_EMULATOR_HOST is not set or the Emulator is unreachable,
 * the suite prints a clear BLOCKED message and skips all emulator assertions.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { initializeApp, getApps, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { wrapFirestoreInstance } from "../../server/persistence/firebaseAdmin";
import { FirestoreQueueRepository } from "../../server/persistence/queueRepository";

const EMULATOR_HOST = (process.env.FIRESTORE_EMULATOR_HOST || "").trim();
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "socialflow-emulator-test";

const SKIP_REASON = EMULATOR_HOST
  ? false
  : "BLOCKED: FIRESTORE_EMULATOR_HOST is not set. Run via: npx firebase emulators:exec --only firestore \"npm run test:emulator\" (requires Java 11+).";

async function createEmulatorRepo() {
  const app = getApps().length > 0 ? getApps()[0] : initializeApp({ projectId: PROJECT_ID });
  const db = getFirestore(app);
  const client = wrapFirestoreInstance(db);
  return { repo: new FirestoreQueueRepository(client, { databaseId: "(default)", emulatorActive: true }), db, app };
}

test("EMU-1..15: Real Firestore Emulator persistence, dual-worker claim, lease recovery, and workspace isolation", { skip: SKIP_REASON }, async () => {
  const { repo: workerA, db, app } = await createEmulatorRepo();
  const { repo: workerB } = await createEmulatorRepo();

  try {
    const status = await workerA.initialize();
    assert.equal(status.code, "FIRESTORE_READY");
    assert.equal(status.emulatorActive, true);

    const nowMs = Date.now();
    // 1. Write job to Emulator
    const saved = await workerA.upsertJob("emu-ws-a", {
      id: "emu-job-1",
      jobId: "emu-job-1",
      workspaceId: "emu-ws-a",
      status: "queued",
      title: "Emulator Job A",
      scheduledAtUtcMs: nowMs - 5_000,
      updatedAt: new Date(nowMs).toISOString(),
    });
    assert.equal(saved.ok, true);

    // 2 & 13. Fresh repository reads persisted job (cold-start recovery)
    const coldClient = wrapFirestoreInstance(db);
    const coldRepo = new FirestoreQueueRepository(coldClient, { databaseId: "(default)", emulatorActive: true });
    const loaded = await coldRepo.getJob("emu-ws-a", "emu-job-1");
    assert.equal(loaded?.title, "Emulator Job A");

    // 4 & 5. Two independent workers claim the same job simultaneously; exactly one wins
    const [claimA, claimB] = await Promise.all([
      workerA.claimJobAtomic({ workspaceId: "emu-ws-a", jobId: "emu-job-1", workerId: "emu-w1", nowMs, leaseMs: 10_000 }),
      workerB.claimJobAtomic({ workspaceId: "emu-ws-a", jobId: "emu-job-1", workerId: "emu-w2", nowMs, leaseMs: 10_000 }),
    ]);
    assert.equal([claimA, claimB].filter((c) => c.claimed).length, 1);

    const firstOwner = claimA.claimed ? "emu-w1" : "emu-w2";
    const secondOwner = claimA.claimed ? "emu-w2" : "emu-w1";

    // 6. Expired lease recovery
    const recovered = await workerB.claimJobAtomic({
      workspaceId: "emu-ws-a",
      jobId: "emu-job-1",
      workerId: secondOwner,
      nowMs: nowMs + 20_000,
      leaseMs: 10_000,
    });
    assert.equal(recovered.claimed, true);

    // 7. Stale worker cannot overwrite newer worker's result
    const staleWrite = await workerA.completeJob({
      workspaceId: "emu-ws-a",
      jobId: "emu-job-1",
      workerId: firstOwner,
      nextStatus: "published",
      patch: { externalPostId: "stale" },
      nowMs: nowMs + 21_000,
    });
    assert.equal(staleWrite.ok, false);
    assert.equal(staleWrite.reason, "lease_lost");

    // 14. Owner completes -> published; subsequent claim must fail
    const completed = await workerB.completeJob({
      workspaceId: "emu-ws-a",
      jobId: "emu-job-1",
      workerId: secondOwner,
      nextStatus: "published",
      patch: { externalPostId: "emu-real-post" },
      nowMs: nowMs + 22_000,
    });
    assert.equal(completed.ok, true);
    const reClaim = await workerA.claimJobAtomic({
      workspaceId: "emu-ws-a",
      jobId: "emu-job-1",
      workerId: "emu-w3",
      nowMs: nowMs + 60_000,
      leaseMs: 10_000,
    });
    assert.equal(reClaim.claimed, false);

    // 8 & 9. Same jobId across Workspace A & B stays isolated
    await workerA.syncWorkspaceJobs("emu-ws-b", [
      { id: "emu-job-1", jobId: "emu-job-1", workspaceId: "emu-ws-b", status: "queued", title: "Emulator Job B", updatedAt: new Date().toISOString() },
    ]);
    await workerA.syncWorkspaceJobs("emu-ws-a", []);
    const bJob = await workerB.getJob("emu-ws-b", "emu-job-1");
    assert.equal(bJob?.title, "Emulator Job B");
  } finally {
    await deleteApp(app).catch(() => undefined);
  }
});
