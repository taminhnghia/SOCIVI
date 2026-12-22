import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  Zap,
} from "lucide-react";
import type { ContactLead, Language } from "../types/app";
import { formatVnd } from "../utils/productCatalog";

interface PromoPackageOption {
  id: string;
  name: string;
  priceVnd: number;
  originalPriceVnd: number;
  bonusText: string;
}

interface PromoLeadEntry {
  id: string;
  promoSlug: string;
  promoTitle: string;
  fullName: string;
  phone: string;
  packageName: string;
  quantity: number;
  note: string;
  createdAt: string;
}

interface PromoCampaignRecord {
  slug: string;
  brandName: string;
  badgeText: string;
  title: string;
  subtitle: string;
  expiresAt: string;
  themeColor: "blue" | "emerald" | "amber" | "slate";
  ctaLabel: string;
  packages: PromoPackageOption[];
  linkedHookId?: string;
  views: number;
  leads: PromoLeadEntry[];
  createdAt: string;
}

interface PromoBuilderTabProps {
  lang: Language;
  ownerId: string;
  defaultBrandName?: string;
  onImportContacts?: (contacts: ContactLead[]) => void;
  onOpenPromoPreview?: (slug: string) => void;
}

export function PromoBuilderTab({
  lang,
  ownerId,
  defaultBrandName = "ROAR COFFEE®",
  onImportContacts,
  onOpenPromoPreview,
}: PromoBuilderTabProps) {
  const [promos, setPromos] = useState<PromoCampaignRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Builder form state
  const [slug, setSlug] = useState(`flash-sale-${Date.now().toString().slice(-4)}`);
  const [badgeText, setBadgeText] = useState("Flash Sale 48 Giờ · Miễn Phí Ship Toàn Quốc");
  const [title, setTitle] = useState("Ưu Đãi Combo Dùng Thử — Giảm Ngay 25% Trong Hôm Nay");
  const [subtitle, setSubtitle] = useState(
    "Để lại số điện thoại giữ suất ưu đãi hoặc nhận tư vấn bảng giá sỉ miễn phí trong 5 phút.",
  );
  const [hoursValid, setHoursValid] = useState<number>(48);
  const [themeColor, setThemeColor] = useState<"blue" | "emerald" | "amber" | "slate">("amber");
  const [ctaLabel, setCtaLabel] = useState("Giữ suất ưu đãi ngay");
  const [linkedHookId, setLinkedHookId] = useState("wh-lead-vietqr");
  const [packages, setPackages] = useState<PromoPackageOption[]>([
    {
      id: "p1",
      name: "Combo Dùng Thử 500g",
      priceVnd: 189_000,
      originalPriceVnd: 250_000,
      bonusText: "Tặng kèm hướng dẫn pha chuẩn gu",
    },
    {
      id: "p2",
      name: "Combo Tiết Kiệm 2kg",
      priceVnd: 540_000,
      originalPriceVnd: 680_000,
      bonusText: "Freeship + Tặng phin inox cao cấp",
    },
  ]);

  const fetchPromos = async () => {
    setLoading(true);
    try {
      const resp = await fetch("/api/promos");
      const data = (await resp.json()) as { promos?: PromoCampaignRecord[] };
      if (Array.isArray(data.promos)) setPromos(data.promos);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchPromos();
  }, []);

  const buildPromoUrl = (promoSlug: string) => {
    if (typeof window === "undefined") return `?promo=${promoSlug}`;
    return `${window.location.origin}${window.location.pathname}?promo=${encodeURIComponent(promoSlug)}`;
  };

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const expiresAt = new Date(Date.now() + Math.max(1, hoursValid) * 3600_000).toISOString();
      const resp = await fetch("/api/promos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          brandName: defaultBrandName,
          badgeText,
          title,
          subtitle,
          expiresAt,
          themeColor,
          ctaLabel,
          packages,
          linkedHookId: linkedHookId.trim() || undefined,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; promo?: PromoCampaignRecord; error?: string };
      if (!resp.ok || !data.promo) {
        setNotice(data.error || "Không thể xuất bản trang Flash Sale.");
        return;
      }
      setPromos((prev) => [data.promo!, ...prev.filter((p) => p.slug !== data.promo!.slug)]);
      const url = buildPromoUrl(data.promo.slug);
      void navigator.clipboard?.writeText(url);
      setCopiedSlug(data.promo.slug);
      setNotice(`Đã xuất bản & sao chép link trang chiến dịch công khai: ${url}`);
    } finally {
      setSaving(false);
    }
  };

  const handleImportPromoLeadsToCrm = (promo: PromoCampaignRecord) => {
    if (!onImportContacts || promo.leads.length === 0) return;
    const mapped: ContactLead[] = promo.leads.map((l) => ({
      id: `promo-lead-${l.id}`,
      ownerId,
      fullName: l.fullName,
      phone: l.phone,
      city: "Toàn quốc",
      interest: `${l.packageName} (SL: ${l.quantity})`,
      sourceGroup: `Flash Sale ?promo=${promo.slug}`,
      friendStatus: "discovered",
      lastInteractionSummary: `Đăng ký Flash Sale "${promo.title}" (${l.packageName}, SL ${l.quantity}) lúc ${new Date(l.createdAt).toLocaleString("vi-VN")}${l.note ? ` · Ghi chú: ${l.note}` : ""}`,
    }));
    onImportContacts(mapped);
    setNotice(`Đã đồng bộ ${mapped.length} khách đăng ký từ "?promo=${promo.slug}" vào danh sách CRM.`);
  };

  const totalLeads = promos.reduce((sum, p) => sum + p.leads.length, 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-950">
              {lang === "vi"
                ? "Trình Tạo Trang Flash Sale & Thu Lead Nhanh (?promo=)"
                : "1-Page Flash Sale & Lead Promo Builder (?promo=)"}
            </h2>
            <p className="text-xs text-slate-500">
              Tạo trang ưu đãi có đồng hồ đếm ngược, bảng chọn gói và form thu Lead tự đẩy vào CRM + kích hoạt luôn luồng Workflow Canvas.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchPromos()}
            className="min-h-[36px] px-3 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5 self-start"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Cập nhật Lead ({totalLeads})</span>
          </button>
        </div>

        {/* Builder Form */}
        <form
          onSubmit={handleSavePromo}
          className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Đường dẫn (?promo=)</span>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Đếm ngược kết thúc sau (giờ)</span>
              <input
                type="number"
                min={1}
                max={720}
                value={hoursValid}
                onChange={(e) => setHoursValid(Number(e.target.value))}
                className="w-full min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Kích hoạt Inbound Webhook ID</span>
              <input
                type="text"
                value={linkedHookId}
                onChange={(e) => setLinkedHookId(e.target.value)}
                placeholder="wh-lead-vietqr"
                className="w-full min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg font-mono"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Tiêu đề chính chiến dịch *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Dòng nhấn ưu đãi phía trên</span>
              <input
                type="text"
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                className="w-full min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="space-y-1 md:col-span-2">
              <span className="font-medium text-slate-700">Mô tả ngắn thuyết phục</span>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="w-full min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Màu điểm nhấn</span>
                <select
                  value={themeColor}
                  onChange={(e) => setThemeColor(e.target.value as typeof themeColor)}
                  className="w-full min-h-[38px] px-2.5 bg-white border border-slate-200 rounded-lg"
                >
                  <option value="amber">Hổ phách</option>
                  <option value="blue">Xanh Cobalt</option>
                  <option value="emerald">Xanh Ngọc</option>
                  <option value="slate">Đen Tối Giản</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Nút CTA</span>
                <input
                  type="text"
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  className="w-full min-h-[38px] px-2.5 bg-white border border-slate-200 rounded-lg"
                />
              </label>
            </div>
          </div>

          {/* Packages Editor */}
          <div className="space-y-2 pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800">
                Danh sách Gói / Combo trên trang ({packages.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  setPackages((prev) => [
                    ...prev,
                    {
                      id: `p-${Date.now()}`,
                      name: "Gói ưu đãi mới",
                      priceVnd: 299_000,
                      originalPriceVnd: 390_000,
                      bonusText: "Quà tặng kèm",
                    },
                  ])
                }
                className="text-blue-700 font-semibold hover:underline inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm gói</span>
              </button>
            </div>
            <div className="space-y-2">
              {packages.map((pkg, idx) => (
                <div key={pkg.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={pkg.name}
                    onChange={(e) =>
                      setPackages((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, name: e.target.value } : p)),
                      )
                    }
                    placeholder="Tên gói"
                    className="sm:col-span-4 min-h-[36px] px-2.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="number"
                    value={pkg.priceVnd}
                    onChange={(e) =>
                      setPackages((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, priceVnd: Number(e.target.value) } : p,
                        ),
                      )
                    }
                    placeholder="Giá sale"
                    className="sm:col-span-2 min-h-[36px] px-2.5 bg-white border border-slate-200 rounded-lg font-mono"
                  />
                  <input
                    type="number"
                    value={pkg.originalPriceVnd}
                    onChange={(e) =>
                      setPackages((prev) =>
                        prev.map((p, i) =>
                          i === idx ? { ...p, originalPriceVnd: Number(e.target.value) } : p,
                        ),
                      )
                    }
                    placeholder="Giá gốc"
                    className="sm:col-span-2 min-h-[36px] px-2.5 bg-white border border-slate-200 rounded-lg font-mono"
                  />
                  <input
                    type="text"
                    value={pkg.bonusText}
                    onChange={(e) =>
                      setPackages((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, bonusText: e.target.value } : p)),
                      )
                    }
                    placeholder="Quà tặng kèm"
                    className="sm:col-span-3 min-h-[36px] px-2.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <button
                    type="button"
                    disabled={packages.length <= 1}
                    onClick={() => setPackages((prev) => prev.filter((_, i) => i !== idx))}
                    className="sm:col-span-1 min-h-[36px] text-slate-400 hover:text-red-600 disabled:opacity-30 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] px-5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5"
            >
              <Zap className="w-4 h-4" />
              <span>{saving ? "Đang xuất bản..." : "Xuất bản Trang Flash Sale & Chép Link"}</span>
            </button>
          </div>
        </form>

        {notice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 break-all">
            {notice}
          </div>
        )}
      </div>

      {/* Active Promo Campaigns + Captured Leads */}
      <div className="space-y-4">
        {promos.map((promo) => {
          const url = buildPromoUrl(promo.slug);
          return (
            <div key={promo.slug} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-slate-950">{promo.title}</div>
                  <div className="text-xs text-slate-500 font-mono mt-0.5">
                    ?promo={promo.slug} · {promo.views} lượt xem · {promo.leads.length} khách đăng ký ·{" "}
                    {promo.packages.length} gói ưu đãi
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(url);
                      setCopiedSlug(promo.slug);
                      window.setTimeout(() => setCopiedSlug(null), 1800);
                    }}
                    className="min-h-[34px] px-3 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5"
                  >
                    {copiedSlug === promo.slug ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>Chép Link</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenPromoPreview) {
                        onOpenPromoPreview(promo.slug);
                      } else {
                        window.location.href = url;
                      }
                    }}
                    className="min-h-[34px] px-3 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Mở Trang Live</span>
                  </button>
                  {onImportContacts && promo.leads.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleImportPromoLeadsToCrm(promo)}
                      className="min-h-[34px] px-3 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-1.5"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Đẩy {promo.leads.length} Lead vào CRM</span>
                    </button>
                  )}
                </div>
              </div>

              {promo.leads.length > 0 && (
                <div className="border-t border-slate-100 pt-3 overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-100">
                        <th className="py-1.5 pr-3 font-semibold">Khách hàng</th>
                        <th className="py-1.5 px-3 font-semibold">Số điện thoại</th>
                        <th className="py-1.5 px-3 font-semibold">Gói đã chọn</th>
                        <th className="py-1.5 px-3 font-semibold">Ghi chú</th>
                        <th className="py-1.5 pl-3 font-semibold text-right">Thời gian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {promo.leads.slice(0, 10).map((lead) => (
                        <tr key={lead.id}>
                          <td className="py-2 pr-3 font-semibold text-slate-900">{lead.fullName}</td>
                          <td className="py-2 px-3 font-mono text-blue-700">{lead.phone}</td>
                          <td className="py-2 px-3 text-slate-700">
                            {lead.packageName} × {lead.quantity}
                          </td>
                          <td className="py-2 px-3 text-slate-500">{lead.note || "—"}</td>
                          <td className="py-2 pl-3 text-right font-mono text-slate-400">
                            {new Date(lead.createdAt).toLocaleString("vi-VN", {
                              hour: "2-digit",
                              minute: "2-digit",
                              day: "2-digit",
                              month: "2-digit",
                            })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 font-mono">
                {promo.packages.map((p) => (
                  <span key={p.id}>
                    {p.name}: <strong className="text-slate-900">{formatVnd(p.priceVnd)}</strong>
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
