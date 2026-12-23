/**
 * SOCIVI V2.4.0-rc.1 — Platform Showcase & Operational Intro Page.
 * Flat design, ZERO gradients, ZERO static pills/chips.
 * Colors: Navy #101C35 | Teal #2DD4BF | Indigo #6366F1 | Light #F8FAFC.
 * Honest disclosures only — no fake testimonials, invented customer counts, or unsupported claims.
 */
import React from "react";
import { ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { SociviLogo } from "../../components/SociviLogo";
import { SOCIVI_BRAND } from "../../config/brand";

interface Props {
  lang?: "vi" | "en";
  onLaunchOs?: () => void;
}

export function SociviLandingShowcase({ lang = "vi", onLaunchOs }: Props) {
  const modules = [
    {
      num: "01.",
      span: "lg:col-span-2",
      titleVi: "Trung tâm Nội dung Đa thương hiệu",
      titleEn: "Unified Multi-Brand Content Hub",
      descVi:
        "Quản lý vòng đời nội dung từ ý tưởng đến xuất bản theo mã bài (CJ, J, RWM, NX...), cô lập hoàn toàn theo từng workspace và thương hiệu. Hỗ trợ 6 chế độ xem gồm bảng, lịch, kanban và kiểm duyệt chi tiết.",
      descEn:
        "Track every post from draft to publishing by content code (CJ, J, RWM, NX...), strictly isolated by workspace and brand across table, calendar, kanban, and detail views.",
      metaVi: "Hỗ trợ đa ngôn ngữ VI/EN · Tách biệt phiên bản nội dung",
      metaEn: "Bilingual VI/EN · Versioned content history",
    },
    {
      num: "02.",
      span: "lg:col-span-1",
      titleVi: "Smart Content Factory & Magic Upload 3.0",
      titleEn: "Smart Content Factory & Magic Upload 3.0",
      descVi:
        "Nhập lô XLSX, CSV, JSON, DOCX, Markdown và gói .socivi.zip với 4 chính sách rõ ràng (merge, update, skip, create_new), kiểm tra dry-run trước khi ghi và hoàn tác theo lô.",
      descEn:
        "Batch-ingest XLSX, CSV, JSON, DOCX, Markdown, and .socivi.zip with explicit merge/update/skip/create_new policies, dry-run validation, and batch rollback.",
      metaVi: "Tối đa 50 dòng/lượt · Chống trùng mã bài",
      metaEn: "Bounded 50-row batches · Duplicate-safe",
    },
    {
      num: "03.",
      span: "lg:col-span-1",
      titleVi: "Đăng thủ công & OnePost 3.0",
      titleEn: "Manual Publishing Workbench & OnePost 3.0",
      descVi:
        "Khi chưa nối API trả phí hoặc token kênh, người vận hành sao chép caption, tải gói TXT và xác nhận URL riêng từng kênh ở trạng thái MANUAL_REPORTED — không bao giờ giả lập PROVIDER_VERIFIED.",
      descEn:
        "When live provider tokens are not configured, copy captions, export TXT packages, and confirm URLs per channel as MANUAL_REPORTED — never falsifying PROVIDER_VERIFIED.",
      metaVi: "Tách trạng thái từng kênh · Chặn xác nhận trùng",
      metaEn: "Destination-scoped state · Duplicate guard",
    },
    {
      num: "04.",
      span: "lg:col-span-2",
      titleVi: "Trung tâm Phê duyệt Maker-Checker",
      titleEn: "Centralized Approval Center (Maker-Checker)",
      descVi:
        "Tách biệt người gửi và người duyệt theo chính sách maker-checker, tự động yêu cầu duyệt lại nếu phiên bản bài viết thay đổi, lưu nhận xét lịch sử và duyệt hàng loạt có báo cáo thành công từng phần.",
      descEn:
        "Enforces maker-checker separation between creator and reviewer, triggers reapproval automatically on content version drift, keeps comments, and reports partial bulk outcomes.",
      metaVi: "Bảo vệ lịch sử kiểm duyệt · Không bỏ qua quyền server",
      metaEn: "Audit-ready history · Server-verified permissions",
    },
    {
      num: "05.",
      span: "lg:col-span-2",
      titleVi: "Tự động hóa & Vai trò AI có kiểm soát",
      titleEn: "Automation & Governed AI Roles",
      descVi:
        "Flow Studio hỗ trợ Simple (WHEN → CONDITION → ACTION), Visual (@xyflow/react) và AI Mode song ngữ cùng danh mục vai trò AI có giới hạn quyền, không tự ý gọi API trả phí hay tự đăng bài thật.",
      descEn:
        "Flow Studio pairs Simple, Visual (@xyflow/react), and bilingual AI Mode with strictly scoped AI roles that never invoke paid APIs or auto-publish live content.",
      metaVi: "Rule-based Copilot sẵn sàng · Zero eval()",
      metaEn: "Local rule-based copilot · Zero eval()",
    },
    {
      num: "06.",
      span: "lg:col-span-1",
      titleVi: "15 Thương hiệu Mẫu Hệ sinh thái TIM",
      titleEn: "15 TIM Ecosystem Pilot Templates",
      descVi:
        "Bao gồm ROAR Coffee, NEXO ERP, NEXO One, VinaOffice, NTrip, NESTRA, BizBox, VietSource, Vista24, Học Hành, ViecAI, iMix... Tất cả giữ nguyên chế độ DEMO_ONLY / CONFIGURATION_REQUIRED cho tới khi cấu hình thật.",
      descEn:
        "Pre-modeled templates for ROAR Coffee, NEXO ERP, NEXO One, VinaOffice, NTrip, NESTRA, BizBox, VietSource, Vista24, Hoc Hanh, ViecAI, iMix, and more — honestly set to DEMO_ONLY / CONFIGURATION_REQUIRED.",
      metaVi: "Sẵn sàng mở rộng · Cô lập workspace",
      metaEn: "Workspace-isolated · Ready for pilot",
    },
  ];

  const pipeline = [
    { step: "01", code: "INGEST", vi: "Nhập XLSX / CSV / ZIP", en: "Ingest XLSX / CSV / ZIP" },
    { step: "02", code: "CLASSIFY", vi: "Nhận diện chuỗi & kênh", en: "Classify series & channel" },
    { step: "03", code: "MATCH ASSETS", vi: "Ghép ảnh theo mã bài", en: "Match assets by code" },
    { step: "04", code: "VALIDATE", vi: "Dry-run & chống trùng", en: "Dry-run & dedupe check" },
    { step: "05", code: "APPROVE", vi: "Kiểm duyệt Maker-Checker", en: "Maker-checker approval" },
    { step: "06", code: "PUBLISH", vi: "Lên lịch / Đăng thủ công", en: "Schedule / Manual publish" },
  ];

  const modes = [
    {
      mode: "DEMO",
      purposeVi: "Trải nghiệm toàn bộ luồng vận hành với dữ liệu mẫu cô lập.",
      purposeEn: "Explore end-to-end workflows inside isolated demo workspaces.",
      livePost: lang === "vi" ? "Không" : "No",
      billing: lang === "vi" ? "Tắt (false)" : "Off (false)",
    },
    {
      mode: "MANUAL",
      purposeVi: "Xuất gói TXT, copy caption và xác nhận URL bài đã đăng tay.",
      purposeEn: "Export TXT packages, copy captions, and log published URLs manually.",
      livePost: lang === "vi" ? "Người dùng tự đăng" : "Human operator",
      billing: lang === "vi" ? "Tắt (false)" : "Off (false)",
    },
    {
      mode: "CONFIGURATION_REQUIRED",
      purposeVi: "Trạng thái mặc định của tích hợp ngoài khi chưa có khóa chính thức.",
      purposeEn: "Honest default for external integrations lacking official credentials.",
      livePost: lang === "vi" ? "Bị chặn" : "Blocked",
      billing: lang === "vi" ? "Tắt (false)" : "Off (false)",
    },
    {
      mode: "LIVE",
      purposeVi: "Chỉ mở khi đã xác thực quyền, kho lưu trữ bền vững và token chính thức.",
      purposeEn: "Unlocked only with verified RBAC, durable storage, and official tokens.",
      livePost: lang === "vi" ? "Qua cổng duyệt" : "Approval-gated",
      billing: lang === "vi" ? "Theo cấu hình" : "Explicit opt-in",
    },
  ];

  const faqs = [
    {
      q: lang === "vi" ? "SOCIVI có tự động đăng bài thật khi ở chế độ DEMO?" : "Does SOCIVI publish live posts while in DEMO mode?",
      a:
        lang === "vi"
          ? "Không. Mọi thao tác trong DEMO chỉ trả kết quả mô phỏng. Đăng thủ công ghi nhận MANUAL_REPORTED, còn LIVE yêu cầu xác thực quyền và kết nối chính thức."
          : "No. DEMO actions only simulate outcomes. Manual confirmation logs MANUAL_REPORTED, and LIVE requires verified authorization plus official credentials.",
    },
    {
      q: lang === "vi" ? "Dữ liệu kiểm duyệt và xác nhận thủ công có bị mất khi khởi động lại?" : "Are approvals and manual confirmations lost on server restart?",
      a:
        lang === "vi"
          ? "Trên môi trường Node.js có ổ đĩa, dữ liệu vận hành V2.4 được ghi nguyên tử (atomic temp-file + rename). Trên runtime serverless không có ổ đĩa bền vững, trang Data Health sẽ hiển thị rõ cảnh báo demo_memory."
          : "On Node.js runtimes with persistent disk, V2.4 operational records are written atomically. On ephemeral serverless runtimes, Data Health explicitly reports demo_memory.",
    },
    {
      q: lang === "vi" ? "Chế độ thanh toán thương mại đã kích hoạt chưa?" : "Is commercial billing enabled automatically?",
      a:
        lang === "vi"
          ? "Chưa. billingEnabled luôn giữ giá trị false trong bản pilot nội bộ; các gói SaaS chỉ đóng vai trò cấu trúc hạn mức dự kiến."
          : "No. billingEnabled remains strictly false for the internal pilot; plan tiers serve only as quota blueprints.",
    },
    {
      q: lang === "vi" ? "Chế độ trải nghiệm Simple / Professional / Agency có thay đổi quyền bảo mật?" : "Do Simple, Professional, and Agency modes bypass authorization?",
      a:
        lang === "vi"
          ? "Không. Đây chỉ là tùy chọn hiển thị menu theo vai trò. Mọi yêu cầu API đều được máy chủ kiểm tra quyền theo workspace."
          : "No. Experience modes only adapt navigation density. The server validates workspace permissions on every protected request.",
    },
  ];

  return (
    <div className="space-y-8 pb-8">
      {/* Editorial Flat Hero — #101C35 */}
      <section className="rounded-lg border border-[#101C35] bg-[#101C35] px-6 py-10 text-white sm:px-12 sm:py-14">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-6">
          <SociviLogo inverted size={36} />
          <span className="font-mono text-xs font-medium tracking-wider text-[#2DD4BF]">
            v{SOCIVI_BRAND.version} · billingEnabled: false
          </span>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="space-y-4 lg:col-span-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#2DD4BF]">
              {lang === "vi"
                ? "Hệ điều hành nội dung & tiếp thị đa thương hiệu"
                : "Multi-Brand Marketing & Content Operating System"}
            </p>
            <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
              {SOCIVI_BRAND.statement}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              {lang === "vi"
                ? "SOCIVI hợp nhất quản trị nội dung đa thương hiệu, nhập liệu theo lô an toàn, kiểm duyệt maker-checker và bàn làm việc đăng thủ công/đa kênh trong một giao diện phẳng, minh bạch trạng thái vận hành."
                : "SOCIVI unifies multi-brand content operations, duplicate-safe batch ingestion, maker-checker approvals, and manual/multi-channel publishing inside one calm, honest workspace."}
            </p>
            <p className="text-xs font-medium text-slate-300">
              {lang === "vi" ? SOCIVI_BRAND.taglineVi : SOCIVI_BRAND.taglineEn}
            </p>
          </div>

          <div className="space-y-3 lg:col-span-4 lg:text-right">
            {onLaunchOs && (
              <button
                type="button"
                onClick={onLaunchOs}
                className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-md bg-[#2DD4BF] px-6 py-3 text-sm font-bold text-[#101C35] transition-colors hover:bg-[#14B8A6] sm:w-auto"
              >
                <span>{lang === "vi" ? "Mở SOCIVI OS" : "Launch SOCIVI OS"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
            <p className="flex items-center gap-1.5 text-[11px] text-slate-300 lg:justify-end">
              <ShieldCheck className="h-3.5 w-3.5 text-[#2DD4BF]" />
              <span>
                {lang === "vi"
                  ? "DEMO & MANUAL sẵn sàng ngay · không tự bật phí"
                  : "DEMO & MANUAL ready immediately · zero auto-billing"}
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* 6-Stage Production Pipeline Strip */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#101C35]">
            {lang === "vi" ? "Quy trình sản xuất nội dung 6 bước" : "6-Stage Content Production Pipeline"}
          </h2>
          <span className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
            {lang === "vi" ? "Từ tệp gốc đến xác nhận xuất bản" : "From raw batch to confirmed publish"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {pipeline.map((stage) => (
            <div key={stage.step} className="border-t-2 border-[#101C35] pt-3">
              <div className="font-mono text-[11px] font-semibold tabular-nums text-[#6366F1]">
                {stage.step} / {stage.code}
              </div>
              <div className="mt-1 text-xs font-medium text-[#101C35]">
                {lang === "vi" ? stage.vi : stage.en}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Asymmetric Bento Module Grid (01.–06.) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold tracking-tight text-[#101C35]">
            {lang === "vi" ? "Kiến trúc vận hành thực tế V2.4" : "V2.4 Operational Capabilities"}
          </h2>
          <span className="text-xs text-[#475569]">
            {lang === "vi" ? "Không số liệu giả · Không tự giả lập kết nối ngoài" : "Zero fake metrics · Honest integration states"}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {modules.map((mod) => (
            <article
              key={mod.num}
              className={`flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-white p-6 ${mod.span}`}
            >
              <div className="space-y-2.5">
                <div className="font-mono text-xs font-semibold tabular-nums text-[#6366F1]">
                  {mod.num}
                </div>
                <h3 className="text-base font-bold text-[#101C35]">
                  {lang === "vi" ? mod.titleVi : mod.titleEn}
                </h3>
                <p className="text-xs leading-relaxed text-[#475569]">
                  {lang === "vi" ? mod.descVi : mod.descEn}
                </p>
              </div>
              <p className="mt-5 border-t border-[#F1F5F9] pt-3 text-[11px] font-medium text-[#0F766E]">
                {lang === "vi" ? mod.metaVi : mod.metaEn}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Honest Operating Mode Comparison Table */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-base font-bold text-[#101C35]">
          {lang === "vi" ? "Phân tách minh bạch 4 chế độ vận hành" : "Explicit Separation of 4 Operating Modes"}
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[11px] uppercase tracking-wider text-[#64748B]">
                <th className="py-2 pr-4">{lang === "vi" ? "Chế độ" : "Mode"}</th>
                <th className="py-2 pr-4">{lang === "vi" ? "Mục đích" : "Purpose"}</th>
                <th className="py-2 pr-4">{lang === "vi" ? "Đăng bài thật" : "Live Publish"}</th>
                <th className="py-2">{lang === "vi" ? "Thanh toán" : "Billing"}</th>
              </tr>
            </thead>
            <tbody>
              {modes.map((m) => (
                <tr key={m.mode} className="border-b border-[#F1F5F9] last:border-0">
                  <td className="py-2.5 pr-4 font-mono text-[11px] font-semibold text-[#101C35]">
                    {m.mode}
                  </td>
                  <td className="py-2.5 pr-4 text-[#475569]">
                    {lang === "vi" ? m.purposeVi : m.purposeEn}
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-[#101C35]">{m.livePost}</td>
                  <td className="py-2.5 text-[#475569]">{m.billing}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Commercial Plan Blueprints (Feature-Gated) */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-[#101C35]">
            {lang === "vi" ? "Cấu trúc gói thương mại dự kiến (Feature-gated)" : "Commercial Plan Blueprints (Feature-gated)"}
          </h2>
          <span className="font-mono text-[11px] text-[#64748B]">billingEnabled = false</span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { name: "Internal Pilot", state: "ACTIVE", note: "2 brands · 6 accounts · 150 posts/mo" },
            { name: "Growth", state: "PREPARED", note: "5 brands · 20 accounts · 1,000 posts/mo" },
            { name: "Agency", state: "PREPARED", note: "25 brands · 100 accounts · 10k posts/mo" },
            { name: "Enterprise", state: "PREPARED", note: "Custom quotas · Dedicated isolation" },
          ].map((plan) => (
            <div key={plan.name} className="rounded border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#101C35]">{plan.name}</span>
                <span
                  className={`font-mono text-[10px] font-semibold ${
                    plan.state === "ACTIVE" ? "text-[#0F766E]" : "text-[#64748B]"
                  }`}
                >
                  {plan.state}
                </span>
              </div>
              <p className="mt-1.5 tabular-nums text-[11px] text-[#475569]">{plan.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Honest FAQ */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-base font-bold text-[#101C35]">
          {lang === "vi" ? "Câu hỏi thường gặp" : "Frequently Asked Questions"}
        </h2>
        <div className="mt-3 divide-y divide-[#F1F5F9] text-xs">
          {faqs.map((f) => (
            <div key={f.q} className="py-3.5">
              <div className="flex items-start gap-2 font-semibold text-[#101C35]">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2DD4BF]" />
                <span>{f.q}</span>
              </div>
              <p className="mt-1 pl-5 leading-relaxed text-[#475569]">{f.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
