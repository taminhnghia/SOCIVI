// Run the actual compiled backend under native Node ESM (not tsx).
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";

process.env.VERCEL = "1";
process.env.NODE_ENV = "production";
// Isolate this smoke test from real services; no production env is changed.
process.env.FIREBASE_ADMIN_ENABLED = "false";
process.env.SOCIVI_STRICT_PROD_PERSISTENCE = "false";
process.env.SOCIVI_ALLOW_LOCAL_DEV_FALLBACK = "false";
delete process.env.FIRESTORE_EMULATOR_HOST;

const { default: app } = await import("../server-runtime.mjs");
assert.equal(typeof app, "function");

const server = createServer(app).listen(0, "127.0.0.1");
try {
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const base = "http://127.0.0.1:" + address.port;
  const health = await fetch(base + "/api/health", { signal: AbortSignal.timeout(8000) });
  assert.equal(health.status, 200);
  assert.equal((await health.json()).runtime, "vercel-serverless");
  const ready = await fetch(base + "/api/ready", { signal: AbortSignal.timeout(8000) });
  assert.equal(ready.status, 503);
  assert.equal((await ready.json()).ok, false);
  console.log("Native Node ESM serverless smoke passed");
} finally {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
