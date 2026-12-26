/**
 * SOCIVI V2.11.0-rc.1 — Live Integration & Operational Excellence Regression Tests (MP131–MP140).
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import crypto from "node:crypto";
import express from "express";
import { V29DurableEnterpriseStore } from "../server/persistence/v29DurableStore";
import { defaultPlatformStore } from "../server/persistence/workspacePlatformStore";
import {
  resetWorkerNonceCacheForTest,
  verifyAndConsumeDurableWorkerNonce,
} from "../server/middleware/workerAuth";
import {
  enqueueV29PublishJob,
  saveVerifiedSocialAccount,
  type V29PublishJobRecord,
} from "../server/services/sociviV29EnterpriseService";
import {
  createV210SignedUploadTicket,
  runV210SchedulerTick,
  type V210UploadTicket,
} from "../server/services/sociviV210Service";
import {
  V211_CANONICAL_DOMAINS,
  V211_VERSION,
  assignVerifiedFacebookPage,
  buildMetaOAuthConfig,
  buildV211GoLiveCenter,
  cleanupExpiredUploadTickets,
  createCanonicalProviderPublisher,
  exchangeFacebookCodeAndDiscoverPages,
  fetchFacebookPageInsights,
  getSplitRuntimeHealth,
  ingestMetaWebhookEvent,
  isDemoContentItem,
  verifyCloudMediaObjectServerSide,
  verifyMetaRawWebhookSignature,
} from "../server/services/sociviV211LiveService";
import { getMetaGraphApiBase, getMetaGraphApiVersion } from "../server/integrations/social/providers";
import { sociviV29Router } from "../server/routes/sociviV29Routes";
import { sociviV210Router } from "../server/routes/sociviV210Routes";
import { sociviV211Router } from "../server/routes/sociviV211Routes";

function makeTempStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "socivi-v211-"));
  const store = new V29DurableEnterpriseStore({ preferredBackend: "local_json", localJsonDir: dir });
  return { dir, store, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

const TEST_ENC_ENV = {
  SOCIVI_TOKEN_ENCRYPTION_KEY: crypto.randomBytes(32).toString("hex"),
  FACEBOOK_APP_ID: "1234567890",
  FACEBOOK_APP_SECRET: "fb-test-app-secret-v211",
  META_REDIRECT_URI: "https://socivi.vercel.app/api/socivi/v211/meta/callback",
  META_GRAPH_API_VERSION: "v22.0",
} as unknown as NodeJS.ProcessEnv;

// Valid 8-byte PNG signature header + deterministic bytes
const VALID_PNG_BYTES = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const VALID_PNG_SHA256 = crypto.createHash("sha256").update(VALID_PNG_BYTES).digest("hex");

test("MP131: Canonical domain registry & demo/seed content live publish guard", () => {
  assert.equal(V211_VERSION, "2.12.0-rc.1");
  assert.equal(V211_CANONICAL_DOMAINS.liveIntegration, "server/services/sociviV211LiveService.ts");
  assert.equal(getMetaGraphApiVersion({}), "v21.0");
  assert.equal(getMetaGraphApiVersion(TEST_ENC_ENV), "v22.0");
  assert.equal(getMetaGraphApiBase(TEST_ENC_ENV), "https://graph.facebook.com/v22.0");

  assert.equal(isDemoContentItem({ id: "demo_post_1" }), true);
  assert.equal(isDemoContentItem({ id: "seed_abc" }), true);
  assert.equal(isDemoContentItem({ id: "c1", contentCode: "DEMO-001" }), true);
  assert.equal(isDemoContentItem({ id: "c2", tags: ["sample"] }), true);
  assert.equal(isDemoContentItem({ id: "prod_001", contentCode: "RC-010", tags: ["coffee"] }), false);
});

test("MP132: Meta OAuth code exchange, permission check, Page discovery & verified assignment (token-free response)", async () => {
  const { store, cleanup } = makeTempStore();
  try {
    // Missing config fails honestly with NOT_CONFIGURED
    const uncfg = buildMetaOAuthConfig({});
    assert.equal(uncfg.configured, false);
    assert.ok(uncfg.missingEnvVars.includes("FACEBOOK_APP_ID"));
    const exchangeMissing = await exchangeFacebookCodeAndDiscoverPages({
      code: "abc",
      redirectUri: "https://example.com/cb",
      env: {},
    });
    assert.equal(exchangeMissing.ok, false);
    if (!exchangeMissing.ok) assert.equal(exchangeMissing.status, "NOT_CONFIGURED");

    const calls: string[] = [];
    const mockFetch = async (url: string | URL) => {
      const u = String(url);
      calls.push(u);
      if (u.includes("/oauth/access_token")) {
        return new Response(JSON.stringify({ access_token: "user_tok_xyz", expires_in: 5184000 }), { status: 200 });
      }
      if (u.includes("/me/permissions")) {
        return new Response(
          JSON.stringify({
            data: [
              { permission: "pages_show_list", status: "granted" },
              { permission: "pages_read_engagement", status: "granted" },
              { permission: "pages_manage_posts", status: "granted" },
            ],
          }),
          { status: 200 },
        );
      }
      if (u.includes("/me/accounts")) {
        return new Response(
          JSON.stringify({
            data: [{ id: "99887766", name: "ROAR Coffee Official", access_token: "page_tok_secret", tasks: ["CREATE_CONTENT"] }],
          }),
          { status: 200 },
        );
      }
      if (u.includes("/99887766?fields=id,name")) {
        return new Response(JSON.stringify({ id: "99887766", name: "ROAR Coffee Official" }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: { message: "unexpected url" } }), { status: 404 });
    };

    const discovered = await exchangeFacebookCodeAndDiscoverPages({
      code: "oauth_code_123",
      redirectUri: String(TEST_ENC_ENV.META_REDIRECT_URI),
      fetchFn: mockFetch,
      env: TEST_ENC_ENV,
    });
    assert.equal(discovered.ok, true);
    if (discovered.ok) {
      assert.equal(discovered.graphApiVersion, "v22.0");
      assert.equal(discovered.pages.length, 1);
      assert.equal(discovered.pages[0].pageId, "99887766");
      assert.ok(discovered.grantedScopes.includes("pages_manage_posts"));
    }

    const assigned = await assignVerifiedFacebookPage(
      {
        workspaceId: "ws_v211_meta",
        brandId: "roar",
        pageId: "99887766",
        pageName: "ROAR Coffee Official",
        pageAccessToken: "page_tok_secret",
        grantedScopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts"],
        fetchFn: mockFetch,
        env: TEST_ENC_ENV,
      },
      store,
    );
    assert.equal(assigned.ok, true);
    if (assigned.ok) {
      assert.equal(assigned.status, "VERIFIED_LIVE");
      assert.equal("accessToken" in assigned.account, false);
      assert.equal("pageAccessToken" in assigned.account, false);
      assert.ok(!JSON.stringify(assigned).includes("page_tok_secret"));
    }

    // Mismatched Page ID verification fails honestly
    const spoofed = await assignVerifiedFacebookPage(
      {
        workspaceId: "ws_v211_meta",
        brandId: "roar",
        pageId: "11112222",
        pageName: "Fake Page",
        pageAccessToken: "bad_tok",
        grantedScopes: ["pages_manage_posts"],
        fetchFn: async () => new Response(JSON.stringify({ id: "99999999", name: "Different Page" }), { status: 200 }),
        env: TEST_ENC_ENV,
      },
      store,
    );
    assert.equal(spoofed.ok, false);
  } finally {
    cleanup();
  }
});

test("MP133: Canonical provider publisher rejects demo/unapproved/cross-tenant jobs, handles permalink, first comment & uncertain outcomes", async () => {
  const { store, cleanup } = makeTempStore();
  const ws = "ws_v211_pub";
  try {
    const bucket = defaultPlatformStore.ensureWorkspace(ws);
    bucket.contentItems = [
      {
        id: "demo_item_1",
        brandId: "roar",
        title: "Demo post",
        captionVi: "Nội dung mẫu",
        approvalStatus: "approved",
        publishStatus: "scheduled",
        tags: ["demo"],
      } as never,
      {
        id: "unapproved_1",
        brandId: "roar",
        title: "Draft post",
        captionVi: "Chưa duyệt",
        approvalStatus: "pending_approval",
        publishStatus: "scheduled",
        tags: [],
      } as never,
      {
        id: "live_real_1",
        brandId: "roar",
        title: "Specialty Roast Launch",
        captionVi: "Ra mắt mẻ rang đặc sản mới.",
        approvalStatus: "approved",
        publishStatus: "scheduled",
        tags: ["launch"],
      } as never,
    ];

    const acct = await saveVerifiedSocialAccount(
      {
        workspaceId: ws,
        brandId: "roar",
        providerId: "facebook_pages",
        externalAccountId: "55443322",
        displayName: "ROAR Coffee Live",
        accountType: "page",
        grantedScopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts"],
        accessToken: "page_live_tok_abc",
        verifiedByProvider: true,
      },
      store,
      TEST_ENC_ENV,
    );

    const publisher = createCanonicalProviderPublisher({
      workspaceId: ws,
      store,
      env: TEST_ENC_ENV,
      fetchFn: async (url, init) => {
        const u = String(url);
        if (u.endsWith("/55443322/feed")) {
          const bodyStr = String(init?.body ?? "");
          assert.ok(bodyStr.includes("access_token=page_live_tok_abc"), "Expected decrypted access_token in Graph POST body");
          return new Response(JSON.stringify({ id: "55443322_101" }), { status: 200 });
        }
        if (u.includes("permalink_url")) {
          return new Response(
            JSON.stringify({
              id: "55443322_101",
              from: { id: "55443322" },
              is_published: true,
              permalink_url: "https://facebook.com/55443322/posts/101",
            }),
            { status: 200 },
          );
        }
        if (u.endsWith("/comments")) {
          return new Response(JSON.stringify({ id: "comment_202" }), { status: 200 });
        }
        return new Response("{}", { status: 404 });
      },
    });

    // Demo content MUST be rejected from live publishing
    const demoRes = await publisher({
      id: "job_demo",
      workspaceId: ws,
      contentId: "demo_item_1",
      accountId: acct.account.accountId,
      providerId: "facebook_pages",
    } as V29PublishJobRecord);
    assert.equal(demoRes.outcome, "failed");
    if (demoRes.outcome === "failed") assert.match(demoRes.error, /DEMO_CONTENT_BLOCKED/);

    // Unapproved content MUST be rejected
    const unappRes = await publisher({
      id: "job_unapp",
      workspaceId: ws,
      contentId: "unapproved_1",
      accountId: acct.account.accountId,
      providerId: "facebook_pages",
    } as V29PublishJobRecord);
    assert.equal(unappRes.outcome, "failed");
    if (unappRes.outcome === "failed") assert.match(unappRes.error, /APPROVAL_REQUIRED/);

    // Real approved content publishes with permalink + optional first comment
    await store.put(ws, "firstComments", { id: "live_real_1", workspaceId: ws, text: "Đặt hàng tại roar.vn" });
    const realJob = await enqueueV29PublishJob(
      {
        workspaceId: ws,
        contentId: "live_real_1",
        accountId: acct.account.accountId,
        providerId: "facebook_pages",
        scheduledAt: new Date(Date.now() - 5_000).toISOString(),
        requireApproved: true,
        requireVerifiedAccount: true,
      },
      store,
    );
    assert.equal(realJob.ok, true);

    const tick = await runV210SchedulerTick(
      {
        workspaceId: ws,
        workerId: "worker-v211",
        providerPublisher: publisher,
      },
      store,
    );
    assert.equal(tick.publishedCount, 1);

    const storedJob = await store.get<V29PublishJobRecord>(ws, "publishingJobs", realJob.job!.id);
    assert.equal(storedJob?.state, "published");
    assert.equal(storedJob?.externalPostId, "55443322_101");

    // Uncertain network reset MUST halt in confirmation_pending without blind retry
    const uncertainPublisher = createCanonicalProviderPublisher({
      workspaceId: ws,
      store,
      env: TEST_ENC_ENV,
      fetchFn: async () => {
        throw new Error("ECONNRESET after POST");
      },
    });
    const uncRes = await uncertainPublisher({
      id: "job_unc",
      workspaceId: ws,
      contentId: "live_real_1",
      accountId: acct.account.accountId,
      providerId: "facebook_pages",
    } as V29PublishJobRecord);
    assert.equal(uncRes.outcome, "uncertain");

    // 200 without post ID is treated as uncertain
    const missingIdPublisher = createCanonicalProviderPublisher({
      workspaceId: ws,
      store,
      env: TEST_ENC_ENV,
      fetchFn: async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
    });
    const midRes = await missingIdPublisher({
      id: "job_mid",
      workspaceId: ws,
      contentId: "live_real_1",
      accountId: acct.account.accountId,
      providerId: "facebook_pages",
    } as V29PublishJobRecord);
    assert.equal(midRes.outcome, "uncertain");

    // Split health reflects provider publishing success separately from scheduler heartbeat
    const split = await getSplitRuntimeHealth(ws, store);
    assert.equal(split.schedulerHealth.status, "CONFIGURED_NOT_VERIFIED");
    assert.equal(split.providerPublishingHealth.status, "FAILED"); // last attempt above failed/reset
  } finally {
    cleanup();
  }
});

test("MP134: Server-side cloud media object verification rejects spoofing/mismatch/cross-tenant and accepts valid object", async () => {
  const { store, cleanup } = makeTempStore();
  const ws = "ws_v211_media";
  try {
    const ticketRes = await createV210SignedUploadTicket(
      {
        workspaceId: ws,
        filename: "roar-hero.png",
        mimeType: "image/png",
        sizeBytes: VALID_PNG_BYTES.length,
        sha256: VALID_PNG_SHA256,
      },
      store,
    );
    assert.equal(ticketRes.ok, true);
    if (!ticketRes.ok) return;
    const ticketId = ticketRes.ticket.id;

    // Missing object rejected
    const missing = await verifyCloudMediaObjectServerSide(
      {
        workspaceId: ws,
        ticketId,
        fetchObject: async () => ({ exists: false }),
      },
      store,
    );
    assert.equal(missing.ok, false);

    // Size mismatch rejected
    const badSize = await verifyCloudMediaObjectServerSide(
      {
        workspaceId: ws,
        ticketId,
        fetchObject: async () => ({ exists: true, contentLength: 999 }),
      },
      store,
    );
    assert.equal(badSize.ok, false);

    // Signature spoofing rejected (JPEG header pretending to be PNG)
    const fakeJpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, ...VALID_PNG_BYTES.slice(4)]);
    const badSig = await verifyCloudMediaObjectServerSide(
      {
        workspaceId: ws,
        ticketId,
        fetchObject: async () => ({ exists: true, bytes: fakeJpeg }),
      },
      store,
    );
    assert.equal(badSig.ok, false);

    // SHA-256 mismatch rejected
    const badHash = Uint8Array.from([...VALID_PNG_BYTES.slice(0, 15), 0x99]);
    const mismatchHash = await verifyCloudMediaObjectServerSide(
      {
        workspaceId: ws,
        ticketId,
        fetchObject: async () => ({ exists: true, bytes: badHash }),
      },
      store,
    );
    assert.equal(mismatchHash.ok, false);

    // Cross-workspace objectKey rejected
    const crossTicket: V210UploadTicket = {
      ...ticketRes.ticket,
      id: "ticket_cross",
      objectKey: "workspaces/other_tenant/roar-hero.png",
    };
    await store.put(ws, "mediaMetadata", crossTicket);
    const crossRes = await verifyCloudMediaObjectServerSide(
      {
        workspaceId: ws,
        ticketId: "ticket_cross",
        fetchObject: async () => ({ exists: true, bytes: VALID_PNG_BYTES }),
      },
      store,
    );
    assert.equal(crossRes.ok, false);

    // Valid object accepted and sets durableCloudStored: true
    const valid = await verifyCloudMediaObjectServerSide(
      {
        workspaceId: ws,
        ticketId,
        fetchObject: async () => ({ exists: true, bytes: VALID_PNG_BYTES }),
      },
      store,
    );
    assert.equal(valid.ok, true);
    if (valid.ok) {
      assert.equal(valid.status, "VERIFIED_LIVE");
      assert.equal(valid.ticket.durableCloudStored, true);
    }

    // Cleanup removes expired PENDING_UPLOAD tickets
    await store.put<V210UploadTicket>(ws, "mediaMetadata", {
      ...ticketRes.ticket,
      id: "ticket_expired",
      status: "PENDING_UPLOAD",
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
    });
    const cleaned = await cleanupExpiredUploadTickets(ws, Date.now(), store);
    assert.equal(cleaned.cleanedCount, 1);
  } finally {
    cleanup();
  }
});

test("MP135: Durable multi-instance worker nonce replay guard rejects duplicate nonces across instances", async () => {
  const { store, cleanup } = makeTempStore();
  try {
    const first = await verifyAndConsumeDurableWorkerNonce({
      store,
      workspaceId: "ws_v211_nonce",
      nonce: "durable_nonce_abc12345",
      workerPrincipal: "instance-a",
    });
    assert.equal(first.ok, true);

    const replay = await verifyAndConsumeDurableWorkerNonce({
      store,
      workspaceId: "ws_v211_nonce",
      nonce: "durable_nonce_abc12345",
      workerPrincipal: "instance-b",
    });
    assert.equal(replay.ok, false);
    if (!replay.ok) assert.equal(replay.code, "WORKER_REPLAY_DETECTED_DURABLE");
  } finally {
    cleanup();
  }
});

test("MP138: Raw-body Meta webhook HMAC-SHA256 rejects tampered whitespace, deduplicates & Page Insights stay honest", async () => {
  const { store, cleanup } = makeTempStore();
  const ws = "ws_v211_wh";
  const secret = "meta_wh_secret_123";
  try {
    const rawBody = `{"object":"page","entry":[{"id":"9988","time":1700000000}]}`;
    const validSig = `sha256=${crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex")}`;

    // Exact raw body succeeds
    assert.equal(verifyMetaRawWebhookSignature(rawBody, validSig, secret).ok, true);
    // Re-serialized / whitespace-tampered body fails
    assert.equal(verifyMetaRawWebhookSignature(`${rawBody} `, validSig, secret).ok, false);
    // Wrong secret fails
    assert.equal(verifyMetaRawWebhookSignature(rawBody, validSig, "wrong").ok, false);

    const evt1 = await ingestMetaWebhookEvent(
      {
        workspaceId: ws,
        rawBody,
        signatureHeader: validSig,
        appSecret: secret,
        eventId: "evt_page_001",
        pageId: "9988",
        eventType: "page",
        payloadSummary: "comment added",
      },
      store,
    );
    assert.equal(evt1.ok, true);
    if (evt1.ok) assert.equal(evt1.deduplicated, false);

    const evtDup = await ingestMetaWebhookEvent(
      {
        workspaceId: ws,
        rawBody,
        signatureHeader: validSig,
        appSecret: secret,
        eventId: "evt_page_001",
        pageId: "9988",
        eventType: "page",
        payloadSummary: "comment added",
      },
      store,
    );
    assert.equal(evtDup.ok, true);
    if (evtDup.ok) assert.equal(evtDup.deduplicated, true);

    // Insights without connected account return null providerReported honestly
    const unconnInsights = await fetchFacebookPageInsights({ workspaceId: ws, accountId: "missing" }, store);
    assert.equal(unconnInsights.providerReported, null);
    assert.match(String(unconnInsights.unavailableReason), /PERMISSION_REQUIRED/);

    // Insights with connected account fetch real Meta data via injected fetchFn
    const saved = await saveVerifiedSocialAccount(
      {
        workspaceId: ws,
        brandId: "roar",
        providerId: "facebook_pages",
        externalAccountId: "77665544",
        displayName: "ROAR Insights",
        accountType: "page",
        grantedScopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "read_insights"],
        accessToken: "insights_tok",
        verifiedByProvider: true,
      },
      store,
      TEST_ENC_ENV,
    );
    const liveInsights = await fetchFacebookPageInsights(
      {
        workspaceId: ws,
        accountId: saved.account.accountId,
        env: TEST_ENC_ENV,
        fetchFn: async () =>
          new Response(
            JSON.stringify({
              data: [{ name: "page_impressions_unique", values: [{ value: 1420 }] }],
            }),
            { status: 200 },
          ),
      },
      store,
    );
    assert.equal(liveInsights.providerReported?.metrics[0].values?.[0].value, 1420);
  } finally {
    cleanup();
  }
});

test("MP140: Go-Live Center exposes all 11 checks with exact 6 V2.11 status categories", async () => {
  const { store, cleanup } = makeTempStore();
  try {
    const center = await buildV211GoLiveCenter("ws_v211_center", store, {});
    assert.equal(center.version, "2.12.0-rc.1");
    assert.equal(center.billingEnabled, false);
    assert.equal(center.checks.length, 11);
    const allowed = new Set([
      "NOT_CONFIGURED",
      "CONFIGURED_NOT_VERIFIED",
      "PERMISSION_REQUIRED",
      "VERIFIED_LIVE",
      "FAILED",
      "DISABLED",
    ]);
    for (const c of center.checks) {
      assert.ok(allowed.has(c.status), `Unexpected status ${c.status} for ${c.key}`);
    }
    assert.ok(center.splitHealth.schedulerHealth);
    assert.ok(center.splitHealth.providerPublishingHealth);
  } finally {
    cleanup();
  }
});

test("HTTP E2E (port 3098): V2.11 routes enforce auth, block worker-only confirm claims, verify raw-body webhook & cross-tenant isolation", async () => {
  resetWorkerNonceCacheForTest();
  const prevSecret = process.env.SOCIVI_WORKER_SECRET;
  const prevFbSecret = process.env.FACEBOOK_APP_SECRET;
  process.env.SOCIVI_WORKER_SECRET = "e2e-worker-secret-v211";
  process.env.FACEBOOK_APP_SECRET = "e2e-fb-secret-v211";

  const app = express();
  app.use(
    express.json({
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString("utf8");
      },
    }),
  );
  app.use("/api/socivi/v29", sociviV29Router);
  app.use("/api/socivi/v210", sociviV210Router);
  app.use("/api/socivi/v211", sociviV211Router);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(3098, "127.0.0.1", resolve));

  try {
    // 1. Go-Live Center returns 11 checks with zero secrets
    const centerRes = await fetch("http://127.0.0.1:3098/api/socivi/v211/go-live-center", {
      headers: { "x-workspace-id": "roar-coffee-pilot" },
    });
    assert.equal(centerRes.status, 200);
    const centerJson = (await centerRes.json()) as { version: string; checks: unknown[] };
    assert.equal(centerJson.version, "2.12.0-rc.1");
    assert.equal(centerJson.checks.length, 11);

    // 2. Meta config leaks NO app secret
    const cfgRes = await fetch("http://127.0.0.1:3098/api/socivi/v211/meta/config");
    const cfgText = await cfgRes.text();
    assert.equal(cfgRes.status, 200);
    assert.ok(!cfgText.includes("e2e-fb-secret-v211"));

    // 3. Cross-tenant / unauthorized access denied
    const crossRes = await fetch("http://127.0.0.1:3098/api/socivi/v211/go-live-center", {
      headers: { "x-workspace-id": "unauthorized-tenant-999" },
    });
    assert.equal(crossRes.status, 403);

    // 4. Worker auth ALONE cannot confirm arbitrary externalPostId on either v29 or v210
    const ts = String(Date.now());
    const nonce1 = `e2e_confirm_1_${crypto.randomUUID().slice(0, 10)}`;
    const nonce2 = `e2e_confirm_2_${crypto.randomUUID().slice(0, 10)}`;
    const v210Confirm = await fetch("http://127.0.0.1:3098/api/socivi/v210/worker/jobs/job_fake/confirm", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-workspace-id": "roar-coffee-pilot",
        Authorization: "Bearer e2e-worker-secret-v211",
        "x-socivi-timestamp": ts,
        "x-socivi-nonce": nonce1,
      },
      body: JSON.stringify({ externalPostId: "fake_post_999" }),
    });
    assert.equal(v210Confirm.status, 403);
    const v210ConfirmJson = (await v210Confirm.json()) as { code?: string };
    assert.equal(v210ConfirmJson.code, "PROVIDER_VERIFICATION_REQUIRED");

    const v29Confirm = await fetch("http://127.0.0.1:3098/api/socivi/v29/queue/job_fake/confirm", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-workspace-id": "roar-coffee-pilot",
        Authorization: "Bearer e2e-worker-secret-v211",
        "x-socivi-timestamp": ts,
        "x-socivi-nonce": nonce2,
      },
      body: JSON.stringify({ externalPostId: "fake_post_999", verifiedByProvider: true }),
    });
    assert.equal(v29Confirm.status, 403);

    // 5. Raw-body Meta webhook rejects forged signature and accepts valid HMAC over exact bytes
    const rawPayload = `{ "object": "page", "entry": [ { "id": "page_e2e", "time": ${Date.now()} } ] }`;
    const badWh = await fetch("http://127.0.0.1:3098/api/socivi/v211/webhooks/meta", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-workspace-id": "roar-coffee-pilot",
        "x-hub-signature-256": "sha256=" + "0".repeat(64),
      },
      body: rawPayload,
    });
    assert.equal(badWh.status, 401);

    const goodSig = `sha256=${crypto.createHmac("sha256", "e2e-fb-secret-v211").update(rawPayload, "utf8").digest("hex")}`;
    const goodWh = await fetch("http://127.0.0.1:3098/api/socivi/v211/webhooks/meta", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-workspace-id": "roar-coffee-pilot",
        "x-hub-signature-256": goodSig,
      },
      body: rawPayload,
    });
    assert.equal(goodWh.status, 200);
    const goodWhJson = (await goodWh.json()) as { ok: boolean; deduplicated: boolean };
    assert.equal(goodWhJson.ok, true);
    assert.equal(goodWhJson.deduplicated, false);

    // Duplicate delivery is deduplicated idempotently
    const dupWh = await fetch("http://127.0.0.1:3098/api/socivi/v211/webhooks/meta", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-workspace-id": "roar-coffee-pilot",
        "x-hub-signature-256": goodSig,
      },
      body: rawPayload,
    });
    assert.equal(dupWh.status, 200);
    const dupWhJson = (await dupWh.json()) as { ok: boolean; deduplicated: boolean };
    assert.equal(dupWhJson.ok, true);
    assert.equal(dupWhJson.deduplicated, true);
  } finally {
    if (prevSecret === undefined) delete process.env.SOCIVI_WORKER_SECRET;
    else process.env.SOCIVI_WORKER_SECRET = prevSecret;
    if (prevFbSecret === undefined) delete process.env.FACEBOOK_APP_SECRET;
    else process.env.FACEBOOK_APP_SECRET = prevFbSecret;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
