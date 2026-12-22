/**
 * SocialFlow SF-MP02 — Durable Short-Batch Workflow Engine (Vercel Serverless Safe).
 * - Zero setInterval / long-running background loops.
 * - Persistent checkpoints in WorkspacePlatformStore.
 * - Idempotency keys, execution leases, bounded exponential retries, Dead-Letter Queue (DLQ),
 *   human approval pause/resume, cancellation, and HMAC-SHA256 webhook verification.
 */
import crypto from "crypto";
import {
  defaultPlatformStore,
  type PlatformExecutionMode,
  type WorkflowDefinitionRecord,
  type WorkflowRunRecord,
  WorkspacePlatformStore,
} from "../persistence/workspacePlatformStore";
import { executeWorkflowNode, validateNodeConfig } from "./nodeRegistry";

export function verifyHmacWebhookSignature(
  rawBody: string,
  secret: string,
  providedHex: string,
): boolean {
  if (!secret || !providedHex) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(providedHex.replace(/^sha256=/i, ""), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function validateWorkflowDefinition(def: WorkflowDefinitionRecord): string[] {
  const errors: string[] = [];
  if (!def.nodes || def.nodes.length === 0) {
    errors.push("Workflow must contain at least one node.");
    return errors;
  }
  const nodeIds = new Set(def.nodes.map((n) => n.id));
  for (const node of def.nodes) {
    errors.push(...validateNodeConfig(node.type, node.config ?? {}).map((e) => `[${node.label}] ${e}`));
  }
  for (const edge of def.edges ?? []) {
    if (!nodeIds.has(edge.source)) errors.push(`Edge references missing source node: ${edge.source}`);
    if (!nodeIds.has(edge.target)) errors.push(`Edge references missing target node: ${edge.target}`);
  }
  const hasTrigger = def.nodes.some((n) => n.type.endsWith("_trigger"));
  if (!hasTrigger) errors.push("Workflow must include at least one trigger node.");
  return errors;
}

function getOrderedExecutionPlan(def: WorkflowDefinitionRecord, startNodeId?: string): string[] {
  const adj = new Map<string, string[]>();
  for (const edge of def.edges) {
    const list = adj.get(edge.source) ?? [];
    list.push(edge.target);
    adj.set(edge.source, list);
  }
  const incomingCount = new Map<string, number>();
  for (const n of def.nodes) incomingCount.set(n.id, 0);
  for (const e of def.edges) incomingCount.set(e.target, (incomingCount.get(e.target) ?? 0) + 1);

  const root =
    startNodeId ||
    def.nodes.find((n) => n.type.endsWith("_trigger"))?.id ||
    def.nodes.find((n) => (incomingCount.get(n.id) ?? 0) === 0)?.id ||
    def.nodes[0]?.id;

  const order: string[] = [];
  const visited = new Set<string>();
  const queue: string[] = root ? [root] : [];
  while (queue.length > 0 && order.length < 40) {
    const curr = queue.shift()!;
    if (visited.has(curr)) continue;
    visited.add(curr);
    order.push(curr);
    for (const next of adj.get(curr) ?? []) {
      if (!visited.has(next)) queue.push(next);
    }
  }
  return order;
}

export class DurableWorkflowEngine {
  private readonly store: WorkspacePlatformStore;

  constructor(store: WorkspacePlatformStore = defaultPlatformStore) {
    this.store = store;
  }

  async executeWorkflow(input: {
    workspaceId: string;
    workflowId: string;
    executionMode?: PlatformExecutionMode;
    idempotencyKey?: string;
    triggerPayload?: Record<string, unknown>;
    workerId?: string;
    maxAttempts?: number;
    resumeRunId?: string;
    approvalDecision?: { approved: boolean; approvedBy: string };
  }): Promise<{ run: WorkflowRunRecord; duplicate: boolean }> {
    const bucket = this.store.ensureWorkspace(input.workspaceId);
    const def = bucket.workflows.find((w) => w.workflowId === input.workflowId);
    if (!def) {
      throw new Error(`Workflow ${input.workflowId} not found in workspace ${input.workspaceId}.`);
    }

    const mode = input.executionMode ?? bucket.settings.executionMode;
    const idemKey = input.idempotencyKey || `${input.workspaceId}:${input.workflowId}:v${def.version}:${Date.now()}`;

    let run: WorkflowRunRecord | undefined;
    if (input.resumeRunId) {
      run = bucket.workflowRuns.find((r) => r.runId === input.resumeRunId);
      if (!run) throw new Error(`Run ${input.resumeRunId} not found.`);
      if (run.status === "cancelled") return { run, duplicate: false };
    } else if (input.idempotencyKey) {
      const existing = bucket.workflowRuns.find((r) => r.idempotencyKey === idemKey);
      if (existing) return { run: existing, duplicate: true };
    }

    const nowMs = Date.now();
    const workerId = input.workerId || `worker_${crypto.randomBytes(3).toString("hex")}`;

    if (!run) {
      run = {
        runId: `run_${nowMs}_${crypto.randomBytes(3).toString("hex")}`,
        workspaceId: input.workspaceId,
        workflowId: def.workflowId,
        workflowVersion: def.version,
        idempotencyKey: idemKey,
        executionMode: mode,
        status: "running",
        workerId,
        leaseExpiresAtMs: nowMs + 60_000,
        attempts: 1,
        maxAttempts: input.maxAttempts ?? 3,
        stepLogs: [],
        triggerPayload: input.triggerPayload ?? {},
        createdAt: new Date(nowMs).toISOString(),
        updatedAt: new Date(nowMs).toISOString(),
      };
      bucket.workflowRuns.unshift(run);
      if (bucket.workflowRuns.length > 200) bucket.workflowRuns.length = 200;
    } else {
      run.status = "running";
      run.workerId = workerId;
      run.leaseExpiresAtMs = nowMs + 60_000;
      run.attempts += 1;
      run.updatedAt = new Date(nowMs).toISOString();
    }

    let currentData: Record<string, unknown> = {
      ...run.triggerPayload,
      ...(run.resumeData ?? {}),
    };
    if (input.approvalDecision) {
      currentData.approved = input.approvalDecision.approved;
      currentData.approvedBy = input.approvalDecision.approvedBy;
      if (!input.approvalDecision.approved) {
        run.status = "cancelled";
        run.errorMessage = "Rejected at manual approval step.";
        run.updatedAt = new Date().toISOString();
        this.store.persist();
        return { run, duplicate: false };
      }
    }

    const plan = getOrderedExecutionPlan(def, run.checkpointNodeId);
    const nodeMap = new Map(def.nodes.map((n) => [n.id, n]));
    const branchEdges = new Map<string, Map<string, string>>();
    for (const e of def.edges) {
      const m = branchEdges.get(e.source) ?? new Map<string, string>();
      if (e.sourceHandle) m.set(e.sourceHandle, e.target);
      if (e.label) m.set(e.label, e.target);
      branchEdges.set(e.source, m);
    }

    const skippedIds = new Set<string>();
    let stepIndex = 0;

    while (stepIndex < plan.length) {
      const nodeId = plan[stepIndex];
      stepIndex += 1;
      if (skippedIds.has(nodeId)) continue;
      const node = nodeMap.get(nodeId);
      if (!node) continue;

      const t0 = Date.now();
      const res = await executeWorkflowNode(node.type, {
        workspaceId: input.workspaceId,
        executionMode: run.executionMode,
        input: currentData,
        config: node.config ?? {},
      });
      const t1 = Date.now();

      run.stepLogs.push({
        nodeId: node.id,
        nodeType: node.type,
        label: node.label,
        status: res.status === "waiting_approval" ? "waiting_approval" : res.ok ? "success" : "error",
        startedAt: new Date(t0).toISOString(),
        finishedAt: new Date(t1).toISOString(),
        durationMs: t1 - t0,
        inputPreview: { keys: Object.keys(currentData).slice(0, 10) },
        outputPreview: res.output,
        error: res.error,
      });

      if (!res.ok) {
        if (run.attempts >= run.maxAttempts) {
          run.status = "dead_letter";
          run.errorMessage = res.error ?? "Max retry attempts exhausted -> moved to DLQ.";
        } else {
          const backoffMs = Math.min(30 * 60_000, Math.pow(2, run.attempts) * 30_000);
          run.status = "retrying";
          run.nextRetryAtMs = Date.now() + backoffMs;
          run.checkpointNodeId = node.id;
          run.resumeData = { ...currentData };
          run.errorMessage = res.error;
        }
        run.updatedAt = new Date().toISOString();
        this.store.persist();
        return { run, duplicate: false };
      }

      currentData = { ...currentData, ...res.output };

      if (res.status === "waiting_approval") {
        run.status = "waiting_approval";
        run.checkpointNodeId = node.id;
        run.resumeData = { ...currentData };
        run.updatedAt = new Date().toISOString();
        this.store.persist();
        return { run, duplicate: false };
      }

      if (res.status === "delayed") {
        run.status = "delayed";
        const delayMs = Number(res.output.resumeAfterMinutes ?? 15) * 60_000;
        run.nextRetryAtMs = Date.now() + delayMs;
        const nextEdge = def.edges.find((e) => e.source === node.id);
        run.checkpointNodeId = nextEdge?.target;
        run.resumeData = { ...currentData };
        run.updatedAt = new Date().toISOString();
        this.store.persist();
        return { run, duplicate: false };
      }

      // Handle conditional branching by skipping unmatched branch targets
      if (res.branch) {
        const handleMap = branchEdges.get(node.id);
        if (handleMap && handleMap.size > 0) {
          const matchedTarget = handleMap.get(res.branch);
          for (const [handleKey, targetId] of handleMap.entries()) {
            if (handleKey !== res.branch && targetId !== matchedTarget) {
              skippedIds.add(targetId);
            }
          }
        }
      }
    }

    run.status = "completed";
    run.checkpointNodeId = undefined;
    run.resumeData = currentData;
    run.leaseExpiresAtMs = undefined;
    run.updatedAt = new Date().toISOString();
    this.store.appendAudit(input.workspaceId, workerId, "workflow.completed", `${def.name} (${run.executionMode})`);
    this.store.persist();
    return { run, duplicate: false };
  }

  cancelRun(workspaceId: string, runId: string): WorkflowRunRecord | null {
    const bucket = this.store.ensureWorkspace(workspaceId);
    const run = bucket.workflowRuns.find((r) => r.runId === runId);
    if (!run) return null;
    run.status = "cancelled";
    run.leaseExpiresAtMs = undefined;
    run.updatedAt = new Date().toISOString();
    this.store.persist();
    return run;
  }

  /** Processes due retrying/delayed workflow runs in a short Vercel-safe batch. */
  async processDueRunsBatch(workspaceId?: string, maxBatch = 5): Promise<WorkflowRunRecord[]> {
    const nowMs = Date.now();
    const targets = workspaceId ? [workspaceId] : this.store.listWorkspaceIds();
    const processed: WorkflowRunRecord[] = [];
    for (const ws of targets) {
      const bucket = this.store.ensureWorkspace(ws);
      const due = bucket.workflowRuns.filter(
        (r) => (r.status === "retrying" || r.status === "delayed") && (!r.nextRetryAtMs || r.nextRetryAtMs <= nowMs),
      );
      for (const run of due) {
        if (processed.length >= maxBatch) return processed;
        const { run: updated } = await this.executeWorkflow({
          workspaceId: ws,
          workflowId: run.workflowId,
          resumeRunId: run.runId,
        });
        processed.push(updated);
      }
    }
    return processed;
  }
}

export const defaultDurableWorkflowEngine = new DurableWorkflowEngine();
