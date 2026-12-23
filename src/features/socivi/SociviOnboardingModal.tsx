/**
 * SOCIVI V2.3.0-rc.1 — Smart 5-Step Onboarding Wizard (MP22).
 * - Progressive disclosure; optional steps are skippable.
 * - Zero external API credentials required to start managing content.
 * - Flat design: Navy #101C35 | Teal #2DD4BF | Indigo #6366F1 | Light #F8FAFC.
 */
import React, { useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import type { SociviSubViewId } from "../../config/navigation";

interface OnboardingProps {
  lang: "vi" | "en";
  workspaceId: string;
  onClose: () => void;
  onSelectWorkspace: (ws: string) => void;
  onComplete: (result: { businessType: string; goal: string; brandName: string; publishMode: "manual" | "oauth" }) => void;
  onNavigate: (view: SociviSubViewId) => void;
}

const BUSINESS_TYPES = [
  { id: "fnb", vi: "F&B / Cà phê / Nhà hàng", en: "F&B / Coffee / Hospitality" },
  { id: "b2b_saas", vi: "B2B SaaS / ERP / Phần mềm", en: "B2B SaaS / ERP / Software" },
  { id: "retail", vi: "Bán lẻ / E-Commerce", en: "Retail / E-Commerce" },
  { id: "agency", vi: "Agency / Đa thương hiệu", en: "Agency / Multi-Brand" },
  { id: "creator", vi: "Creator / Giáo dục", en: "Creator / Education" },
];

const GOALS = [
  { id: "consistency", vi: "Duy trì lịch đăng đều đặn mỗi ngày", en: "Publish consistently every day" },
  { id: "bulk", vi: "Nhập nội dung hàng loạt từ bảng tính & ZIP", en: "Bulk import from spreadsheets & ZIP" },
  { id: "leads", vi: "Thu lead & chuyển giao CRM/ERP", en: "Capture leads & hand off to CRM/ERP" },
  { id: "multibrand", vi: "Vận hành nhiều thương hiệu cùng lúc", en: "Operate multiple brands in one place" },
];

export function SociviOnboardingModal({
  lang,
  workspaceId,
  onClose,
  onSelectWorkspace,
  onComplete,
  onNavigate,
}: OnboardingProps) {
  const [step, setStep] = useState(1);
  const [wsChoice, setWsChoice] = useState(workspaceId);
  const [businessType, setBusinessType] = useState("fnb");
  const [goal, setGoal] = useState("consistency");
  const [brandName, setBrandName] = useState("ROAR Coffee");
  const [publishMode, setPublishMode] = useState<"manual" | "oauth">("manual");
  const [firstTitle, setFirstTitle] = useState("");
  const [firstCaption, setFirstCaption] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const labels = [
    lang === "vi" ? "1. Workspace" : "1. Workspace",
    lang === "vi" ? "2. Mục tiêu" : "2. Goals",
    lang === "vi" ? "3. Thương hiệu" : "3. Brand",
    lang === "vi" ? "4. Kênh đăng" : "4. Channels",
    lang === "vi" ? "5. Bài đầu tiên" : "5. First Post",
  ];

  const handleFinish = async (createPost: boolean) => {
    setSaving(true);
    setStatusMsg(null);
    try {
      onSelectWorkspace(wsChoice);
      if (createPost && firstTitle.trim()) {
        const res = await fetch("/api/platform/content", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-workspace-id": wsChoice },
          body: JSON.stringify({
            title: firstTitle.trim(),
            captionVi: firstCaption.trim() || firstTitle.trim(),
            series: "ONBOARD",
            targetChannels: ["facebook_pages"],
          }),
        });
        if (!res.ok) {
          setStatusMsg(lang === "vi" ? "Không lưu được bài nháp; bạn có thể tạo sau trong Content Hub." : "Could not save draft yet; you can create it in Content Hub.");
        }
      }
      onComplete({ businessType, goal, brandName: brandName.trim() || "Brand", publishMode });
      if (createPost && firstTitle.trim()) {
        onNavigate("content");
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#101C35]/50 p-4" role="dialog" aria-modal="true" aria-label={lang === "vi" ? "Thiết lập SOCIVI" : "SOCIVI Onboarding"}>
      <div className="w-full max-w-2xl rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[#101C35]">
              {lang === "vi" ? "Thiết lập không gian làm việc SOCIVI" : "Set up your SOCIVI workspace"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {lang === "vi"
                ? "Không cần API key bên ngoài để bắt đầu quản lý và lên lịch nội dung."
                : "No external API credentials required to organize content and plan schedules."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label={lang === "vi" ? "Đóng" : "Close"}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-5 border-b border-slate-200 bg-[#F8FAFC] px-6 py-3 text-xs">
          {labels.map((lbl, idx) => {
            const num = idx + 1;
            const active = num === step;
            const done = num < step;
            return (
              <button
                key={lbl}
                type="button"
                onClick={() => setStep(num)}
                className={`flex items-center gap-1.5 text-left font-medium transition-colors whitespace-nowrap truncate ${
                  active ? "text-[#101C35]" : done ? "text-teal-700" : "text-slate-400"
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5 shrink-0 text-teal-600" /> : null}
                <span className="truncate">{lbl}</span>
              </button>
            );
          })}
        </div>

        <div className="p-6">
          {step === 1 && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-[#101C35]">
                {lang === "vi" ? "Chọn workspace để bắt đầu (DEMO được phép truy cập ngay)" : "Choose a workspace to begin (allowlisted DEMO workspaces work immediately)"}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  { id: "roar-coffee-pilot", label: "ROAR Coffee Pilot", note: "roar-coffee-pilot · DEMO" },
                  { id: "nexo-pilot", label: "NEXO ERP Pilot", note: "nexo-pilot · DEMO" },
                  { id: "demo", label: "General Demo Sandbox", note: "demo · DEMO" },
                  { id: "default", label: "Default Workspace", note: "default · DEMO" },
                ].map((ws) => (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => setWsChoice(ws.id)}
                    className={`rounded-md border px-4 py-3 text-left transition-colors ${
                      wsChoice === ws.id
                        ? "border-[#101C35] bg-[#101C35] text-white"
                        : "border-slate-200 bg-white text-[#101C35] hover:bg-slate-50"
                    }`}
                  >
                    <div className="text-sm font-semibold">{ws.label}</div>
                    <div className={`mt-0.5 text-xs ${wsChoice === ws.id ? "text-[#2DD4BF]" : "text-slate-500"}`}>{ws.note}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <p className="mb-2 text-sm font-medium text-[#101C35]">
                  {lang === "vi" ? "Loại hình kinh doanh" : "Business type"}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {BUSINESS_TYPES.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBusinessType(b.id)}
                      className={`rounded-md border px-3 py-2 text-left text-sm ${
                        businessType === b.id
                          ? "border-[#6366F1] bg-indigo-50 font-medium text-[#101C35]"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {lang === "vi" ? b.vi : b.en}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium text-[#101C35]">
                  {lang === "vi" ? "Mục tiêu vận hành chính" : "Primary operational goal"}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {GOALS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGoal(g.id)}
                      className={`rounded-md border px-3 py-2 text-left text-sm ${
                        goal === g.id
                          ? "border-[#6366F1] bg-indigo-50 font-medium text-[#101C35]"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {lang === "vi" ? g.vi : g.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <label className="block text-sm font-medium text-[#101C35]">
                {lang === "vi" ? "Tên thương hiệu chính" : "Primary brand name"}
              </label>
              <input
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="ROAR Coffee"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#6366F1] focus:outline-none"
              />
              <p className="text-xs text-slate-500">
                {lang === "vi"
                  ? "Bạn có thể tinh chỉnh màu sắc, font chữ, hashtag bắt buộc và từ cấm trong mục Brand DNA bất cứ lúc nào."
                  : "You can refine palettes, fonts, mandatory hashtags, and forbidden phrases inside Brand DNA at any time."}
              </p>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-[#101C35]">
                {lang === "vi" ? "Chọn cách xuất bản (bạn có thể đổi sau)" : "Choose how to publish (changeable anytime)"}
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setPublishMode("manual")}
                  className={`rounded-md border p-4 text-left ${
                    publishMode === "manual" ? "border-[#101C35] bg-[#101C35] text-white" : "border-slate-200 text-[#101C35] hover:bg-slate-50"
                  }`}
                >
                  <div className="text-sm font-semibold">
                    {lang === "vi" ? "Manual Publish Assistant (Khuyên dùng)" : "Manual Publish Assistant (Recommended)"}
                  </div>
                  <p className={`mt-1 text-xs ${publishMode === "manual" ? "text-slate-200" : "text-slate-500"}`}>
                    {lang === "vi"
                      ? "Sao chép caption, tải gói nội dung và ghi nhận URL đã đăng mà không cần cấu hình OAuth."
                      : "Copy captions, export packages, and log published URLs with zero OAuth setup."}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setPublishMode("oauth")}
                  className={`rounded-md border p-4 text-left ${
                    publishMode === "oauth" ? "border-[#101C35] bg-[#101C35] text-white" : "border-slate-200 text-[#101C35] hover:bg-slate-50"
                  }`}
                >
                  <div className="text-sm font-semibold">
                    {lang === "vi" ? "Kết nối API chính thức (OAuth)" : "Official Provider APIs (OAuth)"}
                  </div>
                  <p className={`mt-1 text-xs ${publishMode === "oauth" ? "text-slate-200" : "text-slate-500"}`}>
                    {lang === "vi"
                      ? "Cần cấu hình ứng dụng Meta / TikTok / YouTube / LinkedIn / Zalo OA tại mục Kết nối."
                      : "Requires app credentials configured in Connections before LIVE publishing."}
                  </p>
                </button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-[#101C35]">
                {lang === "vi" ? "Tạo bài nháp đầu tiên (tùy chọn — có thể bỏ qua)" : "Create your first draft post (optional — can skip)"}
              </p>
              <input
                type="text"
                value={firstTitle}
                onChange={(e) => setFirstTitle(e.target.value)}
                placeholder={lang === "vi" ? "Tiêu đề bài viết đầu tiên" : "First post title"}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#6366F1] focus:outline-none"
              />
              <textarea
                rows={3}
                value={firstCaption}
                onChange={(e) => setFirstCaption(e.target.value)}
                placeholder={lang === "vi" ? "Nội dung ngắn cho bài đăng..." : "Short caption draft..."}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#6366F1] focus:outline-none"
              />
              {statusMsg && <p className="text-xs text-amber-700">{statusMsg}</p>}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="flex items-center gap-1 rounded-md border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                {lang === "vi" ? "Quay lại" : "Back"}
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="rounded-md px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                {lang === "vi" ? "Bỏ qua lúc này" : "Skip for now"}
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {step < 5 ? (
              <button
                type="button"
                onClick={() => setStep(step + 1)}
                className="flex items-center gap-1 rounded-md bg-[#101C35] px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                {lang === "vi" ? "Tiếp tục" : "Continue"}
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleFinish(false)}
                  className="rounded-md border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {lang === "vi" ? "Hoàn tất (bỏ qua bài nháp)" : "Finish without draft"}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleFinish(true)}
                  className="rounded-md bg-[#101C35] px-4 py-2 text-xs font-medium text-[#2DD4BF] hover:bg-slate-800"
                >
                  {saving ? (lang === "vi" ? "Đang lưu..." : "Saving...") : lang === "vi" ? "Hoàn tất & tạo bài" : "Finish & create"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
