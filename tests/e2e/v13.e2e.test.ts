/**
 * SocialFlow V1.3 Live HTTP E2E Smoke Flow (`tests/e2e/v13.e2e.test.ts`).
 * Spawns tsx server.ts on port 3098 and exercises real HTTP routes end-to-end
 * strictly in demo/safe mode (no real posts, messages, payments, or shipping).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

test("E2E V1.3: Server routes cover social hub, demo publish, inbox webhook, KB approve, AI sales, and daily briefing", async () => {
  const port = "3098";
  const base = `http://127.0.0.1:${port}`;
  const wsHeaders = { "Content-Type": "application/json", "x-workspace-id": "ws-e2e-v13" };

  const child = spawn("./node_modules/.bin/tsx", ["server.ts"], {
    env: { ...process.env, PORT: port, NODE_ENV: "production" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    let ready = false;
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`${base}/api/health`);
        if (res.status === 200) {
          const data = (await res.json()) as { version?: string };
          assert.equal(data.version, "1.3.0-rc.1");
          ready = true;
          break;
        }
      } catch {
        // retry
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    assert.equal(ready, true, "Server failed to become healthy on port 3098");

    // 1. Social Hub provider catalog
    const provRes = await fetch(`${base}/api/v13/social/providers`);
    assert.equal(provRes.status, 200);
    const provJson = (await provRes.json()) as { providers: Array<{ id: string }> };
    assert.ok(provJson.providers.length === 6);

    // 2. Connect account without token -> configuration_required (never fake connected)
    const connRes = await fetch(`${base}/api/v13/social/accounts/connect`, {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({
        provider: "facebook_pages",
        displayName: "E2E Demo Page",
        externalAccountId: "e2e-page-1",
      }),
    });
    assert.equal(connRes.status, 201);
    const connJson = (await connRes.json()) as { account: { accountId: string; status: string } };
    assert.equal(connJson.account.status, "configuration_required");

    // 3. Publish in demo mode -> simulated (never published)
    const pubRes = await fetch(`${base}/api/v13/social/publish`, {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({
        campaignId: "e2e-cmp-1",
        accountIds: [connJson.account.accountId],
        content: "E2E test post",
        executionMode: "demo",
      }),
    });
    assert.equal(pubRes.status, 200);
    const pubJson = (await pubRes.json()) as { results: Array<{ status: string }> };
    assert.equal(pubJson.results[0].status, "simulated");

    // 4. Inbox webhook + duplicate dedup
    const whPayload = {
      eventId: "e2e-ev-1",
      accountId: connJson.account.accountId,
      provider: "facebook_pages",
      customerExternalId: "cus-e2e",
      customerName: "Khách E2E",
      text: "Cho em hỏi phí ship nội thành?",
      timestampMs: Date.now(),
    };
    const wh1 = await fetch(`${base}/api/v13/inbox/webhook`, {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify(whPayload),
    });
    assert.equal(wh1.status, 201);
    const wh2 = await fetch(`${base}/api/v13/inbox/webhook`, {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify(whPayload),
    });
    assert.equal(wh2.status, 200);
    const wh2Json = (await wh2.json()) as { duplicate: boolean };
    assert.equal(wh2Json.duplicate, true);

    // 5. KB upsert + approve + AI Sales suggestion cites approved doc
    const kbRes = await fetch(`${base}/api/v13/kb`, {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({
        id: "e2e-ship",
        title: "Chính sách ship",
        category: "shipping",
        content: "Miễn phí giao hàng nội thành cho đơn từ 500.000đ.",
        status: "draft",
      }),
    });
    assert.equal(kbRes.status, 201);
    const appRes = await fetch(`${base}/api/v13/kb/e2e-ship/approve`, {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({ approvedBy: "qa-lead" }),
    });
    assert.equal(appRes.status, 200);

    const aiRes = await fetch(`${base}/api/v13/ai-sales/analyze`, {
      method: "POST",
      headers: wsHeaders,
      body: JSON.stringify({ messageText: "Phí giao hàng nội thành sao shop?" }),
    });
    assert.equal(aiRes.status, 200);
    const aiJson = (await aiRes.json()) as { suggestion: { sources: Array<{ docId: string }>; requiresHumanHandoff: boolean } };
    assert.equal(aiJson.suggestion.requiresHumanHandoff, false);
    assert.equal(aiJson.suggestion.sources[0].docId, "e2e-ship");

    // 6. Daily briefing
    const briefRes = await fetch(`${base}/api/v13/briefing/daily`, { headers: wsHeaders });
    assert.equal(briefRes.status, 200);
    const briefJson = (await briefRes.json()) as { topThreePriorities: unknown[] };
    assert.ok(briefJson.topThreePriorities.length >= 1);

    // Graceful shutdown
    const exitCode = await new Promise<number | null>((resolve) => {
      const timer = setTimeout(() => child.kill("SIGKILL"), 6000);
      child.once("exit", (code) => {
        clearTimeout(timer);
        resolve(code);
      });
      child.kill("SIGTERM");
    });
    assert.equal(exitCode, 0);
  } finally {
    if (child.exitCode === null) child.kill("SIGKILL");
  }
});
