import test from "node:test";
import assert from "node:assert/strict";
import type { IncomingMessage, ServerResponse } from "node:http";
import { createApiHandler } from "../api/index";

function fakeResponse() {
  const headers: Record<string, unknown> = {};
  let body = "";
  const raw = {
    statusCode: 200,
    setHeader(name: string, value: unknown) { headers[name] = value; },
    end(chunk: string) { body = chunk; },
  };
  return { raw, headers, response: raw as unknown as ServerResponse, body: () => body };
}

const req = {} as IncomingMessage;

test("production startup persistence error returns explicit 503 without leaking secrets", async () => {
  const handler = createApiHandler(async () => {
    throw new Error("DURABLE_PERSISTENCE_REQUIRED: private-key-for-test");
  });
  const res = fakeResponse();
  await handler(req, res.response);
  assert.equal(res.raw.statusCode, 503);
  assert.equal(res.headers["Cache-Control"], "no-store");
  assert.equal(JSON.parse(res.body()).status, "CONFIGURATION_REQUIRED");
  assert.equal(JSON.parse(res.body()).code, "DURABLE_PERSISTENCE_REQUIRED");
  assert.ok(!res.body().includes("private-key-for-test"));
});

test("unexpected startup failure returns safe 503 and subsequent successful load is cached", async () => {
  let loads = 0;
  const handler = createApiHandler(async () => {
    loads++;
    if (loads === 1) throw new Error("private-provider-detail");
    return (_req, res) => { res.end("ok"); };
  });
  const first = fakeResponse();
  await handler(req, first.response);
  assert.equal(first.raw.statusCode, 503);
  assert.equal(JSON.parse(first.body()).code, "SERVER_INITIALIZATION_FAILED");
  assert.ok(!first.body().includes("private-provider-detail"));
  for (let i = 0; i < 2; i++) {
    const res = fakeResponse();
    await handler(req, res.response);
    assert.equal(res.body(), "ok");
  }
  assert.equal(loads, 2);
});
