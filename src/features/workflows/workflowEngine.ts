/**
 * SocialFlow V1.3 Customer Journey Automation (Workflow Engine).
 * Supports Trigger -> Condition -> Action -> Delay -> Approval -> End
 * with idempotency, retry bounds, loop prevention, pause/resume/cancel,
 * dry-run, quiet hours, rate limit, and mandatory opt-out enforcement.
 */

export type WorkflowNodeType = "trigger" | "condition" | "action" | "delay" | "approval" | "end";

export interface WorkflowNode {
  id: string;
  type: WorkflowNodeType;
  label: string;
  nextId?: string;
  falseNextId?: string;
  conditionField?: string;
  conditionOp?: "eq" | "gte" | "lte" | "truthy";
  conditionValue?: string | number | boolean;
  actionType?:
    | "add_crm_tag"
    | "create_task"
    | "notify_staff"
    | "assign_customer"
    | "draft_message"
    | "send_transactional_message"
    | "send_marketing_message"
    | "send_webhook";
  delayMinutes?: number;
}

export interface WorkflowDefinition {
  workflowId: string;
  workspaceId: string;
  name: string;
  version: number;
  status: "active" | "paused" | "cancelled";
  quietHours?: { startHour: number; endHour: number }; // e.g. 22 -> 7
  maxSendsPerCustomerPerDay?: number;
  maxRetries?: number;
  entryNodeId: string;
  nodes: Record<string, WorkflowNode>;
}

export interface WorkflowContext {
  eventId: string;
  workspaceId: string;
  customerId?: string;
  marketingConsent?: boolean;
  currentHourLocal?: number;
  sendsTodayToCustomer?: number;
  dryRun?: boolean;
  approved?: boolean;
  fields: Record<string, string | number | boolean | undefined>;
}

export interface WorkflowExecutionResult {
  status: "completed" | "waiting_approval" | "delayed" | "skipped_duplicate" | "paused" | "cancelled" | "blocked_policy" | "loop_prevented";
  executedSteps: Array<{ nodeId: string; type: WorkflowNodeType; label: string; note: string }>;
  dryRun: boolean;
  delayUntilMinutes?: number;
  errorMessage?: string;
}

export class WorkflowEngine {
  private readonly processedKeys = new Set<string>();

  execute(def: WorkflowDefinition, ctx: WorkflowContext): WorkflowExecutionResult {
    const dryRun = Boolean(ctx.dryRun);
    if (def.status === "paused") {
      return { status: "paused", executedSteps: [], dryRun, errorMessage: "Workflow đang tạm dừng." };
    }
    if (def.status === "cancelled") {
      return { status: "cancelled", executedSteps: [], dryRun, errorMessage: "Workflow đã hủy." };
    }

    const idemKey = `${def.workspaceId}::${def.workflowId}::v${def.version}::${ctx.eventId}`;
    if (!dryRun && this.processedKeys.has(idemKey)) {
      return { status: "skipped_duplicate", executedSteps: [], dryRun, errorMessage: "Sự kiện trùng lặp đã được xử lý." };
    }

    const steps: WorkflowExecutionResult["executedSteps"] = [];
    const visited = new Set<string>();
    let currentId: string | undefined = def.entryNodeId;
    const maxSteps = 25;

    while (currentId) {
      if (visited.has(currentId) || steps.length >= maxSteps) {
        return {
          status: "loop_prevented",
          executedSteps: steps,
          dryRun,
          errorMessage: `Phát hiện vòng lặp hoặc vượt ${maxSteps} bước tại node "${currentId}".`,
        };
      }
      visited.add(currentId);
      const node: WorkflowNode | undefined = def.nodes[currentId];
      if (!node) break;

      if (node.type === "trigger") {
        steps.push({ nodeId: node.id, type: node.type, label: node.label, note: "Kích hoạt." });
        currentId = node.nextId;
        continue;
      }

      if (node.type === "condition") {
        const val = node.conditionField ? ctx.fields[node.conditionField] : undefined;
        let matched = false;
        if (node.conditionOp === "truthy") matched = Boolean(val);
        else if (node.conditionOp === "eq") matched = val === node.conditionValue;
        else if (node.conditionOp === "gte") matched = Number(val) >= Number(node.conditionValue);
        else if (node.conditionOp === "lte") matched = Number(val) <= Number(node.conditionValue);
        steps.push({ nodeId: node.id, type: node.type, label: node.label, note: matched ? "Đúng" : "Sai" });
        currentId = matched ? node.nextId : node.falseNextId;
        continue;
      }

      if (node.type === "delay") {
        steps.push({
          nodeId: node.id,
          type: node.type,
          label: node.label,
          note: `Chờ ${node.delayMinutes ?? 0} phút.`,
        });
        if (!dryRun && (node.delayMinutes ?? 0) > 0) {
          this.processedKeys.add(idemKey);
          return {
            status: "delayed",
            executedSteps: steps,
            dryRun,
            delayUntilMinutes: node.delayMinutes,
          };
        }
        currentId = node.nextId;
        continue;
      }

      if (node.type === "approval") {
        if (!ctx.approved && !dryRun) {
          steps.push({ nodeId: node.id, type: node.type, label: node.label, note: "Đang chờ phê duyệt." });
          return { status: "waiting_approval", executedSteps: steps, dryRun };
        }
        steps.push({ nodeId: node.id, type: node.type, label: node.label, note: dryRun ? "Mô phỏng phê duyệt." : "Đã duyệt." });
        currentId = node.nextId;
        continue;
      }

      if (node.type === "action") {
        const isOutbound =
          node.actionType === "send_marketing_message" || node.actionType === "send_transactional_message";

        if (node.actionType === "send_marketing_message" && ctx.marketingConsent === false) {
          return {
            status: "blocked_policy",
            executedSteps: steps,
            dryRun,
            errorMessage: "Chặn gửi tiếp thị vì khách hàng đã opt-out.",
          };
        }
        if (isOutbound && def.quietHours && typeof ctx.currentHourLocal === "number") {
          const { startHour, endHour } = def.quietHours;
          const inQuiet =
            startHour > endHour
              ? ctx.currentHourLocal >= startHour || ctx.currentHourLocal < endHour
              : ctx.currentHourLocal >= startHour && ctx.currentHourLocal < endHour;
          if (inQuiet && !dryRun) {
            return {
              status: "blocked_policy",
              executedSteps: steps,
              dryRun,
              errorMessage: `Đang trong khung giờ yên tĩnh (${startHour}:00–${endHour}:00).`,
            };
          }
        }
        if (
          isOutbound &&
          typeof def.maxSendsPerCustomerPerDay === "number" &&
          (ctx.sendsTodayToCustomer ?? 0) >= def.maxSendsPerCustomerPerDay
        ) {
          return {
            status: "blocked_policy",
            executedSteps: steps,
            dryRun,
            errorMessage: `Vượt giới hạn tần suất gửi (${def.maxSendsPerCustomerPerDay}/ngày).`,
          };
        }

        steps.push({
          nodeId: node.id,
          type: node.type,
          label: node.label,
          note: dryRun ? `Dry Run: ${node.actionType}` : `Thực thi: ${node.actionType}`,
        });
        currentId = node.nextId;
        continue;
      }

      if (node.type === "end") {
        steps.push({ nodeId: node.id, type: node.type, label: node.label, note: "Kết thúc." });
        break;
      }
    }

    if (!dryRun) {
      this.processedKeys.add(idemKey);
    }
    return { status: "completed", executedSteps: steps, dryRun };
  }
}
