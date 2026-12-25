/**
 * SOCIVI V2.10.0-rc.1 — Internal Worker Service Authentication & Replay Guard (MP116).
 *
 * Separates user-facing APIs from internal background worker / reconciler APIs.
 * Security invariants:
 * - Never trusts client-supplied `verifiedByProvider`, `authorizedReconciler`,
 *   `workerId`, `actor`, or `approver` claims from user routes.
 * - Requires timing-safe `Bearer <SOCIVI_WORKER_SECRET>` (or `CRON_SECRET` fallback
 *   when `SOCIVI_WORKER_SECRET` is unset). Fails closed when neither is configured.
 * - Enforces optional/mandatory timestamp drift window (`x-socivi-timestamp`) and
 *   nonce uniqueness (`x-socivi-nonce`) to block replay attacks.
 */
import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";

export interface WorkerAuthResult {
  ok: true;
  workerPrincipal: string;
  authSource: "worker_secret" | "cron_secret";
  nonce: string | null;
}

export interface WorkerAuthDenied {
  ok: false;
  status: 401 | 403;
  code: string;
  error: string;
}

const seenWorkerNonces = new Map<string, number>();

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Pure verification helper so tests can verify worker auth & replay logic without mocking Express.
 */
export function verifyInternalWorkerAuth(
  input: {
    authorizationHeader?: string;
    timestampHeader?: string;
    nonceHeader?: string;
    workerIdHeader?: string;
    requireReplayHeaders?: boolean;
    maxSkewMs?: number;
    nowMs?: number;
  },
  env: NodeJS.ProcessEnv = process.env,
): WorkerAuthResult | WorkerAuthDenied {
  const workerSecret = (env.SOCIVI_WORKER_SECRET || "").trim();
  const cronSecret = (env.CRON_SECRET || "").trim();
  const activeSecret = workerSecret || cronSecret;

  if (!activeSecret) {
    return {
      ok: false,
      status: 403,
      code: "WORKER_SECRET_NOT_CONFIGURED",
      error: "Internal worker authentication secret is not configured. Fail-closed.",
    };
  }

  const rawAuth = (input.authorizationHeader || "").trim();
  const match = /^Bearer\s+(.+)$/i.exec(rawAuth);
  if (!match) {
    return {
      ok: false,
      status: 401,
      code: "WORKER_AUTH_MISSING",
      error: "Missing Bearer token for internal worker endpoint.",
    };
  }

  const supplied = match[1].trim();
  let authSource: WorkerAuthResult["authSource"] | null = null;
  if (workerSecret && timingSafeEquals(supplied, workerSecret)) {
    authSource = "worker_secret";
  } else if (cronSecret && timingSafeEquals(supplied, cronSecret)) {
    authSource = "cron_secret";
  }

  if (!authSource) {
    return {
      ok: false,
      status: 401,
      code: "WORKER_AUTH_INVALID",
      error: "Invalid internal worker credential.",
    };
  }

  const nowMs = input.nowMs ?? Date.now();
  const maxSkewMs = input.maxSkewMs ?? 5 * 60_000;
  const requireReplay = input.requireReplayHeaders ?? false;

  const tsRaw = (input.timestampHeader || "").trim();
  const nonceRaw = (input.nonceHeader || "").trim();

  if (requireReplay && (!tsRaw || !nonceRaw)) {
    return {
      ok: false,
      status: 401,
      code: "WORKER_REPLAY_HEADERS_MISSING",
      error: "Internal worker request requires x-socivi-timestamp and x-socivi-nonce headers.",
    };
  }

  if (tsRaw) {
    const tsNum = Number(tsRaw);
    const tsMs = Number.isFinite(tsNum) ? (tsNum < 1e12 ? tsNum * 1000 : tsNum) : Date.parse(tsRaw);
    if (!Number.isFinite(tsMs) || Math.abs(nowMs - tsMs) > maxSkewMs) {
      return {
        ok: false,
        status: 401,
        code: "WORKER_TIMESTAMP_EXPIRED",
        error: "Internal worker timestamp is outside the allowed replay window.",
      };
    }
  }

  if (nonceRaw) {
    if (!/^[a-zA-Z0-9._:-]{8,128}$/.test(nonceRaw)) {
      return {
        ok: false,
        status: 401,
        code: "WORKER_NONCE_INVALID",
        error: "Invalid x-socivi-nonce format (8–128 alphanumeric/._:- characters required).",
      };
    }
    for (const [k, exp] of seenWorkerNonces.entries()) {
      if (nowMs > exp) seenWorkerNonces.delete(k);
    }
    if (seenWorkerNonces.has(nonceRaw)) {
      return {
        ok: false,
        status: 401,
        code: "WORKER_REPLAY_DETECTED",
        error: "Replayed internal worker nonce rejected.",
      };
    }
    seenWorkerNonces.set(nonceRaw, nowMs + maxSkewMs);
  }

  const rawWorkerId = (input.workerIdHeader || "internal-worker").trim();
  const safeWorkerId = /^[a-zA-Z0-9._:-]{1,64}$/.test(rawWorkerId) ? rawWorkerId : "internal-worker";

  return {
    ok: true,
    workerPrincipal: safeWorkerId,
    authSource,
    nonce: nonceRaw || null,
  };
}

/**
 * Express middleware gating internal worker and reconciler endpoints.
 */
export function requireInternalWorkerAuth(options: { requireReplayHeaders?: boolean } = {}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = verifyInternalWorkerAuth({
      authorizationHeader: typeof req.headers.authorization === "string" ? req.headers.authorization : undefined,
      timestampHeader: typeof req.headers["x-socivi-timestamp"] === "string" ? req.headers["x-socivi-timestamp"] : undefined,
      nonceHeader: typeof req.headers["x-socivi-nonce"] === "string" ? req.headers["x-socivi-nonce"] : undefined,
      workerIdHeader: typeof req.headers["x-socivi-worker-id"] === "string" ? req.headers["x-socivi-worker-id"] : undefined,
      requireReplayHeaders: options.requireReplayHeaders ?? true,
    });
    if (!result.ok) {
      res.status(result.status).json({
        ok: false,
        code: result.code,
        error: result.error,
      });
      return;
    }
    (req as Request & { workerAuth?: WorkerAuthResult }).workerAuth = result;
    next();
  };
}

export function resetWorkerNonceCacheForTest(): void {
  seenWorkerNonces.clear();
}

export interface DurableNonceStore {
  get(
    workspaceId: string,
    collection: "idempotencyRecords",
    id: string,
  ): Promise<Record<string, unknown> | null>;
  put(
    workspaceId: string,
    collection: "idempotencyRecords",
    record: { id: string; workspaceId: string; expiresAtMs: number; createdBy: string },
  ): Promise<unknown>;
}

/**
 * MP135: Durable replay protection across multiple serverless instances.
 * Persists consumed nonces inside workspace-scoped `idempotencyRecords`.
 */
export async function verifyAndConsumeDurableWorkerNonce(input: {
  store: DurableNonceStore;
  workspaceId: string;
  nonce: string;
  workerPrincipal: string;
  ttlMs?: number;
  nowMs?: number;
}): Promise<{ ok: true } | { ok: false; code: string; error: string }> {
  const nowMs = input.nowMs ?? Date.now();
  const ttlMs = input.ttlMs ?? 10 * 60_000;
  if (!/^[a-zA-Z0-9._:-]{8,128}$/.test(input.nonce || "")) {
    return {
      ok: false,
      code: "WORKER_NONCE_INVALID",
      error: "Invalid nonce format for durable replay guard.",
    };
  }
  const key = `wnonce_${crypto.createHash("sha256").update(input.nonce).digest("hex").slice(0, 32)}`;
  const existing = await input.store.get(input.workspaceId, "idempotencyRecords", key);
  const expiresAtMs = existing && typeof existing.expiresAtMs === "number" ? existing.expiresAtMs : 0;
  if (existing && expiresAtMs > nowMs) {
    return {
      ok: false,
      code: "WORKER_REPLAY_DETECTED_DURABLE",
      error: "Replayed internal worker nonce rejected by durable multi-instance store.",
    };
  }
  await input.store.put(input.workspaceId, "idempotencyRecords", {
    id: key,
    workspaceId: input.workspaceId,
    expiresAtMs: nowMs + ttlMs,
    createdBy: input.workerPrincipal,
  });
  return { ok: true };
}
