import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

test("SMOKE: tsx server.ts starts cleanly, serves HTTP 200 on /api/health & /api/system/health, and exits 0 on SIGTERM", async () => {
  const port = "3097";
  const child = spawn("./node_modules/.bin/tsx", ["server.ts"], {
    env: { ...process.env, PORT: port, NODE_ENV: "production" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (d) => {
    stdout += d.toString();
  });
  child.stderr.on("data", (d) => {
    stderr += d.toString();
  });

  try {
    let healthy = false;
    const deadline = Date.now() + 15_000;
    while (Date.now() < deadline) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/health`);
        if (res.status === 200) {
          const body = (await res.json()) as Record<string, unknown>;
          assert.equal(body.version, "2.12.0-rc.1");
          assert.ok(typeof body.firestoreStatus === "string");
          assert.ok(typeof body.ready24x7 === "boolean");

          const sysRes = await fetch(`http://127.0.0.1:${port}/api/system/health`);
          assert.equal(sysRes.status, 200);
          const sysBody = (await sysRes.json()) as { version?: string; scheduler?: Record<string, unknown> };
          assert.equal(sysBody.version, "2.12.0-rc.1");
          assert.ok(sysBody.scheduler && "backlogRemaining" in sysBody.scheduler);
          healthy = true;
          break;
        }
      } catch {
        // retry until ready
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    assert.equal(healthy, true, `Server failed to respond 200. stdout=${stdout} stderr=${stderr}`);

    const exitResult = await new Promise<{ code: number | null; signal: string | null }>((resolve) => {
      const killTimer = setTimeout(() => child.kill("SIGKILL"), 6_000);
      child.once("exit", (code, signal) => {
        clearTimeout(killTimer);
        resolve({ code, signal });
      });
      child.kill("SIGTERM");
    });

    assert.equal(exitResult.code, 0, `Expected graceful exit 0, got ${JSON.stringify(exitResult)}`);
    assert.ok(stdout.includes("SocialFlow shutting down gracefully"), `Missing shutdown log. stdout=${stdout}`);
  } finally {
    if (child.exitCode === null) {
      child.kill("SIGKILL");
    }
  }
});
