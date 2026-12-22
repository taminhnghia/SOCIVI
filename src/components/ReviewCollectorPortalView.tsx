import React, { useEffect, useState } from "react";
import { ArrowLeft, Camera, CheckCircle2, Copy, Gift, Star } from "lucide-react";
import type { Language } from "../types/app";

interface PublicReviewData {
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
}

interface ReviewCollectorPortalViewProps {
  token: string;
  lang: Language;
  onExitPortal: () => void;
}

async function compressCustomerPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không đọc được ảnh."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Ảnh không hợp lệ."));
      img.onload = () => {
        const maxW = 900;
        const scale = img.naturalWidth > maxW ? maxW / img.naturalWidth : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas không sẵn sàng."));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

const STAR_LABELS = [
  "",
  "Rất chưa hài lòng — Shop cần khắc phục ngay",
  "Chưa hài lòng — Có điểm cần cải thiện",
  "Bình thường — Mong shop cải thiện thêm",
  "Hài lòng — Sản phẩm & dịch vụ tốt",
  "Tuyệt vời — Sẽ tiếp tục ủng hộ!",
];

export function ReviewCollectorPortalView({
  token,
  lang,
  onExitPortal,
}: ReviewCollectorPortalViewProps) {
  const [review, setReview] = useState<PublicReviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rating, setRating] = useState<number>(5);
  const [reviewerName, setReviewerName] = useState("");
  const [comment, setComment] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [copiedVoucher, setCopiedVoucher] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const resp = await fetch(`/api/reviews/${encodeURIComponent(token)}`);
        const data = (await resp.json()) as { review?: PublicReviewData; error?: string };
        if (!active) return;
        if (!resp.ok || !data.review) {
          setError(data.error || "Liên kết đánh giá không tồn tại.");
          return;
        }
        setReview(data.review);
        setReviewerName(data.review.reviewerName || data.review.customerName || "");
        if (data.review.status === "submitted") {
          setRating(data.review.rating || 5);
          setComment(data.review.comment || "");
          setSubmitted(true);
        }
      } catch {
        if (active) setError("Không thể kết nối máy chủ đánh giá.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const handlePhotoChange = async (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) return;
    try {
      const compressed = await compressCustomerPhoto(file);
      setPhotoDataUrl(compressed);
    } catch {
      setError("Không thể xử lý ảnh đính kèm, vui lòng chọn ảnh JPG/PNG khác.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const resp = await fetch(`/api/reviews/${encodeURIComponent(token)}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          reviewerName: reviewerName.trim(),
          comment: comment.trim(),
          photoDataUrl,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; review?: PublicReviewData; error?: string };
      if (!resp.ok || !data.ok) {
        setError(data.error || "Gửi đánh giá chưa thành công.");
        return;
      }
      if (data.review) setReview(data.review);
      setSubmitted(true);
    } catch {
      setError("Lỗi kết nối khi gửi đánh giá.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="h-14 bg-[#090D16] text-white border-b border-white/10">
        <div className="max-w-3xl mx-auto h-full px-4 flex items-center justify-between gap-4">
          <div className="text-sm font-bold tracking-tight whitespace-nowrap truncate">
            {review?.brandName || "SocialFlow Review"}
          </div>
          <button
            type="button"
            onClick={onExitPortal}
            className="text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === "vi" ? "Về trang chính" : "Back"}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto px-4 py-8">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
            Đang tải thông tin đơn hàng cần đánh giá...
          </div>
        ) : error && !review ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
            <div className="text-base font-bold text-slate-900">{error}</div>
            <button
              type="button"
              onClick={onExitPortal}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
            >
              Quay lại
            </button>
          </div>
        ) : submitted && review ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-7 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <div className="space-y-1">
              <h1 className="text-xl font-bold text-slate-950">
                {rating >= 4
                  ? "Cảm ơn bạn đã dành tặng lời khen!"
                  : "Cảm ơn góp ý thẳng thắn của bạn!"}
              </h1>
              <p className="text-sm text-slate-600">
                {rating >= 4
                  ? `Đánh giá ${rating}/5 sao của bạn cho đơn ${review.orderCode} đã được ghi nhận.`
                  : `Bộ phận CSKH của ${review.brandName} đã nhận cảnh báo ưu tiên và sẽ liên hệ hỗ trợ bạn sớm nhất.`}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
              <div className="text-xs font-semibold text-amber-900 inline-flex items-center gap-1.5">
                <Gift className="w-4 h-4" />
                <span>Quà tri ân cho đơn hàng tiếp theo</span>
              </div>
              <div className="flex items-center justify-center gap-2">
                <span className="text-lg font-mono font-bold text-slate-950 tracking-wider">
                  {review.voucherCode}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(review.voucherCode);
                    setCopiedVoucher(true);
                    window.setTimeout(() => setCopiedVoucher(false), 1800);
                  }}
                  className="px-2.5 py-1 text-xs font-semibold text-amber-950 bg-amber-200 hover:bg-amber-300 rounded-md inline-flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedVoucher ? "Đã chép" : "Chép mã"}</span>
                </button>
              </div>
            </div>
          </div>
        ) : review ? (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
          >
            <div className="space-y-1 border-b border-slate-100 pb-4">
              <div className="text-xs font-mono text-blue-700 font-semibold">
                Đơn hàng {review.orderCode}
              </div>
              <h1 className="text-xl font-bold text-slate-950">
                Trải nghiệm của bạn với {review.productName} thế nào?
              </h1>
              <p className="text-xs text-slate-500">
                Chỉ mất 20 giây để giúp {review.brandName} phục vụ bạn tốt hơn — tặng ngay mã ưu đãi{" "}
                <strong className="font-mono text-slate-800">{review.voucherCode}</strong> sau khi gửi.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            {/* Star Selector */}
            <div className="text-center space-y-2 py-2">
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`${star} sao`}
                    className="p-1.5 rounded-lg hover:bg-amber-50 transition-transform active:scale-95"
                  >
                    <Star
                      className={`w-9 h-9 ${
                        star <= rating
                          ? "fill-amber-400 text-amber-500"
                          : "text-slate-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
              <div className="text-xs font-semibold text-slate-700">{STAR_LABELS[rating]}</div>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">Tên hiển thị của bạn</span>
                <input
                  type="text"
                  required
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">
                  Cảm nhận hoặc góp ý thực tế
                </span>
                <textarea
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Chất lượng sản phẩm, đóng gói, tốc độ giao hàng..."
                  className="w-full p-3.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-slate-700 block">
                  Ảnh chụp thực tế (không bắt buộc)
                </span>
                <label className="flex items-center justify-center gap-2 min-h-[44px] px-4 border border-dashed border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                  <Camera className="w-4 h-4 text-slate-500" />
                  <span>{photoDataUrl ? "Đổi ảnh khác" : "Chọn hoặc chụp ảnh nhận hàng"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handlePhotoChange(e.target.files?.[0])}
                  />
                </label>
                {photoDataUrl && (
                  <img
                    src={photoDataUrl}
                    alt="Xem trước ảnh đánh giá"
                    referrerPolicy="no-referrer"
                    className="w-28 h-28 rounded-xl object-cover border border-slate-200 mt-2"
                  />
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] px-5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl transition-colors"
            >
              {submitting ? "Đang gửi đánh giá..." : "Gửi đánh giá & Nhận mã quà tặng"}
            </button>
          </form>
        ) : null}
      </main>
    </div>
  );
}
