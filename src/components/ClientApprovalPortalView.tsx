import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import brandAvatarImg from "../assets/images/socialflow_brand_avatar_1796985526686.jpg";
import type { Language } from "../types/app";

interface ApprovalPackItem {
  channel: string;
  platform: string;
  title: string;
  content: string;
  autoPlug?: string;
  scheduledAt: string;
}

interface ClientApprovalPack {
  token: string;
  brandName: string;
  campaignTitle: string;
  agencyName: string;
  items: ApprovalPackItem[];
  status: "pending" | "approved" | "changes_requested";
  clientName?: string;
  clientFeedback?: string;
  createdAt: string;
  decidedAt?: string;
}

interface ClientApprovalPortalViewProps {
  token: string;
  lang: Language;
  onExitPortal: () => void;
}

export function ClientApprovalPortalView({
  token,
  lang,
  onExitPortal,
}: ClientApprovalPortalViewProps) {
  const [pack, setPack] = useState<ClientApprovalPack | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clientName, setClientName] = useState("");
  const [feedback, setFeedback] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const loadPack = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/approvals/${encodeURIComponent(token)}`);
        const data = (await res.json()) as { pack?: ClientApprovalPack; error?: string };
        if (!active) return;
        if (res.ok && data.pack) {
          setPack(data.pack);
          setClientName(data.pack.clientName || "");
          setFeedback(data.pack.clientFeedback || "");
          setLoading(false);
          return;
        }
        // Fallback check in localStorage if previewed in same browser after server restart
        const cachedRaw = window.localStorage.getItem("socialflow_approval_packs_v1");
        if (cachedRaw) {
          const cached = JSON.parse(cachedRaw) as ClientApprovalPack[];
          const found = cached.find((p) => p.token === token);
          if (found) {
            setPack(found);
            setClientName(found.clientName || "");
            setFeedback(found.clientFeedback || "");
            setLoading(false);
            return;
          }
        }
        setError(data.error || "Không tìm thấy gói trình duyệt nội dung này.");
      } catch {
        setError("Không thể kết nối máy chủ duyệt bài.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadPack();
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmitDecision = async (decision: "approved" | "changes_requested") => {
    if (!pack || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/approvals/${encodeURIComponent(pack.token)}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          clientName: clientName.trim() || "Khách hàng duyệt bài",
          feedback: feedback.trim(),
        }),
      });
      const data = (await res.json()) as { pack?: ClientApprovalPack };
      const updatedPack: ClientApprovalPack = data.pack || {
        ...pack,
        status: decision,
        clientName: clientName.trim() || "Khách hàng duyệt bài",
        clientFeedback: feedback.trim(),
        decidedAt: new Date().toISOString(),
      };
      setPack(updatedPack);

      // Sync local cache too
      try {
        const prevRaw = window.localStorage.getItem("socialflow_approval_packs_v1");
        const prev = prevRaw ? (JSON.parse(prevRaw) as ClientApprovalPack[]) : [];
        const merged = [updatedPack, ...prev.filter((p) => p.token !== updatedPack.token)].slice(0, 40);
        window.localStorage.setItem("socialflow_approval_packs_v1", JSON.stringify(merged));
      } catch {
        // ignore
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 h-14 bg-[#090D16] text-white border-b border-white/10">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={brandAvatarImg}
              alt="SocialFlow Approval Portal"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-lg object-cover shrink-0"
            />
            <span className="text-sm font-bold tracking-tight truncate">
              {pack ? `${pack.agencyName} · Cổng Duyệt Nội Dung` : "Cổng Duyệt Nội Dung Agency"}
            </span>
          </div>
          <button
            type="button"
            onClick={onExitPortal}
            className="min-h-[34px] px-3 text-xs font-semibold text-slate-200 hover:text-white border border-white/15 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === "vi" ? "Quay lại SocialFlow" : "Back to SocialFlow"}</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
            <Loader2 className="w-6 h-6 text-blue-600 animate-spin mx-auto" />
            <p className="text-xs text-slate-500">Đang tải gói nội dung trình duyệt...</p>
          </div>
        ) : error || !pack ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
            <XCircle className="w-8 h-8 text-rose-500 mx-auto" />
            <h1 className="text-base font-bold text-slate-900">Không thể mở liên kết duyệt bài</h1>
            <p className="text-xs text-slate-600">{error}</p>
          </div>
        ) : (
          <>
            {/* Pack Summary Header */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs text-slate-500">
                  Thương hiệu: <strong className="text-slate-900">{pack.brandName}</strong> · Gửi bởi{" "}
                  {pack.agencyName}
                </div>
                <h1 className="text-xl font-bold text-slate-950">{pack.campaignTitle}</h1>
                <div className="text-xs text-slate-500 font-mono tabular-nums">
                  {pack.items.length} bài đăng đa kênh · Tạo lúc{" "}
                  {new Date(pack.createdAt).toLocaleString("vi-VN")}
                </div>
              </div>

              <div className="text-right space-y-1">
                <div
                  className={`text-xs font-bold ${
                    pack.status === "approved"
                      ? "text-emerald-700"
                      : pack.status === "changes_requested"
                        ? "text-amber-700"
                        : "text-blue-700"
                  }`}
                >
                  {pack.status === "approved"
                    ? "Đã duyệt xuất bản"
                    : pack.status === "changes_requested"
                      ? "Đang yêu cầu chỉnh sửa"
                      : "Đang chờ khách hàng duyệt"}
                </div>
                {pack.decidedAt && (
                  <div className="text-[11px] text-slate-500">
                    Bởi {pack.clientName} · {new Date(pack.decidedAt).toLocaleString("vi-VN")}
                  </div>
                )}
              </div>
            </div>

            {/* Channel Preview Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pack.items.map((item, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 text-xs">
                      <span className="font-bold text-slate-900">{item.channel}</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px] text-slate-500">
                        <CalendarClock className="w-3.5 h-3.5" />
                        {item.scheduledAt}
                      </span>
                    </div>
                    <h2 className="text-sm font-bold text-slate-950">{item.title}</h2>
                    <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                      {item.content}
                    </p>
                  </div>

                  {item.autoPlug && (
                    <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
                      <div className="font-semibold text-blue-700 inline-flex items-center gap-1">
                        <MessageSquarePlus className="w-3.5 h-3.5" />
                        <span>Auto-Plug bình luận đầu tiên</span>
                      </div>
                      <p className="text-slate-600">{item.autoPlug}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Client Decision Bar */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-950">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Phản hồi & Xác nhận xuất bản (Không cần đăng nhập)</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Họ tên người duyệt
                  </label>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="VD: Anh Minh (Founder)"
                    className="w-full min-h-[40px] px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Góp ý chỉnh sửa (nếu có)
                  </label>
                  <input
                    type="text"
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="VD: Duyệt toàn bộ, đổi nhẹ link ở bình luận TikTok..."
                    className="w-full min-h-[40px] px-3 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmitDecision("approved")}
                  className="min-h-[42px] px-5 text-xs sm:text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg inline-flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Duyệt toàn bộ để hệ thống tự đăng</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmitDecision("changes_requested")}
                  className="min-h-[42px] px-4 text-xs sm:text-sm font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 disabled:opacity-60 rounded-lg inline-flex items-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>Gửi yêu cầu chỉnh sửa</span>
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
