import React, { useEffect, useState } from "react";
import { ArrowLeft, Check, CheckCircle2, Clock, ShieldCheck } from "lucide-react";
import type { Language } from "../types/app";
import { formatVnd } from "../utils/productCatalog";

interface PublicPromoPackage {
  id: string;
  name: string;
  priceVnd: number;
  originalPriceVnd: number;
  bonusText: string;
}

interface PublicPromoData {
  slug: string;
  brandName: string;
  badgeText: string;
  title: string;
  subtitle: string;
  expiresAt: string;
  themeColor: "blue" | "emerald" | "amber" | "slate";
  ctaLabel: string;
  packages: PublicPromoPackage[];
  views: number;
  leadCount: number;
}

interface PromoLandingPortalViewProps {
  slug: string;
  lang: Language;
  onExitPortal: () => void;
}

const ACCENT_BTN: Record<PublicPromoData["themeColor"], string> = {
  blue: "bg-blue-600 hover:bg-blue-500 text-white",
  emerald: "bg-emerald-600 hover:bg-emerald-500 text-white",
  amber: "bg-amber-400 hover:bg-amber-300 text-slate-950",
  slate: "bg-slate-900 hover:bg-slate-800 text-white",
};

function computeCountdown(expiresIso: string) {
  const diff = Math.max(0, Date.parse(expiresIso) - Date.now());
  const totalSec = Math.floor(diff / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return {
    expired: diff <= 0,
    hh: String(hours).padStart(2, "0"),
    mm: String(minutes).padStart(2, "0"),
    ss: String(seconds).padStart(2, "0"),
  };
}

export function PromoLandingPortalView({
  slug,
  lang,
  onExitPortal,
}: PromoLandingPortalViewProps) {
  const [promo, setPromo] = useState<PublicPromoData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPkgId, setSelectedPkgId] = useState<string>("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [countdown, setCountdown] = useState({ expired: false, hh: "23", mm: "59", ss: "59" });

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const resp = await fetch(`/api/promos/${encodeURIComponent(slug)}`);
        const data = (await resp.json()) as { promo?: PublicPromoData; error?: string };
        if (!active) return;
        if (!resp.ok || !data.promo) {
          setError(data.error || "Trang chiến dịch không tồn tại hoặc đã kết thúc.");
          return;
        }
        setPromo(data.promo);
        setSelectedPkgId(data.promo.packages[0]?.id || "");
        setCountdown(computeCountdown(data.promo.expiresAt));
      } catch {
        if (active) setError("Không thể tải trang chiến dịch.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!promo) return;
    const timer = window.setInterval(() => {
      setCountdown(computeCountdown(promo.expiresAt));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [promo]);

  const selectedPkg = promo?.packages.find((p) => p.id === selectedPkgId) || promo?.packages[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promo) return;
    setSubmitting(true);
    setError(null);
    try {
      const resp = await fetch(`/api/promos/${encodeURIComponent(promo.slug)}/lead`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          packageName: selectedPkg?.name || "Gói ưu đãi",
          quantity,
          note: note.trim(),
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (!resp.ok || !data.ok) {
        setError(data.error || "Vui lòng kiểm tra lại họ tên và số điện thoại.");
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Lỗi kết nối khi gửi đăng ký.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090D16] text-white flex flex-col">
      <header className="h-14 border-b border-white/10 bg-[#090D16]/95">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="text-sm font-bold tracking-tight whitespace-nowrap">
            {promo?.brandName || "SocialFlow Promo"}
          </div>
          <button
            type="button"
            onClick={onExitPortal}
            className="text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{lang === "vi" ? "Quay lại" : "Back"}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-400">
            Đang tải trang ưu đãi...
          </div>
        ) : !promo ? (
          <div className="max-w-md mx-auto bg-white text-slate-900 rounded-2xl p-8 text-center space-y-3">
            <div className="text-base font-bold">{error || "Không tìm thấy trang chiến dịch."}</div>
            <button
              type="button"
              onClick={onExitPortal}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg"
            >
              Về trang chủ
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 cols: Offer Headline, Live Countdown & Package Selection */}
            <div className="lg:col-span-7 space-y-5">
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-amber-400">{promo.badgeText}</div>
                <h1 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight [text-wrap:balance]">
                  {promo.title}
                </h1>
                <p className="text-sm text-slate-300 leading-relaxed">{promo.subtitle}</p>
              </div>

              {/* Countdown Bar */}
              <div className="p-4 rounded-xl bg-white/[0.04] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span>{countdown.expired ? "Chương trình đã hết giờ ưu đãi" : "Thời gian ưu đãi còn lại"}</span>
                </div>
                <div className="flex items-center gap-2 font-mono text-lg font-bold tabular-nums text-white">
                  <span>{countdown.hh}h</span>
                  <span className="text-slate-500">:</span>
                  <span>{countdown.mm}m</span>
                  <span className="text-slate-500">:</span>
                  <span className="text-amber-400">{countdown.ss}s</span>
                </div>
              </div>

              {/* Selectable Package Cards */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-300">
                  Chọn gói ưu đãi bạn muốn đăng ký:
                </div>
                <div className="space-y-2.5">
                  {promo.packages.map((pkg) => {
                    const active = pkg.id === selectedPkg?.id;
                    const savePct =
                      pkg.originalPriceVnd > pkg.priceVnd
                        ? Math.round(((pkg.originalPriceVnd - pkg.priceVnd) / pkg.originalPriceVnd) * 100)
                        : 0;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => setSelectedPkgId(pkg.id)}
                        className={`w-full text-left p-4 rounded-xl border transition-colors flex items-start justify-between gap-4 ${
                          active
                            ? "bg-white/10 border-amber-400"
                            : "bg-white/[0.03] border-white/10 hover:border-white/25"
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-bold text-white flex items-center gap-2">
                            <span>{pkg.name}</span>
                            {active && <Check className="w-4 h-4 text-amber-400" />}
                          </div>
                          {pkg.bonusText && (
                            <div className="text-xs text-slate-300">{pkg.bonusText}</div>
                          )}
                        </div>
                        <div className="text-right shrink-0 font-mono tabular-nums">
                          <div className="text-base font-bold text-amber-400">
                            {formatVnd(pkg.priceVnd)}
                          </div>
                          {pkg.originalPriceVnd > pkg.priceVnd && (
                            <div className="text-[11px] text-slate-400 line-through">
                              {formatVnd(pkg.originalPriceVnd)} (-{savePct}%)
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right 5 cols: Conversion Lead Form */}
            <div className="lg:col-span-5 bg-white text-slate-900 rounded-2xl p-6 space-y-4">
              {submitted ? (
                <div className="py-6 text-center space-y-3">
                  <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                  <h2 className="text-lg font-bold text-slate-950">Đã giữ suất ưu đãi thành công!</h2>
                  <p className="text-xs sm:text-sm text-slate-600">
                    Cảm ơn <strong>{fullName}</strong>. Đội ngũ {promo.brandName} sẽ liên hệ qua số{" "}
                    <strong className="font-mono">{phone}</strong> để xác nhận gói{" "}
                    <strong>{selectedPkg?.name}</strong> trong ít phút.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div className="border-b border-slate-100 pb-3">
                    <div className="text-base font-bold text-slate-950">Đăng ký giữ suất ưu đãi</div>
                    {selectedPkg && (
                      <div className="text-xs text-slate-500 mt-0.5">
                        Đang chọn: <strong className="text-slate-900">{selectedPkg.name}</strong> ·{" "}
                        <span className="font-mono font-bold text-blue-700">
                          {formatVnd(selectedPkg.priceVnd * quantity)}
                        </span>
                      </div>
                    )}
                  </div>

                  {error && (
                    <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                      {error}
                    </div>
                  )}

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700">Họ và tên *</span>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nhập họ tên của bạn"
                      className="w-full min-h-[42px] px-3.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-700">Số điện thoại / Zalo *</span>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="09xxxxxxxx"
                      className="w-full min-h-[42px] px-3.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 font-mono"
                    />
                  </label>

                  <div className="grid grid-cols-3 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-slate-700">Số lượng</span>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={quantity}
                        onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                        className="w-full min-h-[42px] px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl font-mono"
                      />
                    </label>
                    <label className="block space-y-1 col-span-2">
                      <span className="text-xs font-medium text-slate-700">Ghi chú thêm</span>
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Pha máy / Pha phin / Địa chỉ..."
                        className="w-full min-h-[42px] px-3 text-sm bg-slate-50 border border-slate-200 rounded-xl"
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className={`w-full min-h-[44px] px-5 text-sm font-semibold rounded-xl transition-colors disabled:opacity-60 ${ACCENT_BTN[promo.themeColor]}`}
                  >
                    {submitting ? "Đang gửi thông tin..." : promo.ctaLabel}
                  </button>

                  <div className="text-[11px] text-slate-500 flex items-center justify-center gap-1.5 pt-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Không cần thanh toán trước · Xác nhận trực tiếp qua Zalo/Điện thoại</span>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
