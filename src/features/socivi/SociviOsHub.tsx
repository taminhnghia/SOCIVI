/**
 * SOCIVI V2.0 — Unified 16-Section AI Social Automation OS Shell.
 * Design: Flat, modern, premium, accessible, NO gradients.
 * Colors: Primary #101C35 | Accent #2DD4BF | AI #6366F1 | Light #F8FAFC.
 */
import React, { Suspense, lazy, useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Bot,
  CalendarDays,
  CheckCircle2,
  Coffee,
  Database,
  Download,
  Home,
  Image,
  Inbox,
  Layers,
  Palette,
  Send,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Upload,
  Wand2,
  Workflow,
} from "lucide-react";
import { SociviLogo } from "../../components/SociviLogo";
import { SOCIVI_BRAND } from "../../config/brand";
import { BulkImportCenter } from "../platform/BulkImportCenter";
import { ContentMasterData, type PlatformContentItem } from "../platform/ContentMasterData";
import { MediaLibraryView } from "../platform/MediaLibraryView";
import { BrandCenterFactory } from "../platform/BrandCenterFactory";
import { EcosystemIntegrationsView } from "../platform/EcosystemIntegrationsView";
import { SociviLandingShowcase } from "./SociviLandingShowcase";

const VisualWorkflowStudio = lazy(() =>
  import("../platform/VisualWorkflowStudio").then((m) => ({ default: m.VisualWorkflowStudio })),
);
const V13GrowthHubView = lazy(() =>
  import("../dashboard/V13GrowthHubView").then((m) => ({ default: m.V13GrowthHubView })),
);

type SociviSection =
  | "overview"
  | "magic-upload"
  | "publish"
  | "calendar"
  | "content"
  | "ai-studio"
  | "media"
  | "workflows"
  | "ai-agents"
  | "templates"
  | "inbox"
  | "commerce"
  | "analytics"
  | "integrations"
  | "brand"
  | "settings";

interface SociviAgent {
  agentId: string;
  name: string;
  roleVi: string;
  roleEn: string;
  allowedTools: string[];
  monthlyBudgetUsd: number;
  requiresHumanApprovalFor: string[];
  enabled: boolean;
}

interface UniversalAdapter {
  id: string;
  name: string;
  category: string;
  status: string;
  authType: string;
}

const NAV_ITEMS: Array<{
  id: SociviSection;
  vi: string;
  en: string;
  icon: React.ComponentType<{ className?: string }>;
  simple?: boolean;
}> = [
  { id: "overview", vi: "Tổng quan", en: "Overview", icon: Home, simple: true },
  { id: "magic-upload", vi: "Magic Upload", en: "Magic Upload", icon: Upload, simple: true },
  { id: "publish", vi: "OnePost", en: "Publish", icon: Send, simple: true },
  { id: "calendar", vi: "Lịch nội dung", en: "Calendar", icon: CalendarDays, simple: true },
  { id: "content", vi: "Master Data", en: "Content", icon: Database, simple: true },
  { id: "ai-studio", vi: "AI Studio", en: "AI Studio", icon: Wand2, simple: true },
  { id: "media", vi: "Media", en: "Media", icon: Image, simple: false },
  { id: "workflows", vi: "Flow Studio", en: "Workflows", icon: Workflow, simple: false },
  { id: "ai-agents", vi: "AI Agents", en: "AI Agents", icon: Bot, simple: false },
  { id: "templates", vi: "Templates", en: "Templates", icon: Sparkles, simple: true },
  { id: "inbox", vi: "Hộp thư", en: "Inbox", icon: Inbox, simple: true },
  { id: "commerce", vi: "Commerce", en: "Commerce", icon: ShoppingBag, simple: false },
  { id: "analytics", vi: "Phân tích", en: "Analytics", icon: BarChart3, simple: false },
  { id: "integrations", vi: "Universal Connect", en: "Integrations", icon: Layers, simple: false },
  { id: "brand", vi: "Brand Brain", en: "Brand Center", icon: Palette, simple: true },
  { id: "settings", vi: "Cài đặt", en: "Settings", icon: Settings, simple: true },
];

export function SociviOsHub({ lang = "vi" }: { lang?: "vi" | "en" }) {
  const [section, setSection] = useState<SociviSection>("overview");
  const [uxMode, setUxMode] = useState<"simple" | "advanced">("advanced");
  const [workspaceId, setWorkspaceId] = useState("roar-coffee-pilot");
  const [showShowcase, setShowShowcase] = useState(false);

  const [info, setInfo] = useState<{ executionMode?: string; timezone?: string; store?: { backend?: string } } | null>(null);
  const [contentItems, setContentItems] = useState<PlatformContentItem[]>([]);
  const [agents, setAgents] = useState<SociviAgent[]>([]);
  const [adapters, setAdapters] = useState<UniversalAdapter[]>([]);
  const [ecosystemContracts, setEcosystemContracts] = useState<Array<{ systemKey: string; displayName: string; domain: string; status: string }>>([]);
  const [plans, setPlans] = useState<Array<{ planId: string; name: string; active: boolean }>>([]);

  // Interactive AI Flow Mode & Campaign Autopilot & Brand Compliance state
  const [aiFlowPrompt, setAiFlowPrompt] = useState("Tự động đọc Excel, kiểm tra trùng, dịch song ngữ và chờ duyệt trước khi đăng");
  const [aiFlowMsg, setAiFlowMsg] = useState<string | null>(null);
  const [complianceInput, setComplianceInput] = useState("Cà phê rang mộc nguyên bản chuẩn gu mỗi sáng #ROARCoffee");
  const [complianceResult, setComplianceResult] = useState<{ compliant: boolean; score: number; flaggedWords: string[]; recommendations: string[] } | null>(null);
  const [autopilotResult, setAutopilotResult] = useState<{ strategySummary: string; plannedTotalPosts: number; previewReturned: number } | null>(null);
  const [pkgMsg, setPkgMsg] = useState<string | null>(null);

  const headers = { "x-workspace-id": workspaceId };

  const loadAll = useCallback(async () => {
    const [infoRes, cntRes, agRes, ucRes, ecoRes, plRes] = await Promise.all([
      fetch("/api/socivi/info", { headers: { "x-workspace-id": workspaceId } }),
      fetch("/api/socivi/content", { headers: { "x-workspace-id": workspaceId } }),
      fetch("/api/socivi/agents"),
      fetch("/api/socivi/universal-connect"),
      fetch("/api/socivi/ecosystem-contracts"),
      fetch("/api/socivi/plans"),
    ]);
    setInfo((await infoRes.json()) as { executionMode?: string; timezone?: string; store?: { backend?: string } });
    const cntJson = (await cntRes.json()) as { items?: PlatformContentItem[] };
    setContentItems(cntJson.items ?? []);
    setAgents(((await agRes.json()) as { agents?: SociviAgent[] }).agents ?? []);
    setAdapters(((await ucRes.json()) as { adapters?: UniversalAdapter[] }).adapters ?? []);
    setEcosystemContracts(((await ecoRes.json()) as { contracts?: typeof ecosystemContracts }).contracts ?? []);
    setPlans(((await plRes.json()) as { plans?: typeof plans }).plans ?? []);
  }, [workspaceId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleExportSociviZip = async () => {
    setPkgMsg(null);
    const res = await fetch("/api/socivi/packages/export", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({}),
    });
    const json = (await res.json()) as { fileName?: string; base64Zip?: string; manifest?: { counts?: { contentItems?: number } } };
    if (json.base64Zip && json.fileName) {
      const bin = atob(json.base64Zip);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
      const blob = new Blob([bytes], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = json.fileName;
      a.click();
      URL.revokeObjectURL(url);
      setPkgMsg(`${lang === "vi" ? "Đã xuất gói" : "Exported"} ${json.fileName} (${json.manifest?.counts?.contentItems ?? 0} items, secretsIncluded: false)`);
    }
  };

  const handleImportSociviZip = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = String(reader.result || "");
      const base64Zip = raw.includes(",") ? raw.split(",")[1] : raw;
      const res = await fetch("/api/socivi/packages/import", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ base64Zip }),
      });
      const json = (await res.json()) as { importedItems?: number; skippedDuplicates?: number; error?: string };
      if (res.ok) {
        setPkgMsg(`${lang === "vi" ? "Đã nhập gói .socivi.zip" : "Imported .socivi.zip"}: ${json.importedItems ?? 0} imported, ${json.skippedDuplicates ?? 0} skipped`);
        await loadAll();
      } else {
        setPkgMsg(json.error || "Package import failed");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleGenerateAiFlow = async () => {
    const res = await fetch("/api/socivi/workflows/ai-generate", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ prompt: aiFlowPrompt, saveAsDraft: true }),
    });
    const json = (await res.json()) as { explanationVi?: string; explanationEn?: string; workflow?: { workflowId?: string; nodes?: unknown[] } };
    setAiFlowMsg(lang === "vi" ? json.explanationVi || "Đã tạo workflow nháp." : json.explanationEn || "Draft workflow created.");
  };

  const handleBrandCheck = async () => {
    const res = await fetch("/api/socivi/brand-brain/check", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({ text: complianceInput }),
    });
    setComplianceResult((await res.json()) as typeof complianceResult);
  };

  const handleRunAutopilot = async () => {
    const res = await fetch("/api/socivi/campaigns/autopilot", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify({
        brandName: workspaceId === "roar-coffee-pilot" ? "ROAR Coffee" : "SOCIVI Brand",
        product: "Specialty Coffee Series",
        objective: "Tăng nhận diện & lead B2B",
        durationDays: 14,
        postsPerDay: 2,
      }),
    });
    setAutopilotResult((await res.json()) as typeof autopilotResult);
  };

  const seedRoar = async () => {
    await fetch("/api/socivi/pilot/roar/seed", { method: "POST" });
    setWorkspaceId("roar-coffee-pilot");
    await loadAll();
  };

  const executionMode = (info?.executionMode as "DEMO" | "SANDBOX" | "LIVE") || "DEMO";
  const visibleNav = uxMode === "simple" ? NAV_ITEMS.filter((n) => n.simple) : NAV_ITEMS;

  if (showShowcase) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setShowShowcase(false)}
          className="px-3.5 py-1.5 rounded-lg bg-[#101C35] text-white text-xs font-semibold"
        >
          ← {lang === "vi" ? "Quay lại SOCIVI OS" : "Back to SOCIVI OS"}
        </button>
        <SociviLandingShowcase lang={lang} onLaunchOs={() => setShowShowcase(false)} />
      </div>
    );
  }

  return (
    <div className="space-y-4 bg-[#F8FAFC] p-2 sm:p-3 rounded-2xl border border-slate-200">
      {/* Flat Top Navigation Shell (#101C35) */}
      <div className="bg-[#101C35] text-white rounded-2xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <SociviLogo inverted size={32} />
            <span className="px-2 py-0.5 rounded bg-[#2DD4BF] text-[#101C35] font-mono text-[10px] font-bold">
              v{SOCIVI_BRAND.version}
            </span>
            <span className="px-2 py-0.5 rounded bg-[#6366F1] text-white font-mono text-[10px] font-bold">
              {executionMode}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={workspaceId}
              onChange={(e) => setWorkspaceId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/20 text-white font-semibold"
            >
              <option value="roar-coffee-pilot">WS: roar-coffee-pilot (DEMO)</option>
              <option value="default">WS: default</option>
            </select>

            <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-white/20">
              {(["simple", "advanced"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setUxMode(mode)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold capitalize ${
                    uxMode === mode ? "bg-[#2DD4BF] text-[#101C35]" : "text-slate-300"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowShowcase(true)}
              className="px-3 py-1.5 rounded-lg border border-white/25 text-white hover:bg-white/10 font-semibold"
            >
              {lang === "vi" ? "Trang giới thiệu" : "Showcase"}
            </button>
          </div>
        </div>

        {/* 16-Section Flat Navigation Strip */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  active ? "bg-[#2DD4BF] text-[#101C35]" : "text-slate-200 hover:bg-white/10"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{lang === "vi" ? item.vi : item.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION: Overview */}
      {section === "overview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: lang === "vi" ? "Nội dung Master" : "Master Content", val: contentItems.length },
              { label: lang === "vi" ? "AI Agents" : "AI Agents", val: agents.length },
              { label: "Universal Connect", val: adapters.length },
              { label: lang === "vi" ? "Hệ sinh thái" : "Ecosystem Contracts", val: ecosystemContracts.length },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-xs text-slate-500">{k.label}</div>
                <div className="text-2xl font-extrabold font-mono text-[#101C35] mt-1">{k.val}</div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#101C35]">
                ROAR Coffee Pilot V2.0 (9 Series · 3-Image Packages · 2 Posts/Day)
              </h3>
              <p className="text-xs text-slate-600">
                {lang === "vi"
                  ? "Khơi bản lĩnh. Đậm chất riêng. Dữ liệu cô lập trong workspace DEMO, không đăng thật."
                  : "Igniting Courage. Defining Character. Strictly isolated DEMO workspace."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void seedRoar()}
              className="px-4 py-2 rounded-xl bg-[#101C35] text-[#2DD4BF] text-xs font-bold inline-flex items-center gap-1.5 self-start md:self-center"
            >
              <Coffee className="w-4 h-4" />
              {lang === "vi" ? "Đồng bộ ROAR Pilot V2.0" : "Seed ROAR Pilot V2.0"}
            </button>
          </div>
        </div>
      )}

      {/* SECTION: Magic Upload & .socivi.zip Content Package */}
      {section === "magic-upload" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#101C35]">
                Portable Content Package (`campaign.socivi.zip`)
              </h3>
              <p className="text-xs text-slate-500">
                Schema v2.0 · SHA-256 Checksums · Zero Secrets Exported · ZIP-Bomb & Path-Traversal Guarded
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleExportSociviZip()}
                className="px-3 py-2 rounded-xl bg-[#101C35] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#2DD4BF]" />
                Export .socivi.zip
              </button>
              <label className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-[#101C35] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Import .socivi.zip
                <input type="file" accept=".zip" onChange={handleImportSociviZip} className="hidden" />
              </label>
            </div>
          </div>
          {pkgMsg && (
            <div className="px-4 py-2.5 rounded-xl bg-white border border-[#2DD4BF] text-xs font-medium text-[#101C35]">
              {pkgMsg}
            </div>
          )}
          <BulkImportCenter workspaceId={workspaceId} lang={lang} onImported={() => void loadAll()} />
        </div>
      )}

      {/* SECTION: AI Studio (Flow AI Mode + Campaign Autopilot + Brand Brain Check) */}
      {section === "ai-studio" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#101C35] inline-flex items-center gap-2">
              <Workflow className="w-4 h-4 text-[#6366F1]" />
              Flow Studio — AI Mode (VI/EN)
            </h3>
            <textarea
              rows={3}
              value={aiFlowPrompt}
              onChange={(e) => setAiFlowPrompt(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 bg-[#F8FAFC]"
            />
            <button
              type="button"
              onClick={() => void handleGenerateAiFlow()}
              className="px-4 py-2 rounded-xl bg-[#6366F1] text-white font-semibold"
            >
              {lang === "vi" ? "Tạo Workflow nháp (Cần duyệt)" : "Generate Draft Workflow"}
            </button>
            {aiFlowMsg && <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-slate-200 text-slate-700">{aiFlowMsg}</div>}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#101C35] inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#2DD4BF]" />
              Brand Brain Compliance Check
            </h3>
            <textarea
              rows={3}
              value={complianceInput}
              onChange={(e) => setComplianceInput(e.target.value)}
              className="w-full p-3 rounded-xl border border-slate-200 bg-[#F8FAFC]"
            />
            <button
              type="button"
              onClick={() => void handleBrandCheck()}
              className="px-4 py-2 rounded-xl bg-[#101C35] text-white font-semibold"
            >
              {lang === "vi" ? "Kiểm tra chuẩn thương hiệu" : "Check Compliance"}
            </button>
            {complianceResult && (
              <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1">
                <div className="font-bold">
                  Score: {complianceResult.score}/100 · {complianceResult.compliant ? "PASS" : "FLAGGED"}
                </div>
                {complianceResult.flaggedWords.length > 0 && (
                  <div className="text-rose-700">Flagged: {complianceResult.flaggedWords.join(", ")}</div>
                )}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#101C35]">Campaign Autopilot Planner (14 Days · 2 Posts/Day)</h3>
              <button
                type="button"
                onClick={() => void handleRunAutopilot()}
                className="px-4 py-2 rounded-xl bg-[#2DD4BF] text-[#101C35] font-bold"
              >
                {lang === "vi" ? "Lập kế hoạch chiến dịch" : "Generate Campaign Plan"}
              </button>
            </div>
            {autopilotResult && (
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200">
                <div className="font-semibold text-[#101C35]">{autopilotResult.strategySummary}</div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Total Planned: {autopilotResult.plannedTotalPosts} posts (Preview: {autopilotResult.previewReturned}) · Human Approval Required
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION: AI Agents (8 Scoped Agents) */}
      {section === "ai-agents" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
          {agents.map((ag) => (
            <div key={ag.agentId} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#101C35]">{ag.name}</span>
                <span className="px-1.5 py-0.5 rounded bg-[#6366F1] text-white font-mono text-[10px]">
                  ${ag.monthlyBudgetUsd}/mo
                </span>
              </div>
              <p className="text-[11px] text-slate-600">{lang === "vi" ? ag.roleVi : ag.roleEn}</p>
              <div className="text-[10px] font-mono text-slate-500">
                Tools: {ag.allowedTools.join(", ")}
              </div>
              <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-50 px-2 py-1 rounded">
                <CheckCircle2 className="w-3 h-3" />
                Approval: {ag.requiresHumanApprovalFor.join(", ")}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SECTION: Content / Calendar */}
      {(section === "content" || section === "calendar") && (
        <ContentMasterData
          workspaceId={workspaceId}
          items={contentItems}
          lang={lang}
          initialView={section === "calendar" ? "calendar" : "table"}
          onRefresh={() => void loadAll()}
        />
      )}

      {section === "media" && <MediaLibraryView workspaceId={workspaceId} lang={lang} />}

      {(section === "workflows" || section === "templates") && (
        <Suspense fallback={<div className="p-6 text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">Loading SOCIVI Flow Studio...</div>}>
          <VisualWorkflowStudio
            workspaceId={workspaceId}
            executionMode={executionMode}
            lang={lang}
            initialTab={section === "templates" ? "templates" : "studio"}
          />
        </Suspense>
      )}

      {(section === "publish" || section === "inbox" || section === "commerce" || section === "analytics") && (
        <Suspense fallback={<div className="p-6 text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">Loading Growth Hub...</div>}>
          <V13GrowthHubView workspaceId={workspaceId} />
        </Suspense>
      )}

      {section === "integrations" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#101C35]">
              Universal Connect ({adapters.length} Adapters — SSRF Guarded)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-xs">
              {adapters.map((a) => (
                <div key={a.id} className="p-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC]">
                  <div className="font-semibold text-[#101C35] truncate">{a.name}</div>
                  <div className="text-[10px] font-mono text-slate-500 truncate">{a.status}</div>
                </div>
              ))}
            </div>
          </div>
          <EcosystemIntegrationsView workspaceId={workspaceId} lang={lang} />
        </div>
      )}

      {section === "brand" && (
        <BrandCenterFactory workspaceId={workspaceId} lang={lang} onSavedContent={() => void loadAll()} />
      )}

      {section === "settings" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#101C35]">SOCIVI V2.0 Diagnostics</h3>
            <div>Brand: <span className="font-bold">{SOCIVI_BRAND.productName}</span></div>
            <div>Version: <span className="font-mono font-bold">{SOCIVI_BRAND.version}</span></div>
            <div>Workspace: <span className="font-mono">{workspaceId}</span></div>
            <div>Timezone: <span className="font-mono">{info?.timezone || SOCIVI_BRAND.defaultTimezone}</span></div>
            <div>Store Backend: <span className="font-mono">{info?.store?.backend || "loading..."}</span></div>
            <div>Execution Mode: <span className="font-mono font-bold">{executionMode}</span></div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
            <h3 className="text-sm font-bold text-[#101C35]">Commercial Plans (Billing Disabled)</h3>
            {plans.map((p) => (
              <div key={p.planId} className="flex items-center justify-between p-2 rounded-lg border border-slate-100">
                <span className="font-semibold text-[#101C35]">{p.name}</span>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                  {p.active ? "ACTIVE" : "FEATURE-GATED"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
