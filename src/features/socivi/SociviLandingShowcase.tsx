/**
 * SOCIVI V2.0 — Public Landing Showcase Component (Flat, No Gradients).
 * Colors: Primary #101C35 | Accent #2DD4BF | AI #6366F1 | Light #F8FAFC.
 * Zero fake testimonials, invented customer counts, or unsupported competitor claims.
 */
import React from "react";
import { Bot, CheckCircle2, Layers, ShieldCheck, Sparkles, Upload, Workflow, Send } from "lucide-react";
import { SociviLogo } from "../../components/SociviLogo";
import { SOCIVI_BRAND } from "../../config/brand";

export function SociviLandingShowcase({
  lang = "vi",
  onLaunchOs,
}: {
  lang?: "vi" | "en";
  onLaunchOs?: () => void;
}) {
  const pillars = [
    {
      icon: Upload,
      title: "Magic Upload & .socivi.zip",
      desc:
        lang === "vi"
          ? "Nhập XLSX, CSV, DOCX, TXT, Markdown, JSON, ZIP. Bảo vệ chống ZIP bomb, path traversal, trùng ngữ nghĩa và tự ghép 3 ảnh/mã bài."
          : "Ingest XLSX, CSV, DOCX, TXT, Markdown, JSON, and portable .socivi.zip packages with ZIP-bomb guards and 3-image code matching.",
    },
    {
      icon: Send,
      title: "SOCIVI OnePost",
      desc:
        lang === "vi"
          ? "Đăng & lên lịch đa kênh với 11 adapter chính thức/mở rộng, tách bạch DEMO, SANDBOX và LIVE."
          : "Unified multi-channel composer with 11 provider adapters and strict DEMO, SANDBOX, and LIVE separation.",
    },
    {
      icon: Workflow,
      title: "Flow Studio (3 Modes)",
      desc:
        lang === "vi"
          ? "Simple, Visual (@xyflow/react) và AI Mode song ngữ VI/EN với 30 node lõi, 30 template, zero eval()."
          : "Simple, Visual (@xyflow/react), and bilingual AI Mode with 30 core nodes, 30 templates, and zero eval().",
    },
    {
      icon: Bot,
      title: "AI Agent Team & Brand Brain",
      desc:
        lang === "vi"
          ? "8 AI Agent có giới hạn quyền hạn, ngân sách & cổng duyệt con người — không tự ý đăng hay chi tiêu."
          : "8 scoped AI agents with budgets and mandatory human approval policies grounded in isolated Brand Brain rules.",
    },
  ];

  const faqs = [
    {
      q: lang === "vi" ? "SOCIVI có tự động đăng bài thật khi đang ở DEMO?" : "Does SOCIVI publish live posts in DEMO mode?",
      a:
        lang === "vi"
          ? "Không. Mọi thao tác trong DEMO chỉ mô phỏng và trả trạng thái simulated. Chế độ LIVE yêu cầu token chính thức."
          : "No. DEMO actions always return simulated status. LIVE publishing requires verified official provider credentials.",
    },
    {
      q: lang === "vi" ? "Gói campaign.socivi.zip có chứa mật khẩu hay API key?" : "Do exported .socivi.zip packages contain secrets?",
      a:
        lang === "vi"
          ? "Không. Bộ xuất tự động loại bỏ toàn bộ token/key/secret và gắn mã băm SHA-256 cho từng tệp."
          : "Never. Export strips secret/token/key fields recursively and includes SHA-256 checksums in manifest.json.",
    },
    {
      q: lang === "vi" ? "Hệ thống đã sẵn sàng tính phí thương mại chưa?" : "Is paid SaaS billing automatically active?",
      a:
        lang === "vi"
          ? "Chưa. Các gói Growth/Agency/Enterprise đã được thiết kế cấu trúc quota nhưng đang khóa (feature-gated) cho pilot nội bộ."
          : "No. Commercial plans and quotas are defined as blueprints and remain feature-gated during the internal pilot.",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Flat Hero — #101C35 */}
      <div className="bg-[#101C35] text-white rounded-2xl p-6 sm:p-10 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SociviLogo inverted size={36} />
          <span className="px-2.5 py-1 rounded-md bg-[#2DD4BF] text-[#101C35] text-[11px] font-bold font-mono">
            v{SOCIVI_BRAND.version}
          </span>
        </div>
        <div className="max-w-3xl space-y-3">
          <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            {SOCIVI_BRAND.statement}
          </h2>
          <p className="text-sm sm:text-base text-slate-300">
            {lang === "vi" ? SOCIVI_BRAND.taglineVi : SOCIVI_BRAND.taglineEn}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {onLaunchOs && (
            <button
              type="button"
              onClick={onLaunchOs}
              className="px-5 py-2.5 rounded-xl bg-[#2DD4BF] hover:bg-[#14B8A6] text-[#101C35] text-xs sm:text-sm font-bold transition-colors"
            >
              {lang === "vi" ? "Mở SOCIVI OS" : "Launch SOCIVI OS"}
            </button>
          )}
          <span className="px-4 py-2.5 rounded-xl border border-white/20 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#2DD4BF]" />
            Vercel-First · Internal Pilot RC
          </span>
        </div>
      </div>

      {/* Core Modules Grid (flat bordered cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {pillars.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#101C35] text-[#2DD4BF] inline-flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-[#101C35]">{item.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          );
        })}
      </div>

      {/* Pricing Blueprint Preview */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#6366F1]" />
          <h3 className="text-base font-bold text-[#101C35]">
            {lang === "vi" ? "Lộ trình gói SaaS (Feature-gated)" : "Commercial Plan Blueprints (Feature-gated)"}
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            { name: "Internal Pilot", badge: "ACTIVE", note: "2 brands · 6 accounts · 150 posts/mo" },
            { name: "Growth", badge: "PREPARED", note: "5 brands · 20 accounts · 1,000 posts/mo" },
            { name: "Agency", badge: "PREPARED", note: "25 brands · 100 accounts · 10k posts/mo" },
            { name: "Enterprise", badge: "PREPARED", note: "Custom quotas · White-label · SLA" },
          ].map((p) => (
            <div key={p.name} className="p-4 rounded-xl border border-slate-200 bg-[#F8FAFC] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#101C35]">{p.name}</span>
                <span
                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                    p.badge === "ACTIVE" ? "bg-[#2DD4BF] text-[#101C35]" : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {p.badge}
                </span>
              </div>
              <div className="text-[11px] text-slate-600">{p.note}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Honest FAQ */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#6366F1]" />
          <h3 className="text-base font-bold text-[#101C35]">FAQ</h3>
        </div>
        <div className="divide-y divide-slate-100 text-xs">
          {faqs.map((f) => (
            <div key={f.q} className="py-3 space-y-1">
              <div className="font-bold text-[#101C35] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#2DD4BF] shrink-0" />
                {f.q}
              </div>
              <p className="text-slate-600 pl-5">{f.a}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
