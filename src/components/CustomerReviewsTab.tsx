import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Plus,
  RefreshCw,
  Star,
} from "lucide-react";
import type { Language } from "../types/app";

interface CustomerReviewRecord {
  token: string;
  orderCode: string;
  customerName: string;
  productName: string;
  brandName: string;
  voucherCode: string;
  status: "pending" | "submitted";
  rating?: number;
  reviewerName?: string;
  comment?: string;
  photoDataUrl?: string;
  sentiment?: "showcase" | "alert";
  cskhResolved?: boolean;
  createdAt: string;
  submittedAt?: string;
}

interface CustomerReviewsTabProps {
  lang: Language;
  defaultBrandName?: string;
  onOpenPortalPreview?: (token: string) => void;
}

function downloadFeedbackCardPng(review: CustomerReviewRecord) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Clean obsidian editorial card
  ctx.fillStyle = "#090D16";
  ctx.fillRect(0, 0, 1080, 1080);

  // Inner white frame
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.roundRect(72, 92, 936, 896, 28);
  ctx.fill();

  // Brand header
  ctx.fillStyle = "#1E40AF";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(review.brandName.toUpperCase(), 132, 180);

  ctx.fillStyle = "#64748B";
  ctx.font = "22px sans-serif";
  ctx.fillText(`Đánh giá đã xác thực · Đơn ${review.orderCode}`, 132, 222);

  // Stars
  const stars = Math.min(5, Math.max(1, review.rating || 5));
  ctx.fillStyle = "#D97706";
  ctx.font = "bold 54px sans-serif";
  ctx.fillText("★".repeat(stars) + "☆".repeat(5 - stars), 132, 316);

  // Quote text with clean word wrap
  ctx.fillStyle = "#0F172A";
  ctx.font = "600 38px sans-serif";
  const quote = `“${review.comment || "Sản phẩm rất chất lượng, giao nhanh và đóng gói cẩn thận!"}”`;
  const words = quote.split(/\s+/);
  let line = "";
  let y = 410;
  const maxW = 816;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW) {
      ctx.fillText(line, 132, y);
      line = w;
      y += 56;
      if (y > 760) break;
    } else {
      line = test;
    }
  }
  if (line && y <= 760) ctx.fillText(line, 132, y);

  // Divider + Customer footer
  ctx.fillStyle = "#E2E8F0";
  ctx.fillRect(132, 825, 816, 2);

  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText(review.reviewerName || review.customerName, 132, 882);

  ctx.fillStyle = "#475569";
  ctx.font = "24px sans-serif";
  ctx.fillText(review.productName, 132, 922);

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `feedback-${review.orderCode.toLowerCase()}.png`;
  link.click();
}

export function CustomerReviewsTab({
  lang,
  defaultBrandName = "ROAR COFFEE®",
  onOpenPortalPreview,
}: CustomerReviewsTabProps) {
  const [reviews, setReviews] = useState<CustomerReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "alert" | "showcase" | "pending">("all");

  // Create invite link form
  const [orderCode, setOrderCode] = useState(`ORD-${Date.now().toString().slice(-5)}`);
  const [customerName, setCustomerName] = useState("");
  const [productName, setProductName] = useState("Combo Cà phê Rang Mộc 1kg");
  const [voucherCode, setVoucherCode] = useState("THANKYOU10");
  const [creating, setCreating] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const resp = await fetch("/api/reviews");
      const data = (await resp.json()) as { reviews?: CustomerReviewRecord[] };
      if (Array.isArray(data.reviews)) {
        setReviews(data.reviews);
      }
    } catch {
      // ignore offline
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchReviews();
  }, []);

  const stats = useMemo(() => {
    const submitted = reviews.filter((r) => r.status === "submitted");
    const avg =
      submitted.length > 0
        ? (submitted.reduce((s, r) => s + (r.rating || 0), 0) / submitted.length).toFixed(1)
        : "0.0";
    const alerts = submitted.filter((r) => (r.rating || 0) <= 3 && !r.cskhResolved).length;
    const showcase = submitted.filter((r) => (r.rating || 0) >= 4).length;
    const pending = reviews.filter((r) => r.status === "pending").length;
    return { total: reviews.length, submitted: submitted.length, avg, alerts, showcase, pending };
  }, [reviews]);

  const filtered = useMemo(() => {
    return reviews.filter((r) => {
      if (filter === "alert") return r.status === "submitted" && (r.rating || 0) <= 3;
      if (filter === "showcase") return r.status === "submitted" && (r.rating || 0) >= 4;
      if (filter === "pending") return r.status === "pending";
      return true;
    });
  }, [reviews, filter]);

  const buildPublicReviewUrl = (token: string) => {
    if (typeof window === "undefined") return `?review=${token}`;
    return `${window.location.origin}${window.location.pathname}?review=${encodeURIComponent(token)}`;
  };

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setNotice(null);
    try {
      const resp = await fetch("/api/reviews/links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderCode: orderCode.trim() || `ORD-${Date.now().toString().slice(-5)}`,
          customerName: customerName.trim() || "Quý khách hàng",
          productName: productName.trim() || "Đơn hàng gần nhất",
          brandName: defaultBrandName,
          voucherCode: voucherCode.trim() || "THANKYOU10",
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; review?: CustomerReviewRecord; error?: string };
      if (!resp.ok || !data.review) {
        setNotice(data.error || "Không tạo được link đánh giá.");
        return;
      }
      setReviews((prev) => [data.review!, ...prev]);
      const url = buildPublicReviewUrl(data.review.token);
      void navigator.clipboard?.writeText(url);
      setCopiedToken(data.review.token);
      setOrderCode(`ORD-${Math.floor(10000 + Math.random() * 89999)}`);
      setCustomerName("");
      setNotice(`Đã tạo và sao chép link đánh giá công khai: ${url}`);
    } finally {
      setCreating(false);
    }
  };

  const handleResolveAlert = async (token: string) => {
    const resp = await fetch(`/api/reviews/${encodeURIComponent(token)}/resolve`, { method: "PATCH" });
    if (resp.ok) {
      setReviews((prev) =>
        prev.map((r) => (r.token === token ? { ...r, cskhResolved: true } : r)),
      );
    }
  };

  const handleCopyCaption = (review: CustomerReviewRecord) => {
    const text = `⭐ ${review.rating}/5 từ khách hàng ${review.reviewerName || review.customerName}:\n“${review.comment || ""}”\n— Đơn ${review.orderCode} · ${review.productName}\nCảm ơn bạn đã tin tưởng ${review.brandName}!`;
    void navigator.clipboard?.writeText(text);
    setNotice("Đã sao chép mẫu bài đăng Feedback sẵn sàng dán lên Facebook / Zalo.");
  };

  return (
    <div className="space-y-5">
      {/* Header + Stats */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-950">
              {lang === "vi"
                ? "Cổng Thu Thập Đánh Giá & Xử Lý Phản Hồi (?review=)"
                : "Customer Review Collector & CSKH Alert Hub"}
            </h2>
            <p className="text-xs text-slate-500">
              Gửi link sau giao hàng: đánh giá 4–5 sao tự chuyển thành ảnh Feedback bán hàng; đánh giá 1–3 sao báo động CSKH xử lý ngay.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchReviews()}
            className="min-h-[36px] px-3 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Làm mới</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs">
          <div>
            <div className="text-slate-500">Điểm trung bình</div>
            <div className="text-lg font-bold font-mono tabular-nums text-amber-600">
              {stats.avg} / 5.0 ★
            </div>
          </div>
          <div>
            <div className="text-slate-500">Feedback đẹp (4–5★)</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-700">
              {stats.showcase} đánh giá
            </div>
          </div>
          <div>
            <div className="text-slate-500">Cảnh báo CSKH (1–3★)</div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                stats.alerts > 0 ? "text-red-600" : "text-slate-900"
              }`}
            >
              {stats.alerts} chưa xử lý
            </div>
          </div>
          <div>
            <div className="text-slate-500">Link đang chờ khách chấm</div>
            <div className="text-lg font-bold font-mono tabular-nums text-blue-700">
              {stats.pending} liên kết
            </div>
          </div>
        </div>

        {/* Create New Invite Link Form */}
        <form
          onSubmit={handleCreateLink}
          className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs items-end"
        >
          <label className="space-y-1">
            <span className="text-slate-600 font-medium">Mã đơn hàng</span>
            <input
              type="text"
              value={orderCode}
              onChange={(e) => setOrderCode(e.target.value)}
              className="w-full min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-600 font-medium">Tên khách hàng</span>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="VD: Chị Lan Hương"
              className="w-full min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-600 font-medium">Sản phẩm đã mua</span>
            <input
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              className="w-full min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-600 font-medium">Mã quà tặng sau đánh giá</span>
            <input
              type="text"
              value={voucherCode}
              onChange={(e) => setVoucherCode(e.target.value)}
              className="w-full min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg font-mono"
            />
          </label>
          <button
            type="submit"
            disabled={creating}
            className="min-h-[38px] px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{creating ? "Đang tạo..." : "Tạo Link ?review="}</span>
          </button>
        </form>

        {notice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 break-all">
            {notice}
          </div>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start w-fit">
        {[
          { id: "all", label: `Tất cả (${reviews.length})` },
          { id: "alert", label: `Cảnh báo CSKH (${reviews.filter((r) => r.status === "submitted" && (r.rating || 0) <= 3).length})` },
          { id: "showcase", label: `Feedback 4–5★ (${stats.showcase})` },
          { id: "pending", label: `Chờ khách gửi (${stats.pending})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id as typeof filter)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              filter === tab.id ? "bg-white text-slate-950 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Reviews List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map((rev) => {
          const isAlert = rev.status === "submitted" && (rev.rating || 0) <= 3;
          const url = buildPublicReviewUrl(rev.token);
          return (
            <div
              key={rev.token}
              className={`bg-white border rounded-xl p-4 flex flex-col justify-between gap-3 ${
                isAlert && !rev.cskhResolved ? "border-red-300 bg-red-50/20" : "border-slate-200"
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-slate-950">
                      {rev.reviewerName || rev.customerName}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {rev.orderCode} · {rev.productName}
                    </div>
                  </div>
                  {rev.status === "submitted" ? (
                    <div className="flex items-center gap-0.5 text-amber-500 shrink-0">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < (rev.rating || 0) ? "fill-amber-400 text-amber-500" : "text-slate-200"
                          }`}
                        />
                      ))}
                    </div>
                  ) : (
                    <span className="text-[11px] font-semibold text-blue-700">Chờ khách đánh giá</span>
                  )}
                </div>

                {rev.status === "submitted" ? (
                  <p className="text-xs text-slate-700 leading-relaxed">
                    “{rev.comment || "Khách chấm sao không kèm nhận xét."}”
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">
                    Gửi link này qua Zalo/SMS cho khách ngay sau khi đơn giao thành công.
                  </p>
                )}

                {rev.photoDataUrl && (
                  <img
                    src={rev.photoDataUrl}
                    alt={`Ảnh thực tế đơn ${rev.orderCode}`}
                    referrerPolicy="no-referrer"
                    className="w-24 h-24 rounded-lg object-cover border border-slate-200"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(url);
                      setCopiedToken(rev.token);
                      window.setTimeout(() => setCopiedToken(null), 1800);
                    }}
                    className="min-h-[32px] px-2.5 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1"
                  >
                    {copiedToken === rev.token ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>Chép Link</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenPortalPreview) {
                        onOpenPortalPreview(rev.token);
                      } else {
                        window.location.href = url;
                      }
                    }}
                    className="min-h-[32px] px-2.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Mở Cổng</span>
                  </button>
                </div>

                {rev.status === "submitted" && isAlert && !rev.cskhResolved && (
                  <button
                    type="button"
                    onClick={() => void handleResolveAlert(rev.token)}
                    className="min-h-[32px] px-3 text-[11px] font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg inline-flex items-center gap-1"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Đánh dấu đã CSKH</span>
                  </button>
                )}
                {rev.status === "submitted" && isAlert && rev.cskhResolved && (
                  <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Đã xử lý CSKH</span>
                  </span>
                )}
                {rev.status === "submitted" && !isAlert && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyCaption(rev)}
                      className="min-h-[32px] px-2.5 text-[11px] font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                    >
                      Chép Caption
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadFeedbackCardPng(rev)}
                      className="min-h-[32px] px-2.5 text-[11px] font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Xuất ảnh Card</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
