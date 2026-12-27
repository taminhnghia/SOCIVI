/**
 * SOCIVI V2.12.1 RC (MP181–MP185) — Customer Zero Security, Workflow,
 * Durability & 8-Platform Matrix Verification Suite.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express from "express";
import { adminCreateMember, adminDeleteMember, loginMember } from "../server/memberAuth";
import { customerZeroRouter } from "../server/routes/customerZeroRoutes";
import {
  CUSTOMER_ZERO_VERSION,
  CUSTOMER_ZERO_WORKFLOW_DEFINITIONS,
  buildMp183DurabilityReport,
  getCustomerZeroWorkflow,
  getMultiplatformHubContract,
  getVerifiedMultiplatformMatrix,
  recordCustomerZeroAudit,
  resetCustomerZeroReplayCacheForTest,
  resetCustomerZeroWorkflow,
  updateCustomerZeroWorkflowStep,
} from "../server/services/customerZeroService";
import { V29DurableEnterpriseStore } from "../server/persistence/v29DurableStore";
import { resetSecurityCachesForTest } from "../server/middleware/workspaceGuard";

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/socivi/customer-zero", customerZeroRouter);
  return app;
}

async function withServer(fn: (baseUrl: string) => Promise<void>) {
  const app = createTestApp();
  const server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

function makeMemberToken(role: "admin" | "manager" | "editor" | "viewer", tag: string) {
  const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const email = `mp181_${role}_${tag}_${stamp}@example.com`;
  const username = `mp181_${role}_${tag}_${stamp}`;
  const password = "StrongPassword!123";
  const created = adminCreateMember({
    displayName: `MP181 ${role}`,
    username,
    email,
    authType: "member",
    role,
    password,
  });
  assert.equal(created.ok, true);
  const logged = loginMember({ identifier: username, password });
  assert.equal(logged.ok, true);
  return {
    id: created.member.id,
    email: created.member.email,
    token: logged.token,
    cleanup: () => adminDeleteMember(created.member.id),
  };
}

test("MP181: Unauthenticated same-origin requests are rejected (401); cross-origin rejected (403)", async () => {
  resetSecurityCachesForTest();
  resetCustomerZeroReplayCacheForTest();

  await withServer(async (baseUrl) => {
    const sameOrigin = { Origin: baseUrl, "Content-Type": "application/json", "x-workspace-id": "roar-coffee-pilot" };
    const protectedEndpoints: Array<[string, string, Record<string, unknown>?]> = [
      ["GET", "/onboarding"],
      ["PUT", "/onboarding", { brandId: "roar" }],
      ["GET", "/audit"],
      ["POST", "/google/test-access", {}],
      ["POST", "/google/sync", { rows: [{ contentCode: "RWA001", title: "Test" }] }],
      ["POST", "/google/rollback", { batchId: "batch_1" }],
      ["POST", "/google/retry-writeback", {}],
      ["POST", "/quota/consume", { attempts: 1 }],
      ["POST", "/metrics/event", { eventType: "verified_post", success: true }],
      ["POST", "/workflow/steps/dry_run", { status: "completed" }],
      ["POST", "/workflow/reset", {}],
      ["POST", "/fixtures/sanitized", {}],
    ];

    for (const [method, route, body] of protectedEndpoints) {
      const res = await fetch(`${baseUrl}/api/socivi/customer-zero${route}`, {
        method,
        headers: sameOrigin,
        body: body ? JSON.stringify(body) : undefined,
      });
      assert.equal(res.status, 401, `Expected 401 for unauthenticated ${method} ${route} even with same-origin header`);
    }

    // Cross-origin CSRF guard still returns 403
    const csrfRes = await fetch(`${baseUrl}/api/socivi/customer-zero/onboarding`, {
      method: "PUT",
      headers: {
        Origin: "https://evil.example.com",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ brandId: "hack" }),
    });
    assert.equal(csrfRes.status, 403);
    const csrfJson = (await csrfRes.json()) as { code?: string };
    assert.equal(csrfJson.code, "CSRF_ORIGIN_MISMATCH");
  });
});

test("MP181: Per-endpoint RBAC matrix, cross-workspace denial, replay guard, tamper checks & audit log", async () => {
  resetSecurityCachesForTest();
  resetCustomerZeroReplayCacheForTest();

  const owner = makeMemberToken("admin", "owner");
  const manager = makeMemberToken("manager", "mgr");
  const editor = makeMemberToken("editor", "ed");
  const viewer = makeMemberToken("viewer", "vw");

  try {
    await withServer(async (baseUrl) => {
      const hdr = (token: string, wsId: string, nonce?: string) => ({
        Authorization: `Bearer ${token}`,
        "x-workspace-id": wsId,
        Origin: baseUrl,
        "Content-Type": "application/json",
        ...(nonce ? { "x-request-nonce": nonce } : {}),
      });

      // Viewer & Editor denied on protected routes
      for (const actor of [viewer, editor]) {
        const putRes = await fetch(`${baseUrl}/api/socivi/customer-zero/onboarding`, {
          method: "PUT",
          headers: hdr(actor.token, actor.id, `n_${Math.random()}`),
          body: JSON.stringify({ brandId: "b1" }),
        });
        assert.equal(putRes.status, 403);

        const syncRes = await fetch(`${baseUrl}/api/socivi/customer-zero/google/sync`, {
          method: "POST",
          headers: hdr(actor.token, actor.id, `n_${Math.random()}`),
          body: JSON.stringify({ rows: [{ contentCode: "RWA001", title: "x" }] }),
        });
        assert.equal(syncRes.status, 403);

        const auditRes = await fetch(`${baseUrl}/api/socivi/customer-zero/audit`, {
          headers: hdr(actor.token, actor.id),
        });
        assert.equal(auditRes.status, 403);
      }

      // Cross-workspace access denied (non-super_admin targeting another workspace)
      const crossWsRes = await fetch(`${baseUrl}/api/socivi/customer-zero/onboarding`, {
        headers: hdr(manager.token, owner.id),
      });
      assert.equal(crossWsRes.status, 403);
      const crossJson = (await crossWsRes.json()) as { code?: string };
      assert.equal(crossJson.code, "CROSS_WORKSPACE_DENIED");

      // Manager allowed on manager routes, denied on Owner/Admin-only routes
      const mgrStep = await fetch(`${baseUrl}/api/socivi/customer-zero/workflow/steps/select_workspace_brand_cip`, {
        method: "POST",
        headers: hdr(manager.token, manager.id, "nonce-mgr-step-1"),
        body: JSON.stringify({
          status: "completed",
          verificationResult: "Brand selected",
          evidenceRef: "ev_01",
        }),
      });
      assert.equal(mgrStep.status, 200);

      // Replay nonce rejected (409)
      const mgrReplay = await fetch(`${baseUrl}/api/socivi/customer-zero/workflow/steps/select_workspace_brand_cip`, {
        method: "POST",
        headers: hdr(manager.token, manager.id, "nonce-mgr-step-1"),
        body: JSON.stringify({ status: "completed" }),
      });
      assert.equal(mgrReplay.status, 409);
      const replayJson = (await mgrReplay.json()) as { code?: string };
      assert.equal(replayJson.code, "REPLAY_DETECTED");

      const mgrOnboardingPut = await fetch(`${baseUrl}/api/socivi/customer-zero/onboarding`, {
        method: "PUT",
        headers: hdr(manager.token, manager.id, "nonce-mgr-ob"),
        body: JSON.stringify({ brandId: "x" }),
      });
      assert.equal(mgrOnboardingPut.status, 403);

      const mgrRollback = await fetch(`${baseUrl}/api/socivi/customer-zero/google/rollback`, {
        method: "POST",
        headers: hdr(manager.token, manager.id, "nonce-mgr-rb"),
        body: JSON.stringify({ batchId: "b1" }),
      });
      assert.equal(mgrRollback.status, 403);

      const mgrQuota = await fetch(`${baseUrl}/api/socivi/customer-zero/quota/consume`, {
        method: "POST",
        headers: hdr(manager.token, manager.id, "nonce-mgr-q"),
        body: JSON.stringify({ attempts: 1 }),
      });
      assert.equal(mgrQuota.status, 403);

      // Owner allowed + quota/metrics tamper guards enforced
      const obOk = await fetch(`${baseUrl}/api/socivi/customer-zero/onboarding`, {
        method: "PUT",
        headers: hdr(owner.token, owner.id, "nonce-owner-ob-1"),
        body: JSON.stringify({ brandId: "pilot", dryRunMode: true, livePublishEnabled: false }),
      });
      assert.equal(obOk.status, 200);

      const quotaResetTamper = await fetch(`${baseUrl}/api/socivi/customer-zero/quota/consume`, {
        method: "POST",
        headers: hdr(owner.token, owner.id, "nonce-owner-q-reset"),
        body: JSON.stringify({ reset: true, attempts: 1 }),
      });
      assert.equal(quotaResetTamper.status, 400);

      const quotaNegTamper = await fetch(`${baseUrl}/api/socivi/customer-zero/quota/consume`, {
        method: "POST",
        headers: hdr(owner.token, owner.id, "nonce-owner-q-neg"),
        body: JSON.stringify({ attempts: -3 }),
      });
      assert.equal(quotaNegTamper.status, 400);

      const metricTamper = await fetch(`${baseUrl}/api/socivi/customer-zero/metrics/event`, {
        method: "POST",
        headers: hdr(owner.token, owner.id, "nonce-owner-m-bad"),
        body: JSON.stringify({ eventType: "post_processed", durationSeconds: -10 }),
      });
      assert.equal(metricTamper.status, 400);

      const metricOk = await fetch(`${baseUrl}/api/socivi/customer-zero/metrics/event`, {
        method: "POST",
        headers: hdr(owner.token, owner.id, "nonce-owner-m-ok"),
        body: JSON.stringify({ eventType: "verified_post", success: true, durationSeconds: 45, costUsd: 0.02 }),
      });
      assert.equal(metricOk.status, 201);

      // Immutable audit log recorded mutations
      const auditList = await fetch(`${baseUrl}/api/socivi/customer-zero/audit`, {
        headers: hdr(owner.token, owner.id),
      });
      assert.equal(auditList.status, 200);
      const auditJson = (await auditList.json()) as { events: Array<{ action: string; actorEmail: string }> };
      assert.ok(auditJson.events.some((e) => e.action === "onboarding.update" && e.actorEmail === owner.email));
      assert.ok(auditJson.events.some((e) => e.action === "metrics.record"));
    });
  } finally {
    owner.cleanup();
    manager.cleanup();
    editor.cleanup();
    viewer.cleanup();
  }
});

test("MP182: 15-step workflow persists across fresh store reload with actor, timestamp & evidenceRef", async () => {
  assert.equal(CUSTOMER_ZERO_VERSION, "2.12.1-rc.1");
  assert.equal(CUSTOMER_ZERO_WORKFLOW_DEFINITIONS.length, 15);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "socivi-mp182-"));
  try {
    const store1 = new V29DurableEnterpriseStore({ preferredBackend: "local_json", localJsonDir: tmpDir });
    const updated = await updateCustomerZeroWorkflowStep(
      "ws_mp182",
      "verify_canonical_page_id",
      {
        status: "completed",
        verificationResult: "Canonical Page ID confirmed via GET /me/accounts",
        evidenceRef: "ev_page_check_001",
      },
      { id: "u1", email: "owner@example.com", role: "workspace_owner" },
      store1,
    );
    assert.ok(updated);
    assert.equal(updated.completedCount, 1);

    // Reload fresh store instance against same durable directory
    const store2 = new V29DurableEnterpriseStore({ preferredBackend: "local_json", localJsonDir: tmpDir });
    const reloaded = await getCustomerZeroWorkflow("ws_mp182", store2);
    assert.equal(reloaded.totalSteps, 15);
    assert.equal(reloaded.completedCount, 1);
    const step6 = reloaded.steps.find((s) => s.stepId === "verify_canonical_page_id");
    assert.ok(step6);
    assert.equal(step6.status, "completed");
    assert.equal(step6.actorEmail, "owner@example.com");
    assert.equal(step6.actorRole, "workspace_owner");
    assert.equal(step6.evidenceRef, "ev_page_check_001");
    assert.ok(step6.updatedAt);

    // Audit redaction check
    const audit = await recordCustomerZeroAudit(
      "ws_mp182",
      {
        action: "test.redaction",
        actorId: "u1",
        actorEmail: "owner@example.com",
        actorRole: "workspace_owner",
        outcome: "allowed",
        correlationId: "corr_1",
        summary: "Ensure secrets are redacted",
        metadata: { accessToken: "super-secret-token", safeNote: "ok" },
      },
      store2,
    );
    assert.equal((audit.metadata as Record<string, unknown>).accessToken, "[REDACTED]");
    assert.equal((audit.metadata as Record<string, unknown>).safeNote, "ok");

    const reset = await resetCustomerZeroWorkflow(
      "ws_mp182",
      { id: "u1", email: "owner@example.com", role: "workspace_owner" },
      store2,
    );
    assert.equal(reset.completedCount, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("MP183 & MP184: Durability honesty & 8-platform CONNECTED strictness", async () => {
  const store = new V29DurableEnterpriseStore({ preferredBackend: "demo_memory", allowDemoMemory: true });
  const report = await buildMp183DurabilityReport("ws_mp183", store, {});
  assert.equal(report.persistence.firestoreActive, false);
  assert.equal(report.persistence.coldStartSafe, false);
  assert.equal(report.persistence.vercelTmpReliance, false);
  assert.equal(report.mediaStorage.status, "CONFIGURATION_REQUIRED");
  assert.equal(report.overallStatus, "CONFIGURATION_REQUIRED");

  // MP184: Exact 8 platforms
  const basePlatforms = getMultiplatformHubContract({});
  assert.equal(basePlatforms.length, 8);
  const ids = basePlatforms.map((p) => p.platformId);
  for (const required of [
    "facebook_pages",
    "instagram_professional",
    "tiktok",
    "youtube",
    "zalo_oa",
    "linkedin_org",
    "threads",
    "x_twitter",
  ]) {
    assert.ok(ids.includes(required), `Missing platform ${required}`);
  }

  // Env credentials ALONE must NOT report CONNECTED
  const metaEnv = { FACEBOOK_APP_ID: "test_app_id", FACEBOOK_APP_SECRET: "test_app_secret" };
  const credOnly = await getVerifiedMultiplatformMatrix("ws_mp184", store, metaEnv);
  assert.equal(credOnly.connectedCount, 0);
  assert.equal(credOnly.platforms.find((p) => p.platformId === "facebook_pages")?.mode, "CONFIGURATION_REQUIRED");

  // Adding a verified non-expired social account transitions to CONNECTED
  const nowIso = new Date().toISOString();
  await store.put("ws_mp184", "socialAccounts", {
    id: "acc_fb_1",
    workspaceId: "ws_mp184",
    version: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    platformId: "facebook_pages",
    status: "connected",
    canonicalIdVerified: true,
    liveVerified: false,
    tokenExpired: false,
  });
  const withAcc = await getVerifiedMultiplatformMatrix("ws_mp184", store, metaEnv);
  assert.equal(withAcc.connectedCount, 1);
  assert.equal(withAcc.verifiedLiveCount, 0);
  assert.equal(withAcc.platforms.find((p) => p.platformId === "facebook_pages")?.mode, "CONNECTED");

  // Adding liveVerified transitions to VERIFIED_LIVE
  await store.put("ws_mp184", "socialAccounts", {
    id: "acc_fb_1",
    workspaceId: "ws_mp184",
    version: 2,
    createdAt: nowIso,
    updatedAt: nowIso,
    platformId: "facebook_pages",
    status: "connected",
    canonicalIdVerified: true,
    liveVerified: true,
    tokenExpired: false,
  });
  const withLive = await getVerifiedMultiplatformMatrix("ws_mp184", store, metaEnv);
  assert.equal(withLive.verifiedLiveCount, 1);
  assert.equal(withLive.platforms.find((p) => p.platformId === "facebook_pages")?.mode, "VERIFIED_LIVE");
});
