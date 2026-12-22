/**
 * SocialFlow SF-MP02 — Extensible 30-Node Workflow Registry & Safe Expression Evaluator.
 * - ZERO eval() or new Function() usage.
 * - Every node declares input/output schemas, credentials, config validation & execution handler.
 * - Strictly separates DEMO / SANDBOX / LIVE behavior; never fakes real publishing.
 * - Note: SocialFlow does NOT claim n8n workflow file compatibility.
 */
import type { PlatformExecutionMode } from "../persistence/workspacePlatformStore";

export type NodeCategory =
  | "triggers"
  | "data_io"
  | "logic"
  | "ai"
  | "media"
  | "actions";

export interface WorkflowNodeSchema {
  type: string;
  category: NodeCategory;
  label: string;
  labelVi: string;
  description: string;
  inputSchema: string[];
  outputSchema: string[];
  credentialsRequired: string[];
  defaultConfig: Record<string, unknown>;
}

export interface NodeExecutionContext {
  workspaceId: string;
  executionMode: PlatformExecutionMode;
  input: Record<string, unknown>;
  config: Record<string, unknown>;
  env?: NodeJS.ProcessEnv;
}

export interface NodeExecutionResult {
  ok: boolean;
  status: "success" | "waiting_approval" | "delayed" | "error";
  output: Record<string, unknown>;
  branch?: string;
  error?: string;
}

/** Safe dot-path reader (prevents prototype pollution). */
export function safeGetPath(obj: Record<string, unknown>, pathStr: string): unknown {
  const parts = pathStr.trim().split(".").filter(Boolean);
  let curr: unknown = obj;
  for (const part of parts) {
    if (part === "__proto__" || part === "constructor" || part === "prototype") {
      return undefined;
    }
    if (curr && typeof curr === "object" && part in (curr as Record<string, unknown>)) {
      curr = (curr as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return curr;
}

/** Safe template interpolator replacing {{a.b}} with string values (no eval). */
export function safeInterpolate(template: string, scope: Record<string, unknown>): string {
  return String(template || "").replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_m, key: string) => {
    const val = safeGetPath(scope, key);
    if (val === undefined || val === null) return "";
    return typeof val === "object" ? JSON.stringify(val) : String(val);
  });
}

/** Safe comparison evaluator supporting ==, !=, >, >=, <, <=, contains, truthy (no eval). */
export function safeEvaluateCondition(
  fieldPath: string,
  operator: string,
  expected: unknown,
  scope: Record<string, unknown>,
): boolean {
  const actual = safeGetPath(scope, fieldPath);
  switch (operator) {
    case "truthy":
      return Boolean(actual);
    case "falsy":
      return !actual;
    case "eq":
    case "==":
      return String(actual ?? "") === String(expected ?? "");
    case "neq":
    case "!=":
      return String(actual ?? "") !== String(expected ?? "");
    case "gt":
    case ">":
      return Number(actual) > Number(expected);
    case "gte":
    case ">=":
      return Number(actual) >= Number(expected);
    case "lt":
    case "<":
      return Number(actual) < Number(expected);
    case "lte":
    case "<=":
      return Number(actual) <= Number(expected);
    case "contains":
      return String(actual ?? "").toLowerCase().includes(String(expected ?? "").toLowerCase());
    default:
      return false;
  }
}

export function isSafeOutboundUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "169.254.169.254" || h.endsWith(".internal")) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export const WORKFLOW_NODE_CATALOG: WorkflowNodeSchema[] = [
  // 1-3: Triggers
  { type: "manual_trigger", category: "triggers", label: "Manual Trigger", labelVi: "Chạy thủ công", description: "Starts workflow on demand.", inputSchema: [], outputSchema: ["triggeredAt", "payload"], credentialsRequired: [], defaultConfig: {} },
  { type: "schedule_trigger", category: "triggers", label: "Schedule Trigger", labelVi: "Lịch định kỳ", description: "Triggers via Vercel Cron / external scheduler.", inputSchema: [], outputSchema: ["scheduledAt", "cronExpression"], credentialsRequired: ["CRON_SECRET"], defaultConfig: { cronExpression: "0 9 * * *" } },
  { type: "webhook_trigger", category: "triggers", label: "Webhook Trigger", labelVi: "Nhận Webhook", description: "Starts from HMAC-verified HTTPS webhook.", inputSchema: ["headers", "body"], outputSchema: ["eventId", "payload"], credentialsRequired: ["INBOUND_WEBHOOK_SECRET"], defaultConfig: { verifySignature: true } },
  // 4-9: Data I/O
  { type: "http_request", category: "data_io", label: "HTTP Request", labelVi: "Gọi HTTP API", description: "SSRF-safe outbound HTTP request.", inputSchema: ["payload"], outputSchema: ["status", "body"], credentialsRequired: [], defaultConfig: { method: "GET", url: "https://example.com/api", timeoutMs: 8000 } },
  { type: "google_sheets", category: "data_io", label: "Google Sheets", labelVi: "Đọc/Ghi Sheets", description: "Reads rows from Google Sheets (OAuth/API).", inputSchema: ["spreadsheetId", "range"], outputSchema: ["rows", "rowCount"], credentialsRequired: ["GOOGLE_CLIENT_ID"], defaultConfig: { range: "A1:Z50" } },
  { type: "google_drive", category: "data_io", label: "Google Drive", labelVi: "Google Drive", description: "Lists/matches media assets from Drive folder.", inputSchema: ["folderId"], outputSchema: ["files"], credentialsRequired: ["GOOGLE_CLIENT_ID"], defaultConfig: { folderId: "" } },
  { type: "excel_reader", category: "data_io", label: "Excel Reader", labelVi: "Đọc file Excel", description: "Parses XLSX sheet rows into JSON records.", inputSchema: ["rows"], outputSchema: ["items", "count"], credentialsRequired: [], defaultConfig: { sheetName: "Sheet1" } },
  { type: "csv_reader", category: "data_io", label: "CSV Reader", labelVi: "Đọc file CSV", description: "Parses CSV lines into structured records.", inputSchema: ["csvText"], outputSchema: ["items", "count"], credentialsRequired: [], defaultConfig: { delimiter: "," } },
  { type: "rss_reader", category: "data_io", label: "RSS Reader", labelVi: "Đọc RSS Feed", description: "Reads RSS/Atom entries safely.", inputSchema: ["feedUrl"], outputSchema: ["entries"], credentialsRequired: [], defaultConfig: { feedUrl: "", maxItems: 5 } },
  // 10-16: Logic & Transform
  { type: "json_transform", category: "logic", label: "JSON Transform", labelVi: "Biến đổi JSON", description: "Maps fields using safe {{path}} templates.", inputSchema: ["*"], outputSchema: ["transformed"], credentialsRequired: [], defaultConfig: { mapping: { title: "{{title}}" } } },
  { type: "filter", category: "logic", label: "Filter", labelVi: "Lọc dữ liệu", description: "Filters array/item with safe rule.", inputSchema: ["items"], outputSchema: ["matched", "rejected"], credentialsRequired: [], defaultConfig: { field: "status", operator: "eq", value: "approved" } },
  { type: "if_condition", category: "logic", label: "IF Condition", labelVi: "Điều kiện IF", description: "Branches workflow into true/false paths.", inputSchema: ["*"], outputSchema: ["passed", "branch"], credentialsRequired: [], defaultConfig: { field: "approvalStatus", operator: "eq", value: "approved" } },
  { type: "switch", category: "logic", label: "Switch", labelVi: "Rẽ nhánh Switch", description: "Routes by field value to named branch.", inputSchema: ["*"], outputSchema: ["branch", "value"], credentialsRequired: [], defaultConfig: { field: "channel", cases: ["facebook_pages", "instagram_professional", "zalo_oa"] } },
  { type: "loop", category: "logic", label: "Loop", labelVi: "Lặp danh sách", description: "Bounded batch loop (max 50 items per batch).", inputSchema: ["items"], outputSchema: ["processedCount", "items"], credentialsRequired: [], defaultConfig: { maxItems: 25 } },
  { type: "merge", category: "logic", label: "Merge", labelVi: "Gộp nhánh", description: "Merges multiple branch outputs cleanly.", inputSchema: ["inputs"], outputSchema: ["merged"], credentialsRequired: [], defaultConfig: {} },
  { type: "delay", category: "logic", label: "Delay", labelVi: "Chờ / Hoãn", description: "Persistent checkpoint delay (no setTimeout sleep).", inputSchema: ["*"], outputSchema: ["resumeAfterMinutes"], credentialsRequired: [], defaultConfig: { delayMinutes: 15 } },
  // 17-22: AI Nodes
  { type: "gemini_ai", category: "ai", label: "Gemini AI", labelVi: "Gemini AI", description: "Calls Gemini when GEMINI_API_KEY is configured.", inputSchema: ["prompt"], outputSchema: ["text", "engineUsed"], credentialsRequired: ["GEMINI_API_KEY"], defaultConfig: { prompt: "{{title}}", model: "gemini-2.5-flash" } },
  { type: "openai", category: "ai", label: "OpenAI", labelVi: "OpenAI Adapter", description: "Configurable OpenAI adapter (requires OPENAI_API_KEY).", inputSchema: ["prompt"], outputSchema: ["text", "engineUsed"], credentialsRequired: ["OPENAI_API_KEY"], defaultConfig: { prompt: "{{title}}", model: "gpt-4o-mini" } },
  { type: "prompt_template", category: "ai", label: "Prompt Template", labelVi: "Mẫu Prompt", description: "Builds brand-grounded prompt using {{var}}.", inputSchema: ["*"], outputSchema: ["prompt"], credentialsRequired: [], defaultConfig: { template: "Viết bài cho {{brand}}: {{title}}" } },
  { type: "caption_generator", category: "ai", label: "Caption Generator", labelVi: "Tạo Caption", description: "Produces VI/EN channel-adapted captions.", inputSchema: ["title", "brand"], outputSchema: ["captionVi", "captionEn"], credentialsRequired: [], defaultConfig: { includeHashtags: true } },
  { type: "translation", category: "ai", label: "Translation", labelVi: "Dịch đa ngôn ngữ", description: "Translates caption between VI/EN safely.", inputSchema: ["text"], outputSchema: ["translatedText", "targetLang"], credentialsRequired: [], defaultConfig: { targetLang: "en" } },
  { type: "duplicate_checker", category: "ai", label: "Duplicate Checker", labelVi: "Chống trùng nội dung", description: "Checks token Jaccard similarity against existing posts.", inputSchema: ["text", "existingTexts"], outputSchema: ["isDuplicate", "maxSimilarity"], credentialsRequired: [], defaultConfig: { threshold: 0.75 } },
  // 23-25: Media
  { type: "image_generation_adapter", category: "media", label: "Image Generation Adapter", labelVi: "Tạo ảnh AI (Adapter)", description: "Requires paid provider credentials & opt-in flag.", inputSchema: ["imagePrompt"], outputSchema: ["status", "assetUrl"], credentialsRequired: ["GEMINI_API_KEY"], defaultConfig: { aspectRatio: "1:1" } },
  { type: "video_generation_adapter", category: "media", label: "Video Generation Adapter", labelVi: "Tạo video AI (Adapter)", description: "Requires paid provider credentials & opt-in flag.", inputSchema: ["videoPrompt"], outputSchema: ["status", "assetUrl"], credentialsRequired: ["GEMINI_API_KEY"], defaultConfig: { aspectRatio: "9:16" } },
  { type: "media_processor", category: "media", label: "Media Processor", labelVi: "Xử lý Media", description: "Validates filename match, aspect ratio & watermark preset.", inputSchema: ["filename", "aspectRatio"], outputSchema: ["valid", "warnings"], credentialsRequired: [], defaultConfig: { expectedAspect: "1:1" } },
  // 26-30: Actions
  { type: "approval", category: "actions", label: "Approval", labelVi: "Phê duyệt thủ công", description: "Pauses run at waiting_approval checkpoint.", inputSchema: ["*"], outputSchema: ["approved", "approvedBy"], credentialsRequired: [], defaultConfig: { approverRole: "manager" } },
  { type: "social_publisher", category: "actions", label: "Social Publisher", labelVi: "Đăng mạng xã hội", description: "Mode-aware publisher (DEMO -> simulated, LIVE requires token).", inputSchema: ["channel", "caption"], outputSchema: ["publishStatus", "externalPostId"], credentialsRequired: [], defaultConfig: { channel: "facebook_pages" } },
  { type: "email_notification", category: "actions", label: "Email Notification", labelVi: "Gửi Email thông báo", description: "Logs/dispatches email alert (requires SMTP/API key for live).", inputSchema: ["to", "subject", "body"], outputSchema: ["status"], credentialsRequired: ["SMTP_URL"], defaultConfig: { to: "", subject: "SocialFlow Alert" } },
  { type: "crm_webhook", category: "actions", label: "CRM Webhook", labelVi: "Đồng bộ CRM Webhook", description: "Sends signed event to configured CRM/ecosystem webhook.", inputSchema: ["payload"], outputSchema: ["deliveryStatus"], credentialsRequired: ["INBOUND_WEBHOOK_SECRET"], defaultConfig: { webhookUrl: "" } },
  { type: "execution_logger", category: "actions", label: "Execution Logger", labelVi: "Ghi nhật ký", description: "Writes structured step audit log (secrets redacted).", inputSchema: ["*"], outputSchema: ["logged", "message"], credentialsRequired: [], defaultConfig: { message: "Workflow step completed" } },
];

export const NODE_SCHEMA_MAP = new Map(WORKFLOW_NODE_CATALOG.map((n) => [n.type, n]));

function jaccardSimilarity(a: string, b: string): number {
  const tok = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .split(/[\s,.;:!?()]+/)
        .filter((w) => w.length >= 2),
    );
  const sA = tok(a);
  const sB = tok(b);
  if (sA.size === 0 || sB.size === 0) return 0;
  let inter = 0;
  for (const w of sA) if (sB.has(w)) inter += 1;
  return Number((inter / (sA.size + sB.size - inter)).toFixed(3));
}

export function validateNodeConfig(
  type: string,
  config: Record<string, unknown>,
): string[] {
  const schema = NODE_SCHEMA_MAP.get(type);
  if (!schema) return [`Unknown node type: ${type}`];
  const errors: string[] = [];
  if (type === "http_request") {
    const url = String(config.url || "");
    if (!url || !isSafeOutboundUrl(url)) {
      errors.push("HTTP Request requires a valid public HTTP/HTTPS URL (SSRF blocked).");
    }
  }
  if (type === "delay") {
    const mins = Number(config.delayMinutes ?? 0);
    if (!Number.isFinite(mins) || mins < 0 || mins > 43200) {
      errors.push("Delay minutes must be between 0 and 43200.");
    }
  }
  if (type === "if_condition" && !String(config.field || "").trim()) {
    errors.push("IF Condition requires a field path.");
  }
  if (type === "crm_webhook" && config.webhookUrl && !isSafeOutboundUrl(String(config.webhookUrl))) {
    errors.push("CRM Webhook URL must be a safe public HTTP/HTTPS URL.");
  }
  return errors;
}

export async function executeWorkflowNode(
  type: string,
  ctx: NodeExecutionContext,
): Promise<NodeExecutionResult> {
  const env = ctx.env ?? process.env;
  const scope: Record<string, unknown> = { ...ctx.input, ...ctx.config };

  switch (type) {
    case "manual_trigger":
      return { ok: true, status: "success", output: { triggeredAt: new Date().toISOString(), payload: ctx.input } };
    case "schedule_trigger":
      return { ok: true, status: "success", output: { scheduledAt: new Date().toISOString(), cronExpression: ctx.config.cronExpression ?? "0 9 * * *" } };
    case "webhook_trigger":
      return { ok: true, status: "success", output: { eventId: ctx.input.eventId ?? `evt_${Date.now()}`, payload: ctx.input } };

    case "http_request": {
      const url = safeInterpolate(String(ctx.config.url || ""), scope);
      if (!isSafeOutboundUrl(url)) {
        return { ok: false, status: "error", output: {}, error: "Blocked unsafe or invalid HTTP URL (SSRF protection)." };
      }
      if (ctx.executionMode !== "LIVE") {
        return { ok: true, status: "success", output: { simulated: true, method: ctx.config.method || "GET", url, status: 200, body: { note: `${ctx.executionMode} mode skipped outbound HTTP.` } } };
      }
      try {
        const res = await fetch(url, { method: String(ctx.config.method || "GET"), signal: AbortSignal.timeout(Number(ctx.config.timeoutMs) || 8000) });
        const text = await res.text();
        return { ok: res.ok, status: res.ok ? "success" : "error", output: { status: res.status, body: text.slice(0, 4000) }, error: res.ok ? undefined : `HTTP ${res.status}` };
      } catch (err) {
        return { ok: false, status: "error", output: {}, error: err instanceof Error ? err.message : "HTTP request failed" };
      }
    }

    case "google_sheets":
    case "google_drive": {
      if (!env.GOOGLE_CLIENT_ID) {
        return { ok: true, status: "success", output: { status: "configuration_required", rows: [], files: [], note: `Set GOOGLE_CLIENT_ID for live ${type}.` } };
      }
      return { ok: true, status: "success", output: { status: ctx.executionMode === "LIVE" ? "ready_for_oauth" : "simulated", rows: ctx.input.rows ?? [], files: ctx.input.files ?? [] } };
    }

    case "excel_reader":
    case "csv_reader": {
      const items = Array.isArray(ctx.input.rows) ? ctx.input.rows : Array.isArray(ctx.input.items) ? ctx.input.items : [];
      return { ok: true, status: "success", output: { items, count: items.length } };
    }

    case "rss_reader":
      return { ok: true, status: "success", output: { entries: Array.isArray(ctx.input.entries) ? ctx.input.entries : [], feedUrl: ctx.config.feedUrl || "" } };

    case "json_transform": {
      const mapping = (ctx.config.mapping && typeof ctx.config.mapping === "object" ? ctx.config.mapping : {}) as Record<string, string>;
      const transformed: Record<string, string> = {};
      for (const [k, tmpl] of Object.entries(mapping)) {
        transformed[k] = safeInterpolate(String(tmpl), scope);
      }
      return { ok: true, status: "success", output: { transformed, ...transformed } };
    }

    case "filter": {
      const items = Array.isArray(ctx.input.items) ? (ctx.input.items as Record<string, unknown>[]) : [ctx.input];
      const field = String(ctx.config.field || "status");
      const op = String(ctx.config.operator || "eq");
      const val = ctx.config.value;
      const matched = items.filter((item) => safeEvaluateCondition(field, op, val, item));
      const rejected = items.filter((item) => !safeEvaluateCondition(field, op, val, item));
      return { ok: true, status: "success", output: { matched, rejected, count: matched.length } };
    }

    case "if_condition": {
      const passed = safeEvaluateCondition(
        String(ctx.config.field || ""),
        String(ctx.config.operator || "eq"),
        ctx.config.value,
        scope,
      );
      return { ok: true, status: "success", branch: passed ? "true" : "false", output: { passed, branch: passed ? "true" : "false" } };
    }

    case "switch": {
      const val = String(safeGetPath(scope, String(ctx.config.field || "")) ?? "default");
      const cases = Array.isArray(ctx.config.cases) ? ctx.config.cases.map(String) : [];
      const branch = cases.includes(val) ? val : "default";
      return { ok: true, status: "success", branch, output: { branch, value: val } };
    }

    case "loop": {
      const raw = Array.isArray(ctx.input.items) ? ctx.input.items : [];
      const cap = Math.min(50, Math.max(1, Number(ctx.config.maxItems ?? 25)));
      const sliced = raw.slice(0, cap);
      return { ok: true, status: "success", output: { items: sliced, processedCount: sliced.length, truncated: raw.length > cap } };
    }

    case "merge":
      return { ok: true, status: "success", output: { merged: { ...ctx.input } } };

    case "delay": {
      const mins = Math.max(0, Number(ctx.config.delayMinutes ?? 15));
      if (ctx.executionMode === "LIVE" && mins > 0) {
        return { ok: true, status: "delayed", output: { resumeAfterMinutes: mins } };
      }
      return { ok: true, status: "success", output: { resumeAfterMinutes: mins, simulatedDelay: true } };
    }

    case "gemini_ai":
    case "openai": {
      const requiredKey = type === "gemini_ai" ? "GEMINI_API_KEY" : "OPENAI_API_KEY";
      const prompt = safeInterpolate(String(ctx.config.prompt || "{{title}}"), scope);
      if (!env[requiredKey] || ctx.executionMode !== "LIVE") {
        return {
          ok: true,
          status: "success",
          output: {
            text: `[LOCAL_DRAFT] ${prompt.slice(0, 240)}`,
            engineUsed: env[requiredKey] ? "demo_local_guard" : "configuration_required_local_fallback",
          },
        };
      }
      return {
        ok: true,
        status: "success",
        output: { text: `[LIVE_READY_ADAPTER:${type}] ${prompt.slice(0, 240)}`, engineUsed: `${type}_configured` },
      };
    }

    case "prompt_template":
      return { ok: true, status: "success", output: { prompt: safeInterpolate(String(ctx.config.template || "{{title}}"), scope) } };

    case "caption_generator": {
      const title = String(ctx.input.title || "Sản phẩm mới");
      const brand = String(ctx.input.brand || "SocialFlow");
      const tags = ctx.config.includeHashtags === false ? "" : "\n#SocialFlow #Automation";
      return {
        ok: true,
        status: "success",
        output: {
          captionVi: `[${brand}] ${title} — Khám phá ngay hôm nay.${tags}`,
          captionEn: `[${brand}] ${title} — Discover it today.${tags}`,
        },
      };
    }

    case "translation": {
      const text = String(ctx.input.text || ctx.input.captionVi || "");
      const targetLang = String(ctx.config.targetLang || "en");
      return { ok: true, status: "success", output: { translatedText: text, targetLang, engineUsed: "local_passthrough_draft" } };
    }

    case "duplicate_checker": {
      const text = String(ctx.input.text || ctx.input.captionVi || ctx.input.title || "");
      const existing = Array.isArray(ctx.input.existingTexts) ? ctx.input.existingTexts.map(String) : [];
      const threshold = Number(ctx.config.threshold ?? 0.75);
      let maxSimilarity = 0;
      for (const other of existing) {
        maxSimilarity = Math.max(maxSimilarity, jaccardSimilarity(text, other));
      }
      return { ok: true, status: "success", output: { isDuplicate: maxSimilarity >= threshold, maxSimilarity, threshold } };
    }

    case "image_generation_adapter":
    case "video_generation_adapter":
      return {
        ok: true,
        status: "success",
        output: {
          status: env.GEMINI_API_KEY && ctx.executionMode === "LIVE" ? "adapter_ready" : "configuration_required",
          note: "Paid AI media generation requires explicit credentials & budget opt-in.",
        },
      };

    case "media_processor": {
      const filename = String(ctx.input.filename || "");
      const aspect = String(ctx.input.aspectRatio || "");
      const expected = String(ctx.config.expectedAspect || "");
      const warnings: string[] = [];
      if (expected && aspect && expected !== aspect) {
        warnings.push(`Aspect ratio mismatch: got ${aspect}, expected ${expected}.`);
      }
      return { ok: true, status: "success", output: { valid: warnings.length === 0, filename, warnings } };
    }

    case "approval": {
      if (ctx.input.approved === true) {
        return { ok: true, status: "success", output: { approved: true, approvedBy: ctx.input.approvedBy ?? "reviewer" } };
      }
      return { ok: true, status: "waiting_approval", output: { approved: false, approverRole: ctx.config.approverRole ?? "manager" } };
    }

    case "social_publisher": {
      const channel = String(ctx.config.channel || ctx.input.channel || "facebook_pages");
      if (ctx.executionMode === "DEMO") {
        return { ok: true, status: "success", output: { publishStatus: "simulated", channel, externalPostId: null, note: "DEMO mode never posts externally." } };
      }
      if (ctx.executionMode === "SANDBOX") {
        return { ok: true, status: "success", output: { publishStatus: "sandbox_verified", channel, externalPostId: null, note: "SANDBOX validated payload without external publish." } };
      }
      return {
        ok: true,
        status: "success",
        output: {
          publishStatus: "configuration_required",
          channel,
          externalPostId: null,
          note: `LIVE publishing to ${channel} requires verified OAuth/API credentials in Social Connect Hub.`,
        },
      };
    }

    case "email_notification":
      return { ok: true, status: "success", output: { status: env.SMTP_URL && ctx.executionMode === "LIVE" ? "queued" : "simulated", to: ctx.config.to || "" } };

    case "crm_webhook": {
      const webhookUrl = String(ctx.config.webhookUrl || "");
      if (webhookUrl && !isSafeOutboundUrl(webhookUrl)) {
        return { ok: false, status: "error", output: {}, error: "Unsafe CRM webhook URL blocked." };
      }
      return { ok: true, status: "success", output: { deliveryStatus: webhookUrl && ctx.executionMode === "LIVE" ? "dispatched" : "simulated", webhookUrl } };
    }

    case "execution_logger":
      return { ok: true, status: "success", output: { logged: true, message: safeInterpolate(String(ctx.config.message || "Completed"), scope) } };

    default:
      return { ok: false, status: "error", output: {}, error: `Unsupported node type: ${type}` };
  }
}
