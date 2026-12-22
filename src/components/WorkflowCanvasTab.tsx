import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  GitBranch,
  GitMerge,
  Globe,
  History,
  KeyRound,
  LayoutGrid,
  Loader2,
  Move,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Webhook,
  Workflow,
  XCircle,
  Zap,
} from "lucide-react";
import type { FanpageAccount, Language, ScheduledPost, SocialPlatform } from "../types/app";

export type WorkflowNodeCategory = "trigger" | "logic" | "ai" | "publish" | "crm";

export interface WorkflowNodeItem {
  id: string;
  category: WorkflowNodeCategory;
  type: string;
  title: string;
  subtitle: string;
  enabled: boolean;
  x: number;
  y: number;
  config: {
    schedule?: string;
    webhookUrl?: string;
    condition?: string;
    channel?: SocialPlatform;
    promptTemplate?: string;
    delaySec?: number;
    autoPlugComment?: string;
    notifyTarget?: string;
    credentialId?: string;
    simulateConditionTrue?: boolean;
  };
}

export interface WorkflowEdge {
  id: string;
  from: string;
  to: string;
  branch?: "default" | "true" | "false";
}

export interface WorkflowBlueprint {
  id: string;
  name: string;
  description: string;
  active: boolean;
  lastRunAt: string | null;
  runCount: number;
  nodes: WorkflowNodeItem[];
  edges: WorkflowEdge[];
}

interface NodeExecutionOutput {
  nodeId: string;
  status: "idle" | "running" | "success" | "skipped" | "failed";
  durationMs: number;
  outputJson: Record<string, unknown>;
}

interface ExecutionHistoryRecord {
  id: string;
  workflowId: string;
  workflowName: string;
  nodeLabel: string;
  triggerType: string;
  targetUrl?: string;
  status: "success" | "failed" | "retried_success";
  httpStatus: number;
  attempts: number;
  durationMs: number;
  responsePreview: string;
  payloadSummary: Record<string, unknown>;
  executedAt: string;
}

interface VaultCredential {
  id: string;
  label: string;
  provider: "meta" | "tiktok" | "zalo" | "telegram" | "webhook" | "sepay";
  endpointOrId: string;
  secretMaskedValue: string;
  updatedAt: string;
}

interface ServerCronJob {
  id: string;
  workflowId: string;
  workflowName: string;
  scheduleType: "daily" | "interval_min";
  timeHHMM: string;
  intervalMinutes: number;
  enabled: boolean;
  webhookUrl?: string;
  payloadNote: string;
  runCount: number;
  lastRunAt: string | null;
}

interface InboundHookEndpoint {
  hookId: string;
  workflowId: string;
  workflowName: string;
  hasSecret?: boolean;
  secretToken?: string;
  forwardUrl?: string;
  active: boolean;
  hitCount: number;
  lastReceivedAt: string | null;
  recentPayloads: Array<{
    id: string;
    receivedAt: string;
    source: string;
    payload: Record<string, unknown>;
  }>;
}

interface WorkflowCanvasTabProps {
  lang: Language;
  fanpages: FanpageAccount[];
  onSchedulePost?: (post: Omit<ScheduledPost, "id" | "ownerId">) => void;
}

const STORAGE_KEY = "socialflow_n8n_workflows_v2";
const VAULT_STORAGE_KEY = "socialflow_credential_vault_v1";
const HISTORY_STORAGE_KEY = "socialflow_workflow_history_v1";

const NODE_WIDTH = 224;
const NODE_HEIGHT = 96;

const NODE_LIBRARY: Array<{
  category: WorkflowNodeCategory;
  type: string;
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  defaultConfig: WorkflowNodeItem["config"];
}> = [
  {
    category: "trigger",
    type: "cron_trigger",
    titleVi: "Lịch Cron Giờ Vàng",
    titleEn: "Golden Hour Cron",
    subtitleVi: "Chạy tự động 08:30 & 19:30 GMT+7",
    subtitleEn: "Runs at peak engagement hours",
    defaultConfig: { schedule: "08:30, 19:30 (GMT+7)" },
  },
  {
    category: "trigger",
    type: "webhook_trigger",
    titleVi: "Inbound Webhook / RSS",
    titleEn: "Inbound Webhook / RSS",
    subtitleVi: "Nhận sự kiện Website, RSS, Form hoặc Đơn hàng",
    subtitleEn: "Receives JSON payloads or RSS updates",
    defaultConfig: { webhookUrl: "" },
  },
  {
    category: "trigger",
    type: "comment_trigger",
    titleVi: "Bắt Bình Luận Hỏi Giá",
    titleEn: "High-Intent Comment",
    subtitleVi: "Phát hiện từ khóa 'giá', 'ib', 'sỉ', SĐT",
    subtitleEn: "Detects pricing & phone comments",
    defaultConfig: { condition: "text includes ('giá','ib','sỉ','09','03')" },
  },
  {
    category: "logic",
    type: "if_branch",
    titleVi: "Rẽ Nhánh IF / Switch",
    titleEn: "IF / Switch Router",
    subtitleVi: "Chia 2 nhánh TRUE (SĐT/Đơn sỉ) & FALSE (Tư vấn)",
    subtitleEn: "Splits execution into TRUE & FALSE paths",
    defaultConfig: { condition: "hasPhone || intentScore >= 75", simulateConditionTrue: true },
  },
  {
    category: "logic",
    type: "delay_wait",
    titleVi: "Giãn Cách Delay Anti-Ban",
    titleEn: "Anti-Ban Wait Delay",
    subtitleVi: "Chờ ngẫu nhiên 45–165s chống spam nền tảng",
    subtitleEn: "Randomized human-like delay interval",
    defaultConfig: { delaySec: 65 },
  },
  {
    category: "logic",
    type: "merge_node",
    titleVi: "Gộp Nhánh (Merge)",
    titleEn: "Merge Branches",
    subtitleVi: "Hội tụ dữ liệu từ nhiều nhánh về 1 đầu ra",
    subtitleEn: "Combines parallel paths before final action",
    defaultConfig: { notifyTarget: "Merged Pipeline Output" },
  },
  {
    category: "ai",
    type: "ai_content_engine",
    titleVi: "AI Content Engine (1→6)",
    titleEn: "AI Content Engine",
    subtitleVi: "Biến 1 ý tưởng/URL thành 6 định dạng đa kênh",
    subtitleEn: "Atomizes 1 brief into 6 channel assets",
    defaultConfig: {
      promptTemplate: "Tạo bài kể chuyện FB + kịch bản TikTok 30s giữ đúng Brand Voice",
      delaySec: 2,
    },
  },
  {
    category: "ai",
    type: "ai_tts_voice",
    titleVi: "AI Giọng Đọc Việt/Anh",
    titleEn: "Auto-Lang AI Voice",
    subtitleVi: "Tự nhận diện song ngữ Việt/Anh & xuất audio",
    subtitleEn: "Auto-detects VN/EN sentences for narration",
    defaultConfig: { delaySec: 2 },
  },
  {
    category: "publish",
    type: "postiz_publish",
    titleVi: "Publish Hub: Đăng & Auto-Plug",
    titleEn: "Publish Hub + Auto-Plug",
    subtitleVi: "Đăng đa kênh + tự thả link ở bình luận đầu tiên",
    subtitleEn: "Multi-channel publish with delayed 1st comment",
    defaultConfig: {
      channel: "facebook",
      delaySec: 45,
      autoPlugComment: "Đặt hàng nhanh & nhận ưu đãi VietQR tại link Bio bên dưới!",
    },
  },
  {
    category: "crm",
    type: "vietqr_order",
    titleVi: "Tạo Đơn CRM + VietQR",
    titleEn: "Create CRM + VietQR",
    subtitleVi: "Đẩy Lead vào CRM & sinh mã VietQR thanh toán",
    subtitleEn: "Creates CRM order and dynamic VietQR code",
    defaultConfig: { notifyTarget: "CRM Orders + In tem K80" },
  },
  {
    category: "crm",
    type: "http_webhook_out",
    titleVi: "Gửi Webhook / Telegram",
    titleEn: "HTTP Webhook / Telegram",
    subtitleVi: "Gửi cảnh báo nóng hoặc đẩy JSON ra hệ thống ngoài",
    subtitleEn: "Dispatches real HTTPS POST with auto-retry",
    defaultConfig: { webhookUrl: "", notifyTarget: "Telegram Sales War-Room" },
  },
];

const INITIAL_BLUEPRINTS: WorkflowBlueprint[] = [
  {
    id: "wf-branch-lead-vietqr",
    name: "Bắt Bình Luận Hỏi Giá → Rẽ Nhánh IF (Có SĐT vs Tư Vấn) → VietQR & Merge",
    description:
      "Luồng tự động hóa đa nhánh trực quan: tự phân tách khách đã để lại SĐT để chốt VietQR ngay và khách cần tư vấn để AI trả lời tự động.",
    active: true,
    lastRunAt: "Hôm nay · 10:15",
    runCount: 42,
    nodes: [
      {
        id: "n1",
        category: "trigger",
        type: "comment_trigger",
        title: "Bắt Bình Luận Hỏi Giá",
        subtitle: "Từ khóa: giá, ib, sỉ, 09xx",
        enabled: true,
        x: 32,
        y: 170,
        config: { condition: "text includes ('giá','ib','sỉ','09')" },
      },
      {
        id: "n2",
        category: "logic",
        type: "if_branch",
        title: "IF: Có SĐT / Đơn Sỉ?",
        subtitle: "TRUE → VietQR · FALSE → AI Inbox",
        enabled: true,
        x: 310,
        y: 170,
        config: { condition: "hasPhone || qty >= 5", simulateConditionTrue: true },
      },
      {
        id: "n3",
        category: "crm",
        type: "vietqr_order",
        title: "Nhánh TRUE: Tạo Đơn VietQR",
        subtitle: "Ẩn SĐT + sinh mã QR + đẩy CRM",
        enabled: true,
        x: 600,
        y: 52,
        config: { notifyTarget: "CRM Orders + Xưởng rang" },
      },
      {
        id: "n4",
        category: "ai",
        type: "ai_content_engine",
        title: "Nhánh FALSE: AI Soạn Inbox",
        subtitle: "Tự gửi bảng giá & hỏi nhu cầu",
        enabled: true,
        x: 600,
        y: 288,
        config: { promptTemplate: "Trả lời lịch sự, gửi bảng giá sỉ/lẻ & xin SĐT Zalo" },
      },
      {
        id: "n5",
        category: "logic",
        type: "merge_node",
        title: "Merge → Báo Cáo Telegram",
        subtitle: "Tổng hợp kết quả về War-Room",
        enabled: true,
        x: 890,
        y: 170,
        config: { notifyTarget: "Telegram Sales War-Room" },
      },
    ],
    edges: [
      { id: "e1", from: "n1", to: "n2", branch: "default" },
      { id: "e2", from: "n2", to: "n3", branch: "true" },
      { id: "e3", from: "n2", to: "n4", branch: "false" },
      { id: "e4", from: "n3", to: "n5", branch: "default" },
      { id: "e5", from: "n4", to: "n5", branch: "default" },
    ],
  },
  {
    id: "wf-rss-ai-publish",
    name: "Cron Giờ Vàng → AI Content Engine (1→6) → Delay Anti-Ban → Publish Auto-Plug",
    description:
      "Tự động sản xuất nội dung mỗi sáng, tạo giọng đọc song ngữ Việt/Anh, giãn cách Anti-Ban và xuất bản đa kênh kèm bình luận link đầu tiên.",
    active: true,
    lastRunAt: "Hôm nay · 08:30",
    runCount: 28,
    nodes: [
      {
        id: "p1",
        category: "trigger",
        type: "cron_trigger",
        title: "Cron 08:30 GMT+7",
        subtitle: "Chạy tự động thứ 2 – Chủ nhật",
        enabled: true,
        x: 32,
        y: 150,
        config: { schedule: "08:30, 19:30 (GMT+7)" },
      },
      {
        id: "p2",
        category: "ai",
        type: "ai_content_engine",
        title: "AI Content Engine (1→6)",
        subtitle: "Nhân bản FB, TikTok, IG, Zalo",
        enabled: true,
        x: 310,
        y: 150,
        config: { promptTemplate: "Viết bài chia sẻ kiến thức ngành hàng + CTA nhẹ" },
      },
      {
        id: "p3",
        category: "logic",
        type: "delay_wait",
        title: "Delay Anti-Ban 65s",
        subtitle: "Giãn cách tự nhiên bảo vệ Page",
        enabled: true,
        x: 590,
        y: 150,
        config: { delaySec: 65 },
      },
      {
        id: "p4",
        category: "publish",
        type: "postiz_publish",
        title: "Đăng Đa Kênh + Auto-Plug",
        subtitle: "Đăng Facebook & thả link sau 3 phút",
        enabled: true,
        x: 870,
        y: 150,
        config: {
          channel: "facebook",
          autoPlugComment: "Xem chi tiết bảng giá & đặt nhanh qua VietQR tại link Bio!",
        },
      },
    ],
    edges: [
      { id: "pe1", from: "p1", to: "p2", branch: "default" },
      { id: "pe2", from: "p2", to: "p3", branch: "default" },
      { id: "pe3", from: "p3", to: "p4", branch: "default" },
    ],
  },
];

const INITIAL_CREDENTIALS: VaultCredential[] = [
  {
    id: "cred-meta-main",
    label: "Meta Graph Page Token (Fanpage Chính)",
    provider: "meta",
    endpointOrId: "Page ID: 109482716253411",
    secretMaskedValue: "EAAQ9x...configured_in_workspace",
    updatedAt: "Hôm nay",
  },
  {
    id: "cred-telegram-ops",
    label: "Telegram Sales War-Room Bot",
    provider: "telegram",
    endpointOrId: "Chat ID: -1002394817263",
    secretMaskedValue: "bot7482...sales_alert_bot",
    updatedAt: "Hôm nay",
  },
  {
    id: "cred-zalo-oa",
    label: "Zalo OA Broadcast Channel",
    provider: "zalo",
    endpointOrId: "OA ID: 294817263544",
    secretMaskedValue: "zoa_live...verified_oa",
    updatedAt: "Hôm qua",
  },
];

const CATEGORY_STYLE: Record<
  WorkflowNodeCategory,
  { badge: string; border: string; labelVi: string; labelEn: string }
> = {
  trigger: {
    badge: "text-amber-700 dark:text-amber-400",
    border: "border-amber-300 dark:border-amber-700/80",
    labelVi: "Trigger",
    labelEn: "Trigger",
  },
  logic: {
    badge: "text-violet-700 dark:text-violet-400",
    border: "border-violet-300 dark:border-violet-700/80",
    labelVi: "Logic / Rẽ nhánh",
    labelEn: "Logic / Branch",
  },
  ai: {
    badge: "text-blue-700 dark:text-blue-400",
    border: "border-blue-300 dark:border-blue-700/80",
    labelVi: "AI Engine",
    labelEn: "AI Engine",
  },
  publish: {
    badge: "text-emerald-700 dark:text-emerald-400",
    border: "border-emerald-300 dark:border-emerald-700/80",
    labelVi: "Xuất bản Đa kênh",
    labelEn: "Multi-Channel Publish",
  },
  crm: {
    badge: "text-rose-700 dark:text-rose-400",
    border: "border-rose-300 dark:border-rose-700/80",
    labelVi: "CRM / Webhook",
    labelEn: "CRM / Webhook",
  },
};

function getNodeIcon(type: string) {
  if (type === "cron_trigger") return Clock;
  if (type === "webhook_trigger" || type === "http_webhook_out") return Webhook;
  if (type === "if_branch") return GitBranch;
  if (type === "merge_node") return GitMerge;
  if (type === "delay_wait") return Clock;
  if (type === "ai_content_engine" || type === "ai_tts_voice") return Sparkles;
  if (type === "postiz_publish") return Send;
  if (type === "vietqr_order") return Zap;
  return Globe;
}

function maskSecretDisplay(val: string): string {
  const clean = val.trim();
  if (clean.length <= 6) return "••••••";
  return `${clean.slice(0, 4)}••••••••${clean.slice(-4)}`;
}

export function WorkflowCanvasTab({
  lang,
  fanpages,
  onSchedulePost,
}: WorkflowCanvasTabProps) {
  const [subView, setSubView] = useState<"canvas" | "crons" | "inbound" | "history" | "vault">("canvas");

  const [workflows, setWorkflows] = useState<WorkflowBlueprint[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as WorkflowBlueprint[];
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].edges) return parsed;
      }
    } catch {
      // fallback
    }
    return INITIAL_BLUEPRINTS;
  });

  const [credentials, setCredentials] = useState<VaultCredential[]>(() => {
    try {
      const saved = window.localStorage.getItem(VAULT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as VaultCredential[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return INITIAL_CREDENTIALS;
  });

  const [history, setHistory] = useState<ExecutionHistoryRecord[]>(() => {
    try {
      const saved = window.localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as ExecutionHistoryRecord[];
    } catch {
      // fallback
    }
    return [];
  });

  const [activeWfId, setActiveWfId] = useState<string>(workflows[0]?.id || "");
  const [selectedNodeId, setSelectedNodeId] = useState<string>(workflows[0]?.nodes[0]?.id || "");
  const [isRunning, setIsRunning] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [execOutputs, setExecOutputs] = useState<Record<string, NodeExecutionOutput>>({});
  const [notice, setNotice] = useState<string | null>(null);

  // Dragging state for freeform X/Y node positioning
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [draggingNode, setDraggingNode] = useState<{
    id: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  // Add-edge quick connector state
  const [connectTargetId, setConnectTargetId] = useState("");
  const [connectBranch, setConnectBranch] = useState<"default" | "true" | "false">("default");

  // Credential Vault form state
  const [newCredLabel, setNewCredLabel] = useState("");
  const [newCredProvider, setNewCredProvider] = useState<VaultCredential["provider"]>("webhook");
  const [newCredEndpoint, setNewCredEndpoint] = useState("");
  const [newCredSecret, setNewCredSecret] = useState("");
  const [revealedCredIds, setRevealedCredIds] = useState<Record<string, boolean>>({});
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workflows));
    } catch {
      // ignore
    }
  }, [workflows]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(credentials));
    } catch {
      // ignore
    }
  }, [credentials]);

  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 60)));
    } catch {
      // ignore
    }
  }, [history]);

  // Fetch server execution history on mount & when switching to history tab
  const refreshServerHistory = async () => {
    try {
      const res = await fetch("/api/workflows/history");
      if (!res.ok) return;
      const data = (await res.json()) as { history?: ExecutionHistoryRecord[] };
      if (Array.isArray(data.history) && data.history.length > 0) {
        setHistory((prev) => {
          const map = new Map<string, ExecutionHistoryRecord>();
          [...data.history!, ...prev].forEach((r) => map.set(r.id, r));
          return Array.from(map.values())
            .sort((a, b) => b.executedAt.localeCompare(a.executedAt))
            .slice(0, 60);
        });
      }
    } catch {
      // offline/local fallback
    }
  };

  // Server Cron & Inbound Webhook state
  const [serverCrons, setServerCrons] = useState<ServerCronJob[]>([]);
  const [cronScheduleType, setCronScheduleType] = useState<"daily" | "interval_min">("daily");
  const [cronTime, setCronTime] = useState("08:00");
  const [cronIntervalMin, setCronIntervalMin] = useState(60);
  const [cronWebhookUrl, setCronWebhookUrl] = useState("");
  const [cronNote, setCronNote] = useState("Tự động chạy luồng & báo cáo kết quả");
  const [runningCronId, setRunningCronId] = useState<string | null>(null);

  const [inboundHooks, setInboundHooks] = useState<InboundHookEndpoint[]>([]);
  const [newHookId, setNewHookId] = useState("");
  const [newHookSecret, setNewHookSecret] = useState("");
  const [newHookForward, setNewHookForward] = useState("");
  const [testingHookId, setTestingHookId] = useState<string | null>(null);

  const refreshServerCronsAndHooks = async () => {
    try {
      const [cRes, hRes] = await Promise.all([
        fetch("/api/workflows/crons"),
        fetch("/api/workflows/hooks"),
      ]);
      if (cRes.ok) {
        const cData = (await cRes.json()) as { crons?: ServerCronJob[] };
        if (Array.isArray(cData.crons)) setServerCrons(cData.crons);
      }
      if (hRes.ok) {
        const hData = (await hRes.json()) as { hooks?: InboundHookEndpoint[] };
        if (Array.isArray(hData.hooks)) setInboundHooks(hData.hooks);
      }
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    void refreshServerHistory();
    void refreshServerCronsAndHooks();
  }, [subView]);

  const activeWorkflow = useMemo(
    () => workflows.find((w) => w.id === activeWfId) || workflows[0],
    [workflows, activeWfId],
  );

  const selectedNode = useMemo(
    () => activeWorkflow?.nodes.find((n) => n.id === selectedNodeId) || activeWorkflow?.nodes[0],
    [activeWorkflow, selectedNodeId],
  );

  const updateActiveWorkflow = (updater: (wf: WorkflowBlueprint) => WorkflowBlueprint) => {
    setWorkflows((prev) => prev.map((w) => (w.id === activeWorkflow.id ? updater(w) : w)));
  };

  // Freeform pointer drag handlers
  const handleNodePointerDown = (e: React.PointerEvent, node: WorkflowNodeItem) => {
    if ((e.target as HTMLElement).closest("button")) return;
    e.stopPropagation();
    setSelectedNodeId(node.id);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const scrollLeft = canvasRef.current?.scrollLeft || 0;
    const scrollTop = canvasRef.current?.scrollTop || 0;
    const pointerX = e.clientX - rect.left + scrollLeft;
    const pointerY = e.clientY - rect.top + scrollTop;
    setDraggingNode({
      id: node.id,
      offsetX: pointerX - node.x,
      offsetY: pointerY - node.y,
    });
  };

  const handleCanvasPointerMove = (e: React.PointerEvent) => {
    if (!draggingNode || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scrollLeft = canvasRef.current.scrollLeft;
    const scrollTop = canvasRef.current.scrollTop;
    const nextX = Math.max(16, Math.round((e.clientX - rect.left + scrollLeft - draggingNode.offsetX) / 8) * 8);
    const nextY = Math.max(16, Math.round((e.clientY - rect.top + scrollTop - draggingNode.offsetY) / 8) * 8);
    updateActiveWorkflow((wf) => ({
      ...wf,
      nodes: wf.nodes.map((n) => (n.id === draggingNode.id ? { ...n, x: nextX, y: nextY } : n)),
    }));
  };

  const handleCanvasPointerUp = () => {
    if (draggingNode) setDraggingNode(null);
  };

  const handleAutoArrange = () => {
    updateActiveWorkflow((wf) => {
      const arranged = wf.nodes.map((n, idx) => {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        return {
          ...n,
          x: 32 + col * 280,
          y: 48 + row * 180 + (n.type === "if_branch" ? 40 : 0),
        };
      });
      return { ...wf, nodes: arranged };
    });
    setNotice(lang === "vi" ? "Đã căn chỉnh lưới Node tự động." : "Auto-arranged nodes.");
  };

  const handleAddNode = (tpl: (typeof NODE_LIBRARY)[number]) => {
    const newId = `node-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const lastNode = activeWorkflow.nodes[activeWorkflow.nodes.length - 1];
    const newNode: WorkflowNodeItem = {
      id: newId,
      category: tpl.category,
      type: tpl.type,
      title: lang === "vi" ? tpl.titleVi : tpl.titleEn,
      subtitle: lang === "vi" ? tpl.subtitleVi : tpl.subtitleEn,
      enabled: true,
      x: lastNode ? Math.min(920, lastNode.x + 264) : 40,
      y: lastNode ? Math.min(340, lastNode.y + (activeWorkflow.nodes.length % 2 === 0 ? -40 : 60)) : 120,
      config: { ...tpl.defaultConfig },
    };
    updateActiveWorkflow((wf) => ({
      ...wf,
      nodes: [...wf.nodes, newNode],
      edges: lastNode
        ? [
            ...wf.edges,
            {
              id: `e-${Date.now()}`,
              from: lastNode.id,
              to: newId,
              branch: lastNode.type === "if_branch" ? "true" : "default",
            },
          ]
        : wf.edges,
    }));
    setSelectedNodeId(newId);
  };

  const handleDeleteNode = (nodeId: string) => {
    if (activeWorkflow.nodes.length <= 1) return;
    updateActiveWorkflow((wf) => {
      const remaining = wf.nodes.filter((n) => n.id !== nodeId);
      const remainingEdges = wf.edges.filter((e) => e.from !== nodeId && e.to !== nodeId);
      if (selectedNodeId === nodeId && remaining[0]) {
        setSelectedNodeId(remaining[0].id);
      }
      return { ...wf, nodes: remaining, edges: remainingEdges };
    });
  };

  const handleAddEdge = () => {
    if (!selectedNode || !connectTargetId || selectedNode.id === connectTargetId) return;
    const exists = activeWorkflow.edges.some(
      (e) => e.from === selectedNode.id && e.to === connectTargetId,
    );
    if (exists) return;
    updateActiveWorkflow((wf) => ({
      ...wf,
      edges: [
        ...wf.edges,
        {
          id: `edge-${Date.now()}`,
          from: selectedNode.id,
          to: connectTargetId,
          branch: selectedNode.type === "if_branch" ? connectBranch : "default",
        },
      ],
    }));
    setConnectTargetId("");
  };

  const handleRemoveEdge = (edgeId: string) => {
    updateActiveWorkflow((wf) => ({
      ...wf,
      edges: wf.edges.filter((e) => e.id !== edgeId),
    }));
  };

  const handleCreateWorkflow = () => {
    const id = `wf-${Date.now()}`;
    const n1 = `n-${Date.now()}-1`;
    const n2 = `n-${Date.now()}-2`;
    const fresh: WorkflowBlueprint = {
      id,
      name: `Luồng Automation mới #${workflows.length + 1}`,
      description: "Kéo thả Node tự do và nối nhánh IF / Merge theo quy trình riêng.",
      active: false,
      lastRunAt: null,
      runCount: 0,
      nodes: [
        {
          id: n1,
          category: "trigger",
          type: "webhook_trigger",
          title: "Inbound Webhook / RSS",
          subtitle: "Nhận sự kiện đầu vào",
          enabled: true,
          x: 40,
          y: 140,
          config: {},
        },
        {
          id: n2,
          category: "ai",
          type: "ai_content_engine",
          title: "AI Content Engine (1→6)",
          subtitle: "Biến đổi & xuất bản đa kênh",
          enabled: true,
          x: 340,
          y: 140,
          config: { promptTemplate: "Viết bài chuẩn chuyển đổi kèm CTA" },
        },
      ],
      edges: [{ id: `e-${Date.now()}`, from: n1, to: n2, branch: "default" }],
    };
    setWorkflows((prev) => [fresh, ...prev]);
    setActiveWfId(id);
    setSelectedNodeId(n1);
  };

  const handleRunWorkflowTest = async () => {
    if (!activeWorkflow || isRunning) return;
    setIsRunning(true);
    setNotice(null);

    const nextOutputs: Record<string, NodeExecutionOutput> = {};
    const skippedIds = new Set<string>();
    let publishedCount = 0;

    // Topological-ish traversal sorted by X coordinate so left-to-right flow feels natural
    const orderedNodes = [...activeWorkflow.nodes].sort((a, b) => a.x - b.x);

    for (const node of orderedNodes) {
      if (!node.enabled || skippedIds.has(node.id)) {
        nextOutputs[node.id] = {
          nodeId: node.id,
          status: "skipped",
          durationMs: 0,
          outputJson: { skipped: true, reason: skippedIds.has(node.id) ? "IF branch not taken" : "Node disabled" },
        };
        setExecOutputs({ ...nextOutputs });
        continue;
      }

      nextOutputs[node.id] = { nodeId: node.id, status: "running", durationMs: 0, outputJson: {} };
      setExecOutputs({ ...nextOutputs });
      await new Promise((r) => setTimeout(r, 220));

      const stepStart = Date.now();
      let status: NodeExecutionOutput["status"] = "success";
      let payload: Record<string, unknown> = { ok: true, node: node.title };

      if (node.type === "if_branch") {
        const isTrue = node.config.simulateConditionTrue !== false;
        const outgoing = activeWorkflow.edges.filter((e) => e.from === node.id);
        outgoing.forEach((edge) => {
          if (edge.branch === "true" && !isTrue) skippedIds.add(edge.to);
          if (edge.branch === "false" && isTrue) skippedIds.add(edge.to);
        });
        payload = {
          condition: node.config.condition || "hasPhone",
          evaluatedBranch: isTrue ? "TRUE" : "FALSE",
          routedNodes: outgoing
            .filter((e) => (isTrue ? e.branch !== "false" : e.branch !== "true"))
            .map((e) => e.to),
        };
      } else if (node.type === "delay_wait") {
        payload = {
          antiBanSafeDelaySec: node.config.delaySec || 65,
          status: "spaced_safely",
        };
      } else if (node.type === "merge_node") {
        payload = {
          mergedInputs: activeWorkflow.edges.filter((e) => e.to === node.id).length,
          status: "consolidated",
        };
      } else if (node.type === "postiz_publish" && onSchedulePost) {
        publishedCount += 1;
        onSchedulePost({
          title: `[Workflow] ${activeWorkflow.name.slice(0, 48)}`,
          content: `${node.config.autoPlugComment || "Bài đăng tự động sinh bởi SocialFlow Workflow Canvas."}\n#SocialFlow #Automation`,
          contentType:
            node.config.channel === "tiktok" || node.config.channel === "youtube"
              ? "short_video"
              : "post",
          platform: node.config.channel || "facebook",
          targetPage: fanpages[0]?.name || "Fanpage Chính",
          scheduledAt: new Date(Date.now() + 3600_000).toISOString().slice(0, 16).replace("T", " "),
          crossSharePages: [],
          status: "scheduled",
          estimatedReach: 5500,
        });
        payload = {
          publishedChannel: node.config.channel || "facebook",
          autoPlug: node.config.autoPlugComment || "Attached",
          queuedInScheduler: true,
        };
      } else if (node.type === "http_webhook_out" || node.type === "vietqr_order") {
        const linkedCred = credentials.find((c) => c.id === node.config.credentialId);
        const webhookUrl = node.config.webhookUrl?.trim() || "";
        try {
          const resp = await fetch("/api/workflows/execute", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              workflowId: activeWorkflow.id,
              workflowName: activeWorkflow.name,
              nodeLabel: node.title,
              triggerType: "canvas_run",
              webhookUrl: webhookUrl || undefined,
              payload: {
                target: node.config.notifyTarget || linkedCred?.label || "CRM / Ops",
                credentialUsed: linkedCred?.label || "Workspace Default",
                publishedCount,
              },
              maxRetries: 2,
            }),
          });
          const data = (await resp.json()) as {
            ok?: boolean;
            error?: string;
            record?: ExecutionHistoryRecord;
          };
          if (data.record) {
            setHistory((prev) => [data.record!, ...prev].slice(0, 60));
          }
          if (!resp.ok) {
            status = "failed";
            payload = { error: data.error || "Webhook returned non-2xx", record: data.record };
          } else {
            payload = {
              serverLogged: true,
              httpStatus: data.record?.httpStatus || 200,
              attempts: data.record?.attempts || 1,
              responsePreview: data.record?.responsePreview,
            };
          }
        } catch (err) {
          status = "failed";
          payload = { error: err instanceof Error ? err.message : "Network error" };
        }
      } else {
        payload = {
          nodeType: node.type,
          schedule: node.config.schedule,
          prompt: node.config.promptTemplate,
          timestamp: new Date().toISOString(),
        };
      }

      nextOutputs[node.id] = {
        nodeId: node.id,
        status,
        durationMs: Math.max(45, Date.now() - stepStart),
        outputJson: payload,
      };
      setExecOutputs({ ...nextOutputs });
    }

    // Ensure at least 1 server-logged run record exists even if workflow has no webhook node
    const hasWebhookNode = orderedNodes.some(
      (n) => (n.type === "http_webhook_out" || n.type === "vietqr_order") && !skippedIds.has(n.id),
    );
    if (!hasWebhookNode) {
      try {
        const resp = await fetch("/api/workflows/execute", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workflowId: activeWorkflow.id,
            workflowName: activeWorkflow.name,
            nodeLabel: orderedNodes[orderedNodes.length - 1]?.title || "Pipeline Complete",
            triggerType: "canvas_run",
            payload: { nodesExecuted: orderedNodes.length, publishedCount },
          }),
        });
        const data = (await resp.json()) as { record?: ExecutionHistoryRecord };
        if (data.record) {
          setHistory((prev) => [data.record!, ...prev].slice(0, 60));
        }
      } catch {
        // ignore offline
      }
    }

    const nowLabel = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    updateActiveWorkflow((wf) => ({
      ...wf,
      lastRunAt: `Hôm nay · ${nowLabel}`,
      runCount: wf.runCount + 1,
    }));

    setIsRunning(false);
    setNotice(
      lang === "vi"
        ? `Chạy hoàn tất ${orderedNodes.length - skippedIds.size} node (nhánh điều kiện đã định tuyến chuẩn)${publishedCount > 0 ? ` · Đẩy ${publishedCount} lịch vào Hàng đợi` : ""} · Đã ghi Nhật ký Server.`
        : `Executed ${orderedNodes.length - skippedIds.size} nodes and logged to execution history.`,
    );
  };

  const handleRetryHistoryRecord = async (rec: ExecutionHistoryRecord) => {
    setRetryingId(rec.id);
    try {
      const resp = await fetch("/api/workflows/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflowId: rec.workflowId,
          workflowName: rec.workflowName,
          nodeLabel: rec.nodeLabel,
          triggerType: "manual_retry",
          webhookUrl: rec.targetUrl || undefined,
          payload: rec.payloadSummary,
          maxRetries: 3,
        }),
      });
      const data = (await resp.json()) as { record?: ExecutionHistoryRecord };
      if (data.record) {
        setHistory((prev) => [data.record!, ...prev].slice(0, 60));
      }
    } finally {
      setRetryingId(null);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(activeWorkflow, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeWorkflow.id}.socialflow.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as WorkflowBlueprint;
        if (parsed && Array.isArray(parsed.nodes) && parsed.nodes.length > 0) {
          const imported: WorkflowBlueprint = {
            ...parsed,
            id: `wf-import-${Date.now()}`,
            edges: Array.isArray(parsed.edges) ? parsed.edges : [],
          };
          setWorkflows((prev) => [imported, ...prev]);
          setActiveWfId(imported.id);
          setSelectedNodeId(imported.nodes[0].id);
          setNotice(lang === "vi" ? "Đã nhập thành công file Workflow .JSON!" : "Imported workflow JSON.");
        }
      } catch {
        setNotice(lang === "vi" ? "File JSON không đúng cấu trúc Workflow." : "Invalid workflow JSON.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleAddCredential = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCredLabel.trim() || !newCredSecret.trim()) return;
    const created: VaultCredential = {
      id: `cred-${Date.now()}`,
      label: newCredLabel.trim(),
      provider: newCredProvider,
      endpointOrId: newCredEndpoint.trim() || "Configured Endpoint",
      secretMaskedValue: newCredSecret.trim(),
      updatedAt: new Date().toLocaleDateString("vi-VN"),
    };
    setCredentials((prev) => [created, ...prev]);
    setNewCredLabel("");
    setNewCredEndpoint("");
    setNewCredSecret("");
  };

  const canvasDimensions = useMemo(() => {
    let maxX = 1120;
    let maxY = 480;
    activeWorkflow?.nodes.forEach((n) => {
      maxX = Math.max(maxX, n.x + NODE_WIDTH + 80);
      maxY = Math.max(maxY, n.y + NODE_HEIGHT + 80);
    });
    return { width: maxX, height: maxY };
  }, [activeWorkflow]);

  return (
    <div className="space-y-4">
      {/* Compact Command Header + Sub-View Segmented Control */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Workflow className="w-4 h-4 text-blue-600" />
            <span>SocialFlow Multi-Branch Visual Engine</span>
            <span aria-hidden="true">·</span>
            <span>Drag & Drop X/Y · IF/Merge · Retry History · Credential Vault</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-950 dark:text-white truncate">
            {activeWorkflow?.name}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setSubView("canvas")}
              className={`min-h-[34px] px-3 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                subView === "canvas"
                  ? "bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <Workflow className="w-3.5 h-3.5" />
              <span>Canvas ({activeWorkflow.nodes.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubView("crons")}
              className={`min-h-[34px] px-3 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                subView === "crons"
                  ? "bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Lịch Cron ({serverCrons.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubView("inbound")}
              className={`min-h-[34px] px-3 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                subView === "inbound"
                  ? "bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <Webhook className="w-3.5 h-3.5" />
              <span>Webhook Đầu Vào ({inboundHooks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubView("history")}
              className={`min-h-[34px] px-3 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                subView === "history"
                  ? "bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Lịch sử ({history.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubView("vault")}
              className={`min-h-[34px] px-3 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                subView === "vault"
                  ? "bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Vault ({credentials.length})</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isRunning}
            onClick={() => void handleRunWorkflowTest()}
            className="min-h-[36px] px-3.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isRunning ? "Đang chạy luồng..." : "Chạy thử & Ghi Log"}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-emerald-700 hover:underline">
            Đóng
          </button>
        </div>
      )}

      {/* SUBVIEW 1: FREEFORM DRAG & DROP MULTI-BRANCH CANVAS */}
      {subView === "canvas" && (
        <>
          {/* Blueprint selector + toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {workflows.map((wf) => {
                const active = wf.id === activeWorkflow.id;
                return (
                  <button
                    key={wf.id}
                    type="button"
                    onClick={() => {
                      setActiveWfId(wf.id);
                      setSelectedNodeId(wf.nodes[0]?.id || "");
                      setExecOutputs({});
                    }}
                    className={`min-h-[34px] px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      active
                        ? "bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600"
                        : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {wf.name.slice(0, 42)}
                    {wf.name.length > 42 ? "…" : ""}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleCreateWorkflow}
                className="min-h-[34px] px-2.5 text-xs font-medium text-blue-600 dark:text-blue-400 border border-dashed border-blue-300 dark:border-blue-700 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tạo luồng</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  updateActiveWorkflow((wf) => ({ ...wf, active: !wf.active }))
                }
                className={`min-h-[32px] px-2.5 text-xs font-semibold rounded-lg border whitespace-nowrap ${
                  activeWorkflow.active
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                }`}
              >
                {activeWorkflow.active ? "Đang bật 24/7" : "Đang tạm dừng"}
              </button>
              <button
                type="button"
                onClick={handleAutoArrange}
                className="min-h-[32px] px-2.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg inline-flex items-center gap-1 hover:bg-slate-50 whitespace-nowrap"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Xếp gọn</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="min-h-[32px] px-2.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg inline-flex items-center gap-1 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>JSON</span>
              </button>
              <label className="min-h-[32px] px-2.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg inline-flex items-center gap-1 hover:bg-slate-50 cursor-pointer whitespace-nowrap">
                <Upload className="w-3.5 h-3.5" />
                <span>Nhập</span>
                <input type="file" accept=".json,application/json" onChange={handleImportJson} className="hidden" />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* LEFT 3 COLS: Node Library */}
            <div className="xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2.5">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                <span>Kho Node (Bấm thêm vào Canvas)</span>
                <span className="font-mono text-[11px] text-slate-400">{NODE_LIBRARY.length}</span>
              </div>
              <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-0.5">
                {NODE_LIBRARY.map((tpl) => {
                  const Icon = getNodeIcon(tpl.type);
                  const style = CATEGORY_STYLE[tpl.category];
                  return (
                    <button
                      key={tpl.type}
                      type="button"
                      onClick={() => handleAddNode(tpl)}
                      className="w-full text-left p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors flex items-start gap-2"
                    >
                      <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${style.badge}`} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {lang === "vi" ? tpl.titleVi : tpl.titleEn}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug line-clamp-2">
                          {lang === "vi" ? tpl.subtitleVi : tpl.subtitleEn}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* CENTER 6 COLS: Freeform X/Y Multi-Branch Dotted Canvas */}
            <div className="xl:col-span-6 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Move className="w-3.5 h-3.5 text-blue-600" />
                  Giữ & kéo thả từng Node tự do trên lưới · Đã nối {activeWorkflow.edges.length} dây
                </span>
                <span className="font-mono tabular-nums">
                  {activeWorkflow.runCount} lượt chạy · {activeWorkflow.lastRunAt || "Chưa chạy"}
                </span>
              </div>

              <div
                ref={canvasRef}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerLeave={handleCanvasPointerUp}
                className="relative overflow-auto h-[500px] select-none"
                style={{
                  backgroundImage:
                    "radial-gradient(rgba(148, 163, 184, 0.35) 1px, transparent 1px)",
                  backgroundSize: "18px 18px",
                }}
              >
                <div
                  className="relative"
                  style={{ width: canvasDimensions.width, height: canvasDimensions.height }}
                >
                  {/* SVG Bezier Edge Layer */}
                  <svg
                    className="absolute inset-0 pointer-events-none"
                    width={canvasDimensions.width}
                    height={canvasDimensions.height}
                  >
                    {activeWorkflow.edges.map((edge) => {
                      const fromNode = activeWorkflow.nodes.find((n) => n.id === edge.from);
                      const toNode = activeWorkflow.nodes.find((n) => n.id === edge.to);
                      if (!fromNode || !toNode) return null;

                      const x1 = fromNode.x + NODE_WIDTH;
                      const y1 =
                        fromNode.y +
                        (edge.branch === "true"
                          ? NODE_HEIGHT * 0.32
                          : edge.branch === "false"
                            ? NODE_HEIGHT * 0.72
                            : NODE_HEIGHT / 2);
                      const x2 = toNode.x;
                      const y2 = toNode.y + NODE_HEIGHT / 2;
                      const dx = Math.max(48, Math.abs(x2 - x1) * 0.45);
                      const pathD = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;

                      const strokeColor =
                        edge.branch === "true"
                          ? "#10b981"
                          : edge.branch === "false"
                            ? "#f59e0b"
                            : "#64748b";

                      const midX = (x1 + x2) / 2;
                      const midY = (y1 + y2) / 2;

                      return (
                        <g key={edge.id}>
                          <path
                            d={pathD}
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth="2.2"
                            strokeDasharray={edge.branch === "false" ? "5 4" : undefined}
                          />
                          <circle cx={x1} cy={y1} r="3.5" fill={strokeColor} />
                          <circle cx={x2} cy={y2} r="3.5" fill={strokeColor} />
                          {edge.branch && edge.branch !== "default" && (
                            <g transform={`translate(${midX - 22}, ${midY - 9})`}>
                              <rect
                                width="44"
                                height="18"
                                rx="4"
                                fill={edge.branch === "true" ? "#065f46" : "#92400e"}
                              />
                              <text
                                x="22"
                                y="12"
                                textAnchor="middle"
                                fontSize="9"
                                fontWeight="700"
                                fill="#ffffff"
                              >
                                {edge.branch === "true" ? "TRUE" : "FALSE"}
                              </text>
                            </g>
                          )}
                        </g>
                      );
                    })}
                  </svg>

                  {/* Draggable Nodes */}
                  {activeWorkflow.nodes.map((node) => {
                    const Icon = getNodeIcon(node.type);
                    const cat = CATEGORY_STYLE[node.category];
                    const isSelected = selectedNode?.id === node.id;
                    const out = execOutputs[node.id];

                    return (
                      <div
                        key={node.id}
                        onPointerDown={(e) => handleNodePointerDown(e, node)}
                        style={{
                          transform: `translate3d(${node.x}px, ${node.y}px, 0)`,
                          width: NODE_WIDTH,
                          minHeight: NODE_HEIGHT,
                        }}
                        className={`absolute top-0 left-0 rounded-xl border bg-white dark:bg-slate-900 p-3 shadow-sm cursor-grab active:cursor-grabbing transition-shadow ${
                          isSelected
                            ? "border-blue-600 ring-2 ring-blue-500/25 shadow-md z-20"
                            : `${cat.border} hover:shadow z-10`
                        } ${!node.enabled ? "opacity-55" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                            <Icon className={`w-3.5 h-3.5 shrink-0 ${cat.badge}`} />
                            <span className={cat.badge}>{cat.labelVi}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            {out?.status === "running" && (
                              <Loader2 className="w-3.5 h-3.5 text-blue-600 animate-spin" />
                            )}
                            {out?.status === "success" && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            )}
                            {out?.status === "failed" && (
                              <XCircle className="w-3.5 h-3.5 text-red-600" />
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteNode(node.id)}
                              title="Xóa Node"
                              className="p-0.5 text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="mt-1.5 text-xs font-bold text-slate-950 dark:text-white leading-snug line-clamp-1">
                          {node.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug line-clamp-2">
                          {node.subtitle}
                        </div>

                        {out && (
                          <div className="mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] font-mono tabular-nums">
                            <span
                              className={
                                out.status === "success"
                                  ? "text-emerald-600"
                                  : out.status === "failed"
                                    ? "text-red-600"
                                    : out.status === "skipped"
                                      ? "text-amber-600"
                                      : "text-blue-600"
                              }
                            >
                              {out.status === "success"
                                ? "OK"
                                : out.status === "skipped"
                                  ? "SKIPPED"
                                  : out.status === "failed"
                                    ? "ERR"
                                    : "..."}
                            </span>
                            <span className="text-slate-400">{out.durationMs}ms</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* RIGHT 3 COLS: Node Inspector + Branch Wiring + JSON Output */}
            <div className="xl:col-span-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3">
              {selectedNode ? (
                <>
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Cấu hình Node
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveWorkflow((wf) => ({
                          ...wf,
                          nodes: wf.nodes.map((n) =>
                            n.id === selectedNode.id ? { ...n, enabled: !n.enabled } : n,
                          ),
                        }))
                      }
                      className="text-[11px] font-semibold text-blue-600 hover:underline"
                    >
                      {selectedNode.enabled ? "Đang bật" : "Đang tắt"}
                    </button>
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Tên Node
                      </label>
                      <input
                        type="text"
                        value={selectedNode.title}
                        onChange={(e) =>
                          updateActiveWorkflow((wf) => ({
                            ...wf,
                            nodes: wf.nodes.map((n) =>
                              n.id === selectedNode.id ? { ...n, title: e.target.value } : n,
                            ),
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                      />
                    </div>

                    {selectedNode.type === "if_branch" && (
                      <>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Biểu thức điều kiện IF
                          </label>
                          <input
                            type="text"
                            value={selectedNode.config.condition || ""}
                            onChange={(e) =>
                              updateActiveWorkflow((wf) => ({
                                ...wf,
                                nodes: wf.nodes.map((n) =>
                                  n.id === selectedNode.id
                                    ? { ...n, config: { ...n.config, condition: e.target.value } }
                                    : n,
                                ),
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[11px]"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                          <span className="text-[11px] font-medium">Giả lập khi chạy thử:</span>
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveWorkflow((wf) => ({
                                ...wf,
                                nodes: wf.nodes.map((n) =>
                                  n.id === selectedNode.id
                                    ? {
                                        ...n,
                                        config: {
                                          ...n.config,
                                          simulateConditionTrue: !(n.config.simulateConditionTrue !== false),
                                        },
                                      }
                                    : n,
                                ),
                              }))
                            }
                            className={`px-2 py-1 rounded text-[11px] font-bold ${
                              selectedNode.config.simulateConditionTrue !== false
                                ? "bg-emerald-600 text-white"
                                : "bg-amber-600 text-white"
                            }`}
                          >
                            {selectedNode.config.simulateConditionTrue !== false
                              ? "Nhánh TRUE"
                              : "Nhánh FALSE"}
                          </button>
                        </div>
                      </>
                    )}

                    {(selectedNode.type === "http_webhook_out" ||
                      selectedNode.type === "webhook_trigger" ||
                      selectedNode.type === "vietqr_order") && (
                      <>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            Chọn Credential từ Vault
                          </label>
                          <select
                            value={selectedNode.config.credentialId || ""}
                            onChange={(e) =>
                              updateActiveWorkflow((wf) => ({
                                ...wf,
                                nodes: wf.nodes.map((n) =>
                                  n.id === selectedNode.id
                                    ? { ...n, config: { ...n.config, credentialId: e.target.value } }
                                    : n,
                                ),
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                          >
                            <option value="">-- Mặc định Workspace --</option>
                            {credentials.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                            HTTPS Webhook URL (tùy chọn)
                          </label>
                          <input
                            type="url"
                            placeholder="https://hook.your-domain.com/..."
                            value={selectedNode.config.webhookUrl || ""}
                            onChange={(e) =>
                              updateActiveWorkflow((wf) => ({
                                ...wf,
                                nodes: wf.nodes.map((n) =>
                                  n.id === selectedNode.id
                                    ? { ...n, config: { ...n.config, webhookUrl: e.target.value } }
                                    : n,
                                ),
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-[11px]"
                          />
                        </div>
                      </>
                    )}

                    {selectedNode.type === "postiz_publish" && (
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Auto-Plug bình luận đầu tiên
                        </label>
                        <textarea
                          rows={2}
                          value={selectedNode.config.autoPlugComment || ""}
                          onChange={(e) =>
                            updateActiveWorkflow((wf) => ({
                              ...wf,
                              nodes: wf.nodes.map((n) =>
                                n.id === selectedNode.id
                                  ? { ...n, config: { ...n.config, autoPlugComment: e.target.value } }
                                  : n,
                              ),
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                        />
                      </div>
                    )}

                    {selectedNode.type === "delay_wait" && (
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                          Thời gian giãn cách Anti-Ban (giây)
                        </label>
                        <input
                          type="number"
                          min={10}
                          max={600}
                          value={selectedNode.config.delaySec || 65}
                          onChange={(e) =>
                            updateActiveWorkflow((wf) => ({
                              ...wf,
                              nodes: wf.nodes.map((n) =>
                                n.id === selectedNode.id
                                  ? { ...n, config: { ...n.config, delaySec: Number(e.target.value) } }
                                  : n,
                              ),
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                        />
                      </div>
                    )}

                    {/* Branch & Edge Wiring Controls */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        Nối dây đầu ra từ Node này
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={connectTargetId}
                          onChange={(e) => setConnectTargetId(e.target.value)}
                          className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
                        >
                          <option value="">Chọn Node đích...</option>
                          {activeWorkflow.nodes
                            .filter((n) => n.id !== selectedNode.id)
                            .map((n) => (
                              <option key={n.id} value={n.id}>
                                {n.title}
                              </option>
                            ))}
                        </select>
                        {selectedNode.type === "if_branch" && (
                          <select
                            value={connectBranch}
                            onChange={(e) =>
                              setConnectBranch(e.target.value as "default" | "true" | "false")
                            }
                            className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px]"
                          >
                            <option value="true">TRUE</option>
                            <option value="false">FALSE</option>
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={handleAddEdge}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-[11px] font-semibold"
                        >
                          Nối
                        </button>
                      </div>

                      {activeWorkflow.edges
                        .filter((e) => e.from === selectedNode.id)
                        .map((edge) => {
                          const target = activeWorkflow.nodes.find((n) => n.id === edge.to);
                          return (
                            <div
                              key={edge.id}
                              className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-50 dark:bg-slate-800 text-[11px]"
                            >
                              <span className="truncate">
                                {edge.branch && edge.branch !== "default"
                                  ? `[${edge.branch.toUpperCase()}] `
                                  : "→ "}
                                {target?.title || edge.to}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveEdge(edge.id)}
                                className="text-red-500 hover:underline shrink-0"
                              >
                                Gỡ
                              </button>
                            </div>
                          );
                        })}
                    </div>

                    {/* Live Node JSON Output */}
                    {execOutputs[selectedNode.id] && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                          JSON Output thực thi
                        </div>
                        <pre className="p-2.5 rounded-lg bg-slate-950 text-emerald-300 font-mono text-[10px] leading-relaxed overflow-x-auto max-h-36">
                          {JSON.stringify(execOutputs[selectedNode.id].outputJson, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </>
      )}

      {/* SUBVIEW 2: REAL SERVER EXECUTION HISTORY & RETRY QUEUE */}
      {subView === "history" && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-950 dark:text-white">
                Nhật ký thực thi Server & Hàng đợi Retry tự động
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ghi nhận thời gian chạy, mã phản hồi HTTP, số lần thử lại và cho phép chạy lại (Retry) 1 chạm.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshServerHistory()}
              className="min-h-[34px] px-3 text-xs font-semibold border border-slate-200 dark:border-slate-700 rounded-lg inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Làm mới Log</span>
            </button>
          </div>

          {history.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              Chưa có lượt thực thi nào. Bấm <strong>“Chạy thử & Ghi Log”</strong> ở thanh trên để ghi nhận lần chạy thật đầu tiên.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pr-3 font-semibold">Thời điểm</th>
                    <th className="py-2 px-3 font-semibold">Workflow / Node</th>
                    <th className="py-2 px-3 font-semibold">Trạng thái</th>
                    <th className="py-2 px-3 font-semibold">HTTP · Thử lại</th>
                    <th className="py-2 px-3 font-semibold">Độ trễ</th>
                    <th className="py-2 pl-3 font-semibold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {history.map((rec) => {
                    const isExpanded = expandedHistoryId === rec.id;
                    return (
                      <React.Fragment key={rec.id}>
                        <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <td className="py-2.5 pr-3 font-mono tabular-nums text-[11px] text-slate-500 whitespace-nowrap">
                            {new Date(rec.executedAt).toLocaleString("vi-VN")}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {rec.workflowName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {rec.nodeLabel}
                              {rec.targetUrl ? ` · ${rec.targetUrl}` : ""}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-semibold whitespace-nowrap">
                            {rec.status === "failed" ? (
                              <span className="text-red-600">Thất bại</span>
                            ) : rec.status === "retried_success" ? (
                              <span className="text-amber-600">Retry thành công</span>
                            ) : (
                              <span className="text-emerald-600">Thành công</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                            HTTP {rec.httpStatus} · {rec.attempts} lần
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                            {rec.durationMs}ms
                          </td>
                          <td className="py-2.5 pl-3 text-right whitespace-nowrap space-x-2">
                            <button
                              type="button"
                              onClick={() => setExpandedHistoryId(isExpanded ? null : rec.id)}
                              className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:underline"
                            >
                              {isExpanded ? "Ẩn JSON" : "Xem JSON"}
                            </button>
                            <button
                              type="button"
                              disabled={retryingId === rec.id}
                              onClick={() => void handleRetryHistoryRecord(rec)}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-md inline-flex items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{retryingId === rec.id ? "..." : "Retry"}</span>
                            </button>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr>
                            <td colSpan={6} className="pb-3 pt-1">
                              <pre className="p-3 rounded-lg bg-slate-950 text-emerald-300 font-mono text-[11px] overflow-x-auto">
                                {JSON.stringify(
                                  {
                                    responsePreview: rec.responsePreview,
                                    payloadSummary: rec.payloadSummary,
                                  },
                                  null,
                                  2,
                                )}
                              </pre>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUBVIEW 3: CREDENTIAL VAULT */}
      {subView === "vault" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form
            onSubmit={handleAddCredential}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-slate-950 dark:text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Thêm kết nối vào Kho Credential Vault</span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Lưu tập trung Page Token, Zalo OA, Telegram Bot hoặc Webhook đối tác để gắn dùng chung cho nhiều luồng Automation.
            </p>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tên gợi nhớ *
                </label>
                <input
                  type="text"
                  required
                  value={newCredLabel}
                  onChange={(e) => setNewCredLabel(e.target.value)}
                  placeholder="VD: Telegram Cảnh Báo Đơn Sỉ B2B"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nền tảng
                  </label>
                  <select
                    value={newCredProvider}
                    onChange={(e) =>
                      setNewCredProvider(e.target.value as VaultCredential["provider"])
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="meta">Meta / Facebook</option>
                    <option value="tiktok">TikTok</option>
                    <option value="zalo">Zalo OA</option>
                    <option value="telegram">Telegram Bot</option>
                    <option value="sepay">SePay / Casso Bank</option>
                    <option value="webhook">HTTPS Webhook</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Page ID / Chat ID / URL
                  </label>
                  <input
                    type="text"
                    value={newCredEndpoint}
                    onChange={(e) => setNewCredEndpoint(e.target.value)}
                    placeholder="VD: -1002394817..."
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Token / Webhook Secret *
                </label>
                <input
                  type="password"
                  required
                  value={newCredSecret}
                  onChange={(e) => setNewCredSecret(e.target.value)}
                  placeholder="Dán token kết nối của kênh..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[38px] px-4 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 rounded-lg"
              >
                Lưu vào Credential Vault
              </button>
            </div>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
            <div className="text-sm font-bold text-slate-950 dark:text-white">
              Danh sách Credential đang quản lý ({credentials.length})
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {credentials.map((cred) => {
                const revealed = Boolean(revealedCredIds[cred.id]);
                return (
                  <div key={cred.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {cred.label}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {cred.provider.toUpperCase()} · {cred.endpointOrId} · Cập nhật {cred.updatedAt}
                      </div>
                      <div className="mt-1 text-[11px] font-mono text-slate-700 dark:text-slate-300">
                        {revealed ? cred.secretMaskedValue : maskSecretDisplay(cred.secretMaskedValue)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedCredIds((prev) => ({ ...prev, [cred.id]: !prev[cred.id] }))
                        }
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900"
                        title={revealed ? "Ẩn" : "Hiện"}
                      >
                        {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => void navigator.clipboard?.writeText(cred.secretMaskedValue)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900"
                        title="Sao chép"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCredentials((prev) => prev.filter((c) => c.id !== cred.id))
                        }
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-red-600"
                        title="Xóa"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 4: SERVER SCHEDULED CRON JOBS (GMT+7 & INTERVALS) */}
      {subView === "crons" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setNotice(null);
              const resp = await fetch("/api/workflows/crons", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  workflowId: activeWorkflow.id,
                  workflowName: activeWorkflow.name,
                  scheduleType: cronScheduleType,
                  timeHHMM: cronTime,
                  intervalMinutes: cronIntervalMin,
                  webhookUrl: cronWebhookUrl.trim() || undefined,
                  payloadNote: cronNote.trim(),
                  enabled: true,
                }),
              });
              const data = (await resp.json()) as { ok?: boolean; cron?: ServerCronJob; error?: string };
              if (!resp.ok || !data.cron) {
                setNotice(data.error || "Không tạo được lịch Cron.");
                return;
              }
              setServerCrons((prev) => [data.cron!, ...prev.filter((c) => c.id !== data.cron!.id)]);
              setCronWebhookUrl("");
              setNotice("Đã lưu lịch chạy tự động trên máy chủ (GMT+7).");
            }}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 text-xs"
          >
            <div>
              <div className="text-sm font-bold text-slate-950 dark:text-white">
                Tạo Lịch Cron Tự Động Cho Luồng Đang Chọn
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Máy chủ tự động quét và chạy luồng theo giờ Việt Nam (GMT+7) ngay cả khi tắt trình duyệt.
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Kiểu lịch chạy</span>
                <select
                  value={cronScheduleType}
                  onChange={(e) => setCronScheduleType(e.target.value as "daily" | "interval_min")}
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="daily">Hàng ngày đúng giờ (GMT+7)</option>
                  <option value="interval_min">Lặp theo chu kỳ phút</option>
                </select>
              </label>

              {cronScheduleType === "daily" ? (
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Giờ chạy (HH:MM)</span>
                  <input
                    type="time"
                    value={cronTime}
                    onChange={(e) => setCronTime(e.target.value)}
                    className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </label>
              ) : (
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Mỗi bao nhiêu phút</span>
                  <input
                    type="number"
                    min={5}
                    max={1440}
                    value={cronIntervalMin}
                    onChange={(e) => setCronIntervalMin(Number(e.target.value))}
                    className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                  />
                </label>
              )}
            </div>

            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Ghi chú tác vụ chạy định kỳ
              </span>
              <input
                type="text"
                value={cronNote}
                onChange={(e) => setCronNote(e.target.value)}
                className="w-full min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                HTTPS Webhook nhận kết quả (tùy chọn)
              </span>
              <input
                type="url"
                value={cronWebhookUrl}
                onChange={(e) => setCronWebhookUrl(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </label>

            <button
              type="submit"
              className="w-full min-h-[40px] px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              Lưu & Bật Lịch Cron Máy Chủ
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-slate-950 dark:text-white">
                Lịch Cron Đang Hoạt Động Trên Máy Chủ ({serverCrons.length})
              </div>
              <button
                type="button"
                onClick={() => void refreshServerCronsAndHooks()}
                className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Làm mới</span>
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {serverCrons.map((job) => (
                <div key={job.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white truncate">
                      {job.workflowName}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {job.scheduleType === "daily"
                        ? `Hàng ngày ${job.timeHHMM} GMT+7`
                        : `Mỗi ${job.intervalMinutes} phút`}{" "}
                      · Đã chạy {job.runCount} lần · {job.payloadNote}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={runningCronId === job.id}
                      onClick={async () => {
                        setRunningCronId(job.id);
                        try {
                          const resp = await fetch(`/api/workflows/crons/${encodeURIComponent(job.id)}/run-now`, {
                            method: "POST",
                          });
                          const data = (await resp.json()) as { cron?: ServerCronJob; record?: ExecutionHistoryRecord };
                          if (data.cron) {
                            setServerCrons((prev) => prev.map((c) => (c.id === job.id ? data.cron! : c)));
                          }
                          if (data.record) {
                            setHistory((prev) => [data.record!, ...prev].slice(0, 60));
                          }
                          setNotice(`Đã kích hoạt chạy ngay lịch Cron "${job.id}" và ghi nhận vào Lịch sử.`);
                        } finally {
                          setRunningCronId(null);
                        }
                      }}
                      className="min-h-[32px] px-2.5 text-[11px] font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-1"
                    >
                      <Play className="w-3 h-3" />
                      <span>{runningCronId === job.id ? "Đang chạy..." : "Chạy ngay"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const resp = await fetch("/api/workflows/crons", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ ...job, enabled: !job.enabled }),
                        });
                        if (resp.ok) {
                          setServerCrons((prev) =>
                            prev.map((c) => (c.id === job.id ? { ...c, enabled: !c.enabled } : c)),
                          );
                        }
                      }}
                      className={`min-h-[32px] px-2.5 text-[11px] font-semibold rounded-lg ${
                        job.enabled
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {job.enabled ? "Đang bật" : "Tạm tắt"}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const resp = await fetch(`/api/workflows/crons/${encodeURIComponent(job.id)}`, {
                          method: "DELETE",
                        });
                        if (resp.ok) {
                          setServerCrons((prev) => prev.filter((c) => c.id !== job.id));
                        }
                      }}
                      className="min-h-[32px] px-2 text-slate-400 hover:text-red-600 rounded-lg"
                      title="Xóa lịch"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 5: PUBLIC INBOUND WEBHOOK RECEIVER (/api/webhooks/in/:hookId) */}
      {subView === "inbound" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setNotice(null);
              const resp = await fetch("/api/workflows/hooks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  hookId: newHookId.trim() || undefined,
                  workflowId: activeWorkflow.id,
                  workflowName: activeWorkflow.name,
                  secretToken: newHookSecret.trim() || undefined,
                  forwardUrl: newHookForward.trim() || undefined,
                  active: true,
                }),
              });
              const data = (await resp.json()) as {
                ok?: boolean;
                hook?: InboundHookEndpoint;
                error?: string;
              };
              if (!resp.ok || !data.hook) {
                setNotice(data.error || "Không tạo được Endpoint Webhook.");
                return;
              }
              setInboundHooks((prev) => [
                data.hook!,
                ...prev.filter((h) => h.hookId !== data.hook!.hookId),
              ]);
              setNewHookId("");
              setNewHookSecret("");
              setNewHookForward("");
              setNotice(`Đã cấp đường dẫn nhận Webhook công khai: /api/webhooks/in/${data.hook.hookId}`);
            }}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 text-xs"
          >
            <div>
              <div className="text-sm font-bold text-slate-950 dark:text-white">
                Cấp Đường Link Webhook Đầu Vào Riêng
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Gắn link này vào Form Website, Trang Flash Sale (?promo=), Sàn TMĐT hoặc biến động số dư để tự kích hoạt luồng.
              </div>
            </div>

            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Mã định danh Endpoint (để trống để tự sinh)
              </span>
              <input
                type="text"
                value={newHookId}
                onChange={(e) => setNewHookId(e.target.value)}
                placeholder="VD: wh-don-hang-web"
                className="w-full min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Khóa bí mật x-webhook-secret (tùy chọn)
              </span>
              <input
                type="text"
                value={newHookSecret}
                onChange={(e) => setNewHookSecret(e.target.value)}
                placeholder="Để trống nếu nhận công khai từ Form"
                className="w-full min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Chuyển tiếp tới URL HTTPS khác (tùy chọn)
              </span>
              <input
                type="url"
                value={newHookForward}
                onChange={(e) => setNewHookForward(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </label>

            <button
              type="submit"
              className="w-full min-h-[40px] px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
            >
              Tạo Endpoint Webhook Đầu Vào
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {inboundHooks.map((hook) => {
              const endpointUrl =
                typeof window !== "undefined"
                  ? `${window.location.origin}/api/webhooks/in/${hook.hookId}`
                  : `/api/webhooks/in/${hook.hookId}`;
              return (
                <div
                  key={hook.hookId}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 text-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-950 dark:text-white">{hook.workflowName}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        ID: {hook.hookId} · Đã nhận {hook.hitCount} sự kiện
                        {hook.hasSecret ? " · Có khóa x-webhook-secret" : " · Nhận JSON trực tiếp"}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(endpointUrl);
                          setNotice(`Đã sao chép URL Webhook: ${endpointUrl}`);
                        }}
                        className="min-h-[32px] px-2.5 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Chép URL</span>
                      </button>
                      <button
                        type="button"
                        disabled={testingHookId === hook.hookId}
                        onClick={async () => {
                          setTestingHookId(hook.hookId);
                          try {
                            const resp = await fetch(`/api/webhooks/in/${encodeURIComponent(hook.hookId)}`, {
                              method: "POST",
                              headers: {
                                "Content-Type": "application/json",
                                "x-webhook-source": "Workflow Canvas Live Test",
                              },
                              body: JSON.stringify({
                                event: "new_order_test",
                                customerName: "Khách Test Webhook",
                                phone: "0912345678",
                                amountVnd: 540000,
                              }),
                            });
                            if (resp.ok) {
                              await refreshServerCronsAndHooks();
                              await refreshServerHistory();
                              setNotice(`Bắn thử Inbound Webhook "${hook.hookId}" thành công! Payload đã hiện ngay bên dưới.`);
                            } else {
                              const errData = (await resp.json()) as { error?: string };
                              setNotice(errData.error || "Test Webhook trả lỗi (kiểm tra secret nếu có).");
                            }
                          } finally {
                            setTestingHookId(null);
                          }
                        }}
                        className="min-h-[32px] px-2.5 text-[11px] font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-1"
                      >
                        <Send className="w-3 h-3" />
                        <span>{testingHookId === hook.hookId ? "Đang bắn..." : "Test bắn JSON"}</span>
                      </button>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-950 text-emerald-300 font-mono text-[11px] break-all">
                    POST {endpointUrl}
                  </div>

                  {hook.recentPayloads.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                        Dữ liệu JSON mới nhận gần nhất:
                      </div>
                      {hook.recentPayloads.slice(0, 3).map((hit) => (
                        <div
                          key={hit.id}
                          className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 font-mono text-[11px] text-slate-700 dark:text-slate-200 overflow-x-auto"
                        >
                          <div className="text-[10px] text-slate-500 mb-1">
                            {hit.source} · {new Date(hit.receivedAt).toLocaleString("vi-VN")}
                          </div>
                          {JSON.stringify(hit.payload)}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
