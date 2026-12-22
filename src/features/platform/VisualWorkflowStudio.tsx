/**
 * SocialFlow SF-MP02 — Visual Workflow Studio (powered by @xyflow/react).
 * Drag/click 30-node catalog, zoom/pan/minimap, safe JSON config editor (zero eval),
 * Validate, Test Node, Run Workflow, Approval resume/reject, Cancel, DLQ inspection,
 * JSON import/export, and 20-template picker.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  Controls,
  MiniMap,
  Background,
  BackgroundVariant,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Play,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";

export interface NodeCatalogEntry {
  type: string;
  category: string;
  label: string;
  description: string;
  defaultConfig: Record<string, unknown>;
}

export interface WorkflowTemplateEntry {
  templateId: string;
  name: string;
  category: string;
  description: string;
  triggerType: "manual" | "schedule" | "webhook";
  cronExpression?: string;
  nodes: Array<{
    id: string;
    type: string;
    label: string;
    position: { x: number; y: number };
    config: Record<string, unknown>;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    sourceHandle?: string;
    label?: string;
  }>;
}

interface StoredWorkflow {
  workflowId: string;
  name: string;
  description: string;
  category: string;
  version: number;
  status: string;
  triggerType: "manual" | "schedule" | "webhook";
  cronExpression?: string;
  nodes: Array<{
    id: string;
    type: string;
    label: string;
    position: { x: number; y: number };
    config: Record<string, unknown>;
  }>;
  edges: Array<{
    id: string;
    source: string;
    target: string;
    sourceHandle?: string;
    label?: string;
  }>;
}

interface WorkflowRun {
  runId: string;
  workflowId: string;
  status: string;
  executionMode: string;
  startedAt?: string;
  finishedAt?: string;
  errorMessage?: string;
  stepLogs?: Array<{
    nodeId: string;
    nodeType: string;
    label: string;
    status: string;
    durationMs: number;
    error?: string;
  }>;
}

interface VisualWorkflowStudioProps {
  workspaceId: string;
  executionMode: "DEMO" | "SANDBOX" | "LIVE";
  lang: "vi" | "en";
  initialTab?: "studio" | "templates";
}

function getHeaders(workspaceId: string): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "x-workspace-id": workspaceId,
  };
}

export function VisualWorkflowStudio({
  workspaceId,
  executionMode,
  lang,
  initialTab = "studio",
}: VisualWorkflowStudioProps) {
  const [subTab, setSubTab] = useState<"studio" | "templates">(initialTab);
  const [catalog, setCatalog] = useState<NodeCatalogEntry[]>([]);
  const [templates, setTemplates] = useState<WorkflowTemplateEntry[]>([]);
  const [workflows, setWorkflows] = useState<StoredWorkflow[]>([]);
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [activeWfId, setActiveWfId] = useState<string>("");
  const [wfName, setWfName] = useState("New Automation Workflow");
  const [wfTrigger, setWfTrigger] = useState<"manual" | "schedule" | "webhook">("manual");
  const [catalogFilter, setCatalogFilter] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [nodeLabelInput, setNodeLabelInput] = useState("");
  const [nodeConfigJson, setNodeConfigJson] = useState("{}");
  const [testInputJson, setTestInputJson] = useState('{"title":"ROAR Coffee","caption":"Espresso đậm vị"}');
  const [statusMessage, setStatusMessage] = useState<{ kind: "ok" | "err" | "warn"; text: string } | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [testNodeOutput, setTestNodeOutput] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  useEffect(() => {
    setSubTab(initialTab);
  }, [initialTab]);

  const toFlowNodes = (raw: StoredWorkflow["nodes"]): Node[] =>
    raw.map((n) => ({
      id: n.id,
      type: "default",
      position: n.position ?? { x: 100, y: 80 },
      data: { label: `${n.label}\n[${n.type}]`, sfType: n.type, sfLabel: n.label, sfConfig: n.config ?? {} },
      style: {
        borderRadius: 12,
        border: "1px solid #cbd5e1",
        background: "#ffffff",
        color: "#0f172a",
        fontSize: 11,
        fontWeight: 600,
        padding: 8,
        minWidth: 160,
        whiteSpace: "pre-line",
      },
    }));

  const toFlowEdges = (raw: StoredWorkflow["edges"]): Edge[] =>
    raw.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle,
      label: e.label,
      animated: true,
    }));

  const serializeCurrentWorkflow = useCallback((): StoredWorkflow => {
    return {
      workflowId: activeWfId || `wf_${Date.now().toString(36)}`,
      name: wfName.trim() || "Untitled Workflow",
      description: "Visual workflow created in SocialFlow SF-MP02 Studio",
      category: "Custom",
      version: 1,
      status: "draft",
      triggerType: wfTrigger,
      nodes: nodes.map((n) => ({
        id: n.id,
        type: String(n.data.sfType ?? "manual_trigger"),
        label: String(n.data.sfLabel ?? n.id),
        position: n.position,
        config: (n.data.sfConfig as Record<string, unknown>) ?? {},
      })),
      edges: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle ?? undefined,
        label: typeof e.label === "string" ? e.label : undefined,
      })),
    };
  }, [activeWfId, wfName, wfTrigger, nodes, edges]);

  const loadWorkflowIntoCanvas = useCallback(
    (wf: StoredWorkflow) => {
      setActiveWfId(wf.workflowId);
      setWfName(wf.name);
      setWfTrigger(wf.triggerType);
      setNodes(toFlowNodes(wf.nodes ?? []));
      setEdges(toFlowEdges(wf.edges ?? []));
      setSelectedNodeId(null);
      setValidationErrors([]);
    },
    [setNodes, setEdges],
  );

  const loadData = useCallback(async () => {
    try {
      const [nodeRes, tplRes, wfRes] = await Promise.all([
        fetch("/api/platform/workflows/nodes", { headers: getHeaders(workspaceId) }),
        fetch("/api/platform/workflows/templates", { headers: getHeaders(workspaceId) }),
        fetch("/api/platform/workflows", { headers: getHeaders(workspaceId) }),
      ]);
      const nodeJson = (await nodeRes.json()) as { nodes?: NodeCatalogEntry[] };
      const tplJson = (await tplRes.json()) as { templates?: WorkflowTemplateEntry[] };
      const wfJson = (await wfRes.json()) as { workflows?: StoredWorkflow[]; runs?: WorkflowRun[] };
      setCatalog(nodeJson.nodes ?? []);
      setTemplates(tplJson.templates ?? []);
      const list = wfJson.workflows ?? [];
      setWorkflows(list);
      setRuns(wfJson.runs ?? []);
      if (list.length > 0 && !activeWfId) {
        loadWorkflowIntoCanvas(list[0]);
      }
    } catch (err) {
      setStatusMessage({ kind: "err", text: err instanceof Error ? err.message : "Failed to load workflows" });
    }
  }, [workspaceId, activeWfId, loadWorkflowIntoCanvas]);

  useEffect(() => {
    setActiveWfId("");
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId]);

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) => addEdge({ ...connection, animated: true }, eds));
    },
    [setEdges],
  );

  const addNodeFromCatalog = (entry: NodeCatalogEntry, position?: { x: number; y: number }) => {
    const id = `n_${Date.now().toString(36)}_${Math.floor(Math.random() * 100)}`;
    const nextPos = position ?? {
      x: 120 + (nodes.length % 4) * 210,
      y: 80 + Math.floor(nodes.length / 4) * 120,
    };
    const node: Node = {
      id,
      type: "default",
      position: nextPos,
      data: {
        label: `${entry.label}\n[${entry.type}]`,
        sfType: entry.type,
        sfLabel: entry.label,
        sfConfig: { ...entry.defaultConfig },
      },
      style: {
        borderRadius: 12,
        border: "1px solid #93c5fd",
        background: "#ffffff",
        color: "#0f172a",
        fontSize: 11,
        fontWeight: 600,
        padding: 8,
        minWidth: 160,
        whiteSpace: "pre-line",
      },
    };
    setNodes((nds) => [...nds, node]);
    setSelectedNodeId(id);
    setNodeLabelInput(entry.label);
    setNodeConfigJson(JSON.stringify(entry.defaultConfig ?? {}, null, 2));
  };

  const handleNodeClick = (_evt: React.MouseEvent, node: Node) => {
    setSelectedNodeId(node.id);
    setNodeLabelInput(String(node.data.sfLabel ?? node.id));
    setNodeConfigJson(JSON.stringify(node.data.sfConfig ?? {}, null, 2));
    setTestNodeOutput(null);
  };

  const applyNodeInspectorChanges = () => {
    if (!selectedNodeId) return;
    try {
      const parsed = JSON.parse(nodeConfigJson) as Record<string, unknown>;
      setNodes((nds) =>
        nds.map((n) =>
          n.id === selectedNodeId
            ? {
                ...n,
                data: {
                  ...n.data,
                  sfLabel: nodeLabelInput,
                  sfConfig: parsed,
                  label: `${nodeLabelInput}\n[${String(n.data.sfType ?? "")}]`,
                },
              }
            : n,
        ),
      );
      setStatusMessage({ kind: "ok", text: lang === "vi" ? "Đã cập nhật cấu hình node." : "Node config updated." });
    } catch {
      setStatusMessage({ kind: "err", text: lang === "vi" ? "JSON cấu hình node không hợp lệ." : "Invalid node config JSON." });
    }
  };

  const deleteSelectedNode = () => {
    if (!selectedNodeId) return;
    setNodes((nds) => nds.filter((n) => n.id !== selectedNodeId));
    setEdges((eds) => eds.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId));
    setSelectedNodeId(null);
  };

  const saveWorkflow = async (): Promise<StoredWorkflow | null> => {
    setBusy(true);
    try {
      const payload = serializeCurrentWorkflow();
      const res = await fetch("/api/platform/workflows", {
        method: "POST",
        headers: getHeaders(workspaceId),
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { workflow?: StoredWorkflow; validationErrors?: string[]; error?: string };
      if (!res.ok || !json.workflow) {
        setStatusMessage({ kind: "err", text: json.error || "Save failed" });
        return null;
      }
      setActiveWfId(json.workflow.workflowId);
      setValidationErrors(json.validationErrors ?? []);
      setStatusMessage({
        kind: (json.validationErrors?.length ?? 0) === 0 ? "ok" : "warn",
        text:
          (json.validationErrors?.length ?? 0) === 0
            ? lang === "vi"
              ? `Đã lưu workflow v${json.workflow.version} (hợp lệ).`
              : `Saved workflow v${json.workflow.version} (valid).`
            : lang === "vi"
              ? `Đã lưu nhưng còn ${json.validationErrors?.length} cảnh báo validation.`
              : `Saved with ${json.validationErrors?.length} validation warning(s).`,
      });
      await loadData();
      return json.workflow;
    } finally {
      setBusy(false);
    }
  };

  const validateCurrent = async () => {
    const saved = await saveWorkflow();
    if (!saved) return;
    const res = await fetch(`/api/platform/workflows/${saved.workflowId}/validate`, {
      method: "POST",
      headers: getHeaders(workspaceId),
    });
    const json = (await res.json()) as { valid?: boolean; errors?: string[] };
    setValidationErrors(json.errors ?? []);
    setStatusMessage({
      kind: json.valid ? "ok" : "warn",
      text: json.valid
        ? lang === "vi"
          ? "Workflow hợp lệ 100%, sẵn sàng chạy."
          : "Workflow is valid and ready to run."
        : `${json.errors?.length ?? 0} validation error(s).`,
    });
  };

  const executeCurrent = async () => {
    const saved = await saveWorkflow();
    if (!saved) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/platform/workflows/${saved.workflowId}/execute`, {
        method: "POST",
        headers: getHeaders(workspaceId),
        body: JSON.stringify({
          executionMode,
          triggerPayload: { source: "visual_studio", at: new Date().toISOString() },
        }),
      });
      const json = (await res.json()) as { run?: WorkflowRun; error?: string };
      if (!res.ok) {
        setStatusMessage({ kind: "err", text: json.error || "Execution failed" });
        return;
      }
      setStatusMessage({
        kind: json.run?.status === "completed" ? "ok" : json.run?.status === "waiting_approval" ? "warn" : "err",
        text: `${lang === "vi" ? "Kết quả chạy" : "Run status"}: ${json.run?.status ?? "unknown"} (${json.run?.executionMode ?? executionMode})`,
      });
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const resumeApproval = async (run: WorkflowRun, approved: boolean) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/platform/workflows/${run.workflowId}/execute`, {
        method: "POST",
        headers: getHeaders(workspaceId),
        body: JSON.stringify({
          resumeRunId: run.runId,
          approvalDecision: { approved, approvedBy: "reviewer" },
        }),
      });
      const json = (await res.json()) as { run?: WorkflowRun; error?: string };
      if (!res.ok) {
        setStatusMessage({ kind: "err", text: json.error || "Resume failed" });
        return;
      }
      setStatusMessage({
        kind: approved ? "ok" : "warn",
        text: `${run.runId}: ${json.run?.status ?? "updated"}`,
      });
      await loadData();
    } finally {
      setBusy(false);
    }
  };

  const cancelRun = async (runId: string) => {
    await fetch(`/api/platform/workflows/runs/${runId}/cancel`, {
      method: "POST",
      headers: getHeaders(workspaceId),
    });
    await loadData();
  };

  const testSelectedNode = async () => {
    const target = nodes.find((n) => n.id === selectedNodeId);
    if (!target) return;
    try {
      const config = JSON.parse(nodeConfigJson) as Record<string, unknown>;
      const input = JSON.parse(testInputJson) as Record<string, unknown>;
      const res = await fetch("/api/platform/workflows/test-node", {
        method: "POST",
        headers: getHeaders(workspaceId),
        body: JSON.stringify({
          type: String(target.data.sfType),
          config,
          input,
          executionMode,
        }),
      });
      const json = (await res.json()) as { result?: unknown };
      setTestNodeOutput(JSON.stringify(json.result ?? json, null, 2));
    } catch (err) {
      setTestNodeOutput(err instanceof Error ? err.message : "Test node failed");
    }
  };

  const handleInstantiateTemplate = async (templateId: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/platform/workflows/templates/${templateId}/instantiate`, {
        method: "POST",
        headers: getHeaders(workspaceId),
        body: JSON.stringify({ brandId: "default" }),
      });
      const json = (await res.json()) as { workflow?: StoredWorkflow; error?: string };
      if (!res.ok || !json.workflow) {
        setStatusMessage({ kind: "err", text: json.error || "Instantiate failed" });
        return;
      }
      await loadData();
      loadWorkflowIntoCanvas(json.workflow);
      setSubTab("studio");
      setStatusMessage({
        kind: "ok",
        text: lang === "vi" ? `Đã tạo workflow từ mẫu: ${json.workflow.name}` : `Instantiated template: ${json.workflow.name}`,
      });
    } finally {
      setBusy(false);
    }
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(serializeCurrentWorkflow(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${wfName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "workflow"}.socialflow.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as StoredWorkflow;
        loadWorkflowIntoCanvas({
          ...parsed,
          workflowId: `wf_${Date.now().toString(36)}`,
        });
        setStatusMessage({ kind: "ok", text: lang === "vi" ? "Đã nhập workflow JSON vào canvas." : "Imported workflow JSON." });
      } catch {
        setStatusMessage({ kind: "err", text: lang === "vi" ? "File JSON không hợp lệ." : "Invalid JSON file." });
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const filteredCatalog = useMemo(() => {
    const q = catalogFilter.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter((n) => `${n.type} ${n.label} ${n.category} ${n.description}`.toLowerCase().includes(q));
  }, [catalog, catalogFilter]);

  const categories = useMemo(() => Array.from(new Set(filteredCatalog.map((n) => n.category))), [filteredCatalog]);

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSubTab("studio")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                subTab === "studio" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              {lang === "vi" ? "Canvas Trực Quan" : "Visual Canvas"} ({nodes.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab("templates")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                subTab === "templates" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              {lang === "vi" ? "Mẫu Quy Trình" : "Templates"} ({templates.length})
            </button>
          </div>
          <span className="text-[11px] font-medium px-2 py-1 rounded-md bg-slate-100 text-slate-600">
            n8n compatible: false (Native SocialFlow Engine)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportJson}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>
          <label className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import JSON
            <input type="file" accept=".json,application/json" onChange={importJsonFile} className="hidden" />
          </label>
          <button
            type="button"
            onClick={() => void loadData()}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            title="Refresh"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-2 ${
            statusMessage.kind === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : statusMessage.kind === "warn"
                ? "bg-amber-50 border-amber-200 text-amber-800"
                : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{statusMessage.text}</span>
          <button type="button" onClick={() => setStatusMessage(null)} className="text-[11px] underline">
            {lang === "vi" ? "Đóng" : "Dismiss"}
          </button>
        </div>
      )}

      {subTab === "templates" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {templates.map((tpl) => (
            <div
              key={tpl.templateId}
              className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                    {tpl.category}
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {tpl.nodes.length} nodes · {tpl.triggerType}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{tpl.name}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{tpl.description}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleInstantiateTemplate(tpl.templateId)}
                className="w-full py-2 text-xs font-semibold rounded-xl bg-slate-900 hover:bg-slate-800 text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {lang === "vi" ? "Dùng mẫu này" : "Use Template"}
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Active Workflow Selector & Actions */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center gap-3">
            <select
              value={activeWfId}
              onChange={(e) => {
                const found = workflows.find((w) => w.workflowId === e.target.value);
                if (found) loadWorkflowIntoCanvas(found);
              }}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-900 md:max-w-[220px]"
            >
              <option value="">{lang === "vi" ? "+ Workflow mới" : "+ New workflow"}</option>
              {workflows.map((wf) => (
                <option key={wf.workflowId} value={wf.workflowId}>
                  {wf.name} (v{wf.version})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={wfName}
              onChange={(e) => setWfName(e.target.value)}
              placeholder="Workflow name"
              className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 text-slate-900"
            />
            <select
              value={wfTrigger}
              onChange={(e) => setWfTrigger(e.target.value as "manual" | "schedule" | "webhook")}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 text-slate-900"
            >
              <option value="manual">Manual</option>
              <option value="schedule">Schedule</option>
              <option value="webhook">Webhook (HMAC)</option>
            </select>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveWorkflow()}
                className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                {lang === "vi" ? "Lưu" : "Save"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void validateCurrent()}
                className="px-3 py-2 text-xs font-semibold rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Validate
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void executeCurrent()}
                className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" />
                {lang === "vi" ? `Chạy (${executionMode})` : `Run (${executionMode})`}
              </button>
            </div>
          </div>

          {validationErrors.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900 space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                Validation Warnings ({validationErrors.length})
              </div>
              <ul className="list-disc pl-5 space-y-0.5">
                {validationErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* 3-Pane Visual Studio: Catalog | ReactFlow Canvas | Inspector */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Left: 30-Node Catalog */}
            <div className="xl:col-span-3 bg-white border border-slate-200 rounded-2xl p-3 flex flex-col max-h-[540px]">
              <div className="text-xs font-bold text-slate-900 mb-2">
                {lang === "vi" ? `Thư viện ${catalog.length} Nodes` : `${catalog.length}-Node Library`}
              </div>
              <input
                type="text"
                value={catalogFilter}
                onChange={(e) => setCatalogFilter(e.target.value)}
                placeholder={lang === "vi" ? "Tìm node..." : "Search nodes..."}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 mb-2"
              />
              <div className="overflow-y-auto space-y-3 pr-1 flex-1">
                {categories.map((cat) => (
                  <div key={cat} className="space-y-1">
                    <div className="text-[10px] uppercase tracking-wider font-bold text-slate-400">
                      {cat}
                    </div>
                    {filteredCatalog
                      .filter((n) => n.category === cat)
                      .map((entry) => (
                        <button
                          key={entry.type}
                          type="button"
                          onClick={() => addNodeFromCatalog(entry)}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData("application/socialflow-node", JSON.stringify(entry));
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-800 truncate">{entry.label}</div>
                            <div className="text-[10px] font-mono text-slate-500 truncate">{entry.type}</div>
                          </div>
                          <Plus className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        </button>
                      ))}
                  </div>
                ))}
              </div>
            </div>

            {/* Center: @xyflow/react Canvas */}
            <div
              className="xl:col-span-6 h-[420px] xl:h-[540px] bg-white border border-slate-200 rounded-2xl overflow-hidden"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const raw = e.dataTransfer.getData("application/socialflow-node");
                if (!raw) return;
                try {
                  const entry = JSON.parse(raw) as NodeCatalogEntry;
                  const rect = e.currentTarget.getBoundingClientRect();
                  addNodeFromCatalog(entry, { x: e.clientX - rect.left - 80, y: e.clientY - rect.top - 24 });
                } catch {
                  // ignore invalid drop payload
                }
              }}
            >
              <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onNodeClick={handleNodeClick}
                fitView
              >
                <Controls />
                <MiniMap zoomable pannable />
                <Background variant={BackgroundVariant.Dots} gap={18} size={1} />
              </ReactFlow>
            </div>

            {/* Right: Node Inspector & Safe Expression Tester */}
            <div className="xl:col-span-3 bg-white border border-slate-200 rounded-2xl p-3 flex flex-col gap-3 max-h-[540px] overflow-y-auto">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-slate-900">
                  {lang === "vi" ? "Cấu hình Node" : "Node Inspector"}
                </div>
                {selectedNodeId && (
                  <button
                    type="button"
                    onClick={deleteSelectedNode}
                    className="text-rose-600 hover:text-rose-700 p-1"
                    title="Delete node"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {selectedNodeId ? (
                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="text-[11px] font-medium text-slate-600">Label</label>
                    <input
                      type="text"
                      value={nodeLabelInput}
                      onChange={(e) => setNodeLabelInput(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600">
                      Config JSON (safe expressions: {"{{field}}"})
                    </label>
                    <textarea
                      rows={6}
                      value={nodeConfigJson}
                      onChange={(e) => setNodeConfigJson(e.target.value)}
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono text-[11px]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={applyNodeInspectorChanges}
                    className="w-full py-1.5 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800"
                  >
                    {lang === "vi" ? "Áp dụng thay đổi" : "Apply Changes"}
                  </button>

                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <label className="text-[11px] font-medium text-slate-600">Test Node Input JSON</label>
                    <textarea
                      rows={3}
                      value={testInputJson}
                      onChange={(e) => setTestInputJson(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-200 font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => void testSelectedNode()}
                      className="w-full py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-800 font-semibold hover:bg-blue-100"
                    >
                      Test Node
                    </button>
                    {testNodeOutput && (
                      <pre className="p-2 rounded-lg bg-slate-900 text-emerald-300 text-[10px] overflow-x-auto max-h-40">
                        {testNodeOutput}
                      </pre>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-500 py-8 text-center">
                  {lang === "vi"
                    ? "Chọn một node trên canvas để chỉnh cấu hình JSON hoặc chạy Test Node."
                    : "Select a node on the canvas to configure JSON or test it."}
                </div>
              )}
            </div>
          </div>

          {/* Execution History, Human Approval & Dead-Letter Queue */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {lang === "vi" ? "Lịch sử thực thi & Hàng đợi DLQ" : "Execution History & DLQ"} ({runs.length})
              </h3>
              <span className="text-[11px] text-slate-500">
                DLQ: {runs.filter((r) => r.status === "dead_letter").length}
              </span>
            </div>
            {runs.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">
                {lang === "vi" ? "Chưa có lượt chạy nào trong workspace này." : "No execution runs yet."}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {runs.slice(0, 10).map((run) => (
                  <div key={run.runId} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-mono font-semibold text-slate-900 truncate">
                        {run.runId} ·{" "}
                        <span
                          className={
                            run.status === "completed"
                              ? "text-emerald-700"
                              : run.status === "waiting_approval"
                                ? "text-amber-700"
                                : "text-rose-700"
                          }
                        >
                          {run.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {run.executionMode} · {run.stepLogs?.length ?? 0} step(s)
                        {run.errorMessage ? ` · ${run.errorMessage}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {run.status === "waiting_approval" && (
                        <>
                          <button
                            type="button"
                            onClick={() => void resumeApproval(run, true)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void resumeApproval(run, false)}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3 h-3" />
                            Reject
                          </button>
                        </>
                      )}
                      {(run.status === "queued" || run.status === "waiting_approval" || run.status === "running" || run.status === "retrying") && (
                        <button
                          type="button"
                          onClick={() => void cancelRun(run.runId)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
