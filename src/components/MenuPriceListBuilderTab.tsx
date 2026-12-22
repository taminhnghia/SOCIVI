import React, { useEffect, useRef, useState } from "react";
import { Download, FileSpreadsheet, Plus, QrCode, Trash2 } from "lucide-react";
import type { Language } from "../types/app";
import { BRAND_UPDATED_EVENT, loadWhiteLabelBrandConfig } from "../utils/brandConfig";
import { MENU_HANDOFF_EVENT, MENU_HANDOFF_KEY } from "../utils/crossToolBridge";
import { formatVnd, loadProductCatalog } from "../utils/productCatalog";
import { renderVietQrDataUrl } from "../utils/vietQrGenerator";

interface MenuPriceListBuilderTabProps {
  lang: Language;
}

type MenuThemeId = "minimal-cafe" | "dark-gold" | "sale-red" | "clean-blue";
type MenuLayout = "4:5" | "9:16";

interface MenuLineItem {
  id: string;
  name: string;
  unit: string;
  priceVnd: number;
  highlight?: boolean;
}

const MENU_THEMES: Record<
  MenuThemeId,
  { nameVi: string; bg1: string; bg2: string; accent: string; text: string; muted: string; divider: string }
> = {
  "minimal-cafe": {
    nameVi: "Ấm áp Quán / F&B",
    bg1: "#FFFBEB",
    bg2: "#FEF3C7",
    accent: "#B45309",
    text: "#1C1917",
    muted: "#57534E",
    divider: "rgba(180,83,9,0.2)",
  },
  "dark-gold": {
    nameVi: "Cao cấp Đen Vàng",
    bg1: "#0B1120",
    bg2: "#1E293B",
    accent: "#F59E0B",
    text: "#F8FAFC",
    muted: "#CBD5E1",
    divider: "rgba(245,158,11,0.25)",
  },
  "sale-red": {
    nameVi: "Bảng Giá Sale Đỏ Nổi",
    bg1: "#7F1D1D",
    bg2: "#991B1B",
    accent: "#FDE047",
    text: "#FFFFFF",
    muted: "#FEE2E2",
    divider: "rgba(255,255,255,0.22)",
  },
  "clean-blue": {
    nameVi: "Chuyên nghiệp Xanh Trắng",
    bg1: "#FFFFFF",
    bg2: "#F1F5F9",
    accent: "#2563EB",
    text: "#0F172A",
    muted: "#475569",
    divider: "rgba(15,23,42,0.12)",
  },
};

export function MenuPriceListBuilderTab({ lang }: MenuPriceListBuilderTabProps) {
  const brand = loadWhiteLabelBrandConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [priceTier, setPriceTier] = useState<"retail" | "wholesale">("retail");
  const [items, setItems] = useState<MenuLineItem[]>(() => {
    const catalog = loadProductCatalog();
    if (catalog.length > 0) {
      return catalog.slice(0, 7).map((p, idx) => ({
        id: p.id,
        name: p.name,
        unit: p.unit,
        priceVnd: p.retailPriceVnd,
        highlight: idx === 0,
      }));
    }
    return [
      { id: "m-1", name: "Sản phẩm chủ lực Best-Seller", unit: "Gói 500g", priceVnd: 185000, highlight: true },
      { id: "m-2", name: "Combo Tiết Kiệm Gia Đình", unit: "Hộp 1kg", priceVnd: 329000 },
      { id: "m-3", name: "Phiên bản Quà Tặng Cao Cấp", unit: "Hộp quà", priceVnd: 450000 },
    ];
  });

  const [menuTitle, setMenuTitle] = useState("BẢNG GIÁ ƯU ĐÃI HÔM NAY");
  const [brandTitle, setBrandTitle] = useState(brand.enabled ? brand.brandName : "SocialFlow Shop");
  const [footerContact, setFooterContact] = useState(
    brand.enabled && brand.hotline
      ? `Hotline/Zalo: ${brand.hotline} · Giao nhanh toàn quốc`
      : "Hotline/Zalo: 0909 888 999 · Freeship đơn từ 299k",
  );
  const [themeId, setThemeId] = useState<MenuThemeId>("minimal-cafe");
  const [layout, setLayout] = useState<MenuLayout>("4:5");
  const [includeVietQr, setIncludeVietQr] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const [newName, setNewName] = useState("");
  const [newUnit, setNewUnit] = useState("Cái / Gói");
  const [newPrice, setNewPrice] = useState("199000");

  useEffect(() => {
    const sync = () => {
      const next = loadWhiteLabelBrandConfig();
      if (next.brandName) setBrandTitle(next.brandName);
      if (next.hotline) {
        setFooterContact(`Hotline/Zalo: ${next.hotline} · Giao nhanh toàn quốc`);
      }
    };
    window.addEventListener(BRAND_UPDATED_EVENT, sync);
    return () => window.removeEventListener(BRAND_UPDATED_EVENT, sync);
  }, []);

  useEffect(() => {
    const consumeHandoff = () => {
      try {
        const raw = window.localStorage.getItem(MENU_HANDOFF_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as MenuLineItem;
        if (!parsed?.name) return;
        window.localStorage.removeItem(MENU_HANDOFF_KEY);
        setItems((prev) => {
          if (prev.some((x) => x.id === parsed.id)) return prev;
          return [parsed, ...prev].slice(0, 10);
        });
        setMenuTitle("FLASH SALE XẢ KHO HÔM NAY");
      } catch {
        // ignore
      }
    };
    consumeHandoff();
    window.addEventListener(MENU_HANDOFF_EVENT, consumeHandoff);
    return () => window.removeEventListener(MENU_HANDOFF_EVENT, consumeHandoff);
  }, []);

  useEffect(() => {
    if (!includeVietQr) {
      setQrDataUrl(null);
      return;
    }
    let cancelled = false;
    void renderVietQrDataUrl({
      amountVnd: 0,
      description: `DAT HANG ${brandTitle}`.slice(0, 36),
      width: 220,
    }).then((res) => {
      if (!cancelled) setQrDataUrl(res.dataUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [includeVietQr, brandTitle]);

  const handleLoadFromCatalog = (tier: "retail" | "wholesale") => {
    setPriceTier(tier);
    const catalog = loadProductCatalog();
    if (catalog.length === 0) return;
    setItems(
      catalog.slice(0, 8).map((p, idx) => ({
        id: `${p.id}-${tier}`,
        name: p.name,
        unit: p.unit,
        priceVnd: tier === "wholesale" ? p.wholesalePriceVnd : p.retailPriceVnd,
        highlight: idx === 0,
      })),
    );
    setMenuTitle(tier === "wholesale" ? "BẢNG GIÁ SỈ & ĐẠI LÝ" : "MENU & BẢNG GIÁ BÁN LẺ");
  };

  const handleAddCustomRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setItems((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        name: newName.trim(),
        unit: newUnit.trim() || "Phần",
        priceVnd: Math.max(0, Number(newPrice) || 0),
      },
    ]);
    setNewName("");
  };

  // Live Canvas Menu Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = 1080;
    const height = layout === "9:16" ? 1920 : 1350;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const th = MENU_THEMES[themeId];
    const render = (qrImg: HTMLImageElement | null) => {
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, th.bg1);
      grad.addColorStop(1, th.bg2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Decorative frame border
      ctx.strokeStyle = th.accent;
      ctx.lineWidth = 8;
      ctx.strokeRect(32, 32, width - 64, height - 64);

      const pad = 88;
      ctx.textAlign = "center";
      ctx.fillStyle = th.accent;
      ctx.font = "800 32px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText((brandTitle || "SHOP MENU").toUpperCase().slice(0, 36), width / 2, 128);

      ctx.fillStyle = th.text;
      ctx.font = "800 62px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText((menuTitle || "BẢNG GIÁ").slice(0, 32), width / 2, 206);

      ctx.fillStyle = th.accent;
      ctx.fillRect(width / 2 - 90, 232, 180, 6);

      // Menu rows
      const maxRows = layout === "9:16" ? 10 : 8;
      const visible = items.slice(0, maxRows);
      const startY = 310;
      const rowStep = Math.min(118, Math.floor((height - 620) / Math.max(1, visible.length)));

      visible.forEach((it, idx) => {
        const y = startY + idx * rowStep;
        if (it.highlight) {
          ctx.fillStyle = th.divider;
          ctx.beginPath();
          ctx.roundRect(pad - 20, y - 42, width - (pad - 20) * 2, rowStep - 16, 14);
          ctx.fill();
        }

        ctx.textAlign = "left";
        ctx.fillStyle = th.text;
        ctx.font = "700 34px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(it.name.slice(0, 34), pad, y);

        ctx.fillStyle = th.muted;
        ctx.font = "500 24px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(it.highlight ? `${it.unit} · ★ Bán chạy nhất` : it.unit, pad, y + 34);

        ctx.textAlign = "right";
        ctx.fillStyle = th.accent;
        ctx.font = "800 38px 'JetBrains Mono', monospace";
        ctx.fillText(formatVnd(it.priceVnd), width - pad, y + 12);

        if (idx < visible.length - 1) {
          ctx.strokeStyle = th.divider;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(pad, y + rowStep - 50);
          ctx.lineTo(width - pad, y + rowStep - 50);
          ctx.stroke();
        }
      });

      // Footer with VietQR + Hotline
      const footY = height - 250;
      ctx.strokeStyle = th.divider;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad, footY - 24);
      ctx.lineTo(width - pad, footY - 24);
      ctx.stroke();

      if (qrImg) {
        const qSize = 156;
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.roundRect(pad, footY, qSize + 18, qSize + 18, 14);
        ctx.fill();
        ctx.drawImage(qrImg, pad + 9, footY + 9, qSize, qSize);

        ctx.textAlign = "left";
        ctx.fillStyle = th.text;
        ctx.font = "800 30px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText("Quét mã VietQR đặt hàng nhanh", pad + qSize + 44, footY + 62);
        ctx.fillStyle = th.muted;
        ctx.font = "600 24px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(footerContact.slice(0, 48), pad + qSize + 44, footY + 108);
        ctx.fillText("Xác nhận đơn ngay · Giao hàng toàn quốc", pad + qSize + 44, footY + 148);
      } else {
        ctx.textAlign = "center";
        ctx.fillStyle = th.text;
        ctx.font = "700 30px 'Plus Jakarta Sans', system-ui, sans-serif";
        ctx.fillText(footerContact.slice(0, 56), width / 2, footY + 86);
      }
    };

    if (qrDataUrl) {
      const img = new Image();
      img.onload = () => render(img);
      img.onerror = () => render(null);
      img.src = qrDataUrl;
    } else {
      render(null);
    }
  }, [items, menuTitle, brandTitle, footerContact, themeId, layout, qrDataUrl]);

  const handleDownloadMenu = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `menu-bang-gia-${layout.replace(":", "x")}.png`;
    a.click();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi" ? "Thiết Kế Menu & Bảng Giá Bán Hàng Kèm VietQR" : "Menu & Price-List Builder"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Kéo thẳng sản phẩm từ Kho Giá để xuất ảnh Menu / Bảng giá sỉ-lẻ chuẩn Story 9:16 hoặc Poster 4:5 (tự đính mã VietQR).
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadMenu}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Tải ảnh Menu HD (.PNG)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
          {/* Quick Sync from Product Catalog */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleLoadFromCatalog("retail")}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg ${
                  priceTier === "retail"
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                }`}
              >
                Nạp Giá Lẻ từ Kho
              </button>
              <button
                type="button"
                onClick={() => handleLoadFromCatalog("wholesale")}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg ${
                  priceTier === "wholesale"
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                }`}
              >
                Nạp Giá Sỉ / Đại Lý
              </button>
            </div>
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(["4:5", "9:16"] as MenuLayout[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setLayout(r)}
                  className={`min-h-[32px] px-2.5 text-xs font-mono font-semibold rounded-md ${
                    layout === r
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {r === "4:5" ? "Poster 4:5" : "Story 9:16"}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={themeId}
              onChange={(e) => setThemeId(e.target.value as MenuThemeId)}
              className="min-h-[38px] px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              {(Object.keys(MENU_THEMES) as MenuThemeId[]).map((k) => (
                <option key={k} value={k}>
                  {MENU_THEMES[k].nameVi}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={brandTitle}
              onChange={(e) => setBrandTitle(e.target.value)}
              placeholder="Tên thương hiệu..."
              className="min-h-[38px] px-2.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <input
              type="text"
              value={menuTitle}
              onChange={(e) => setMenuTitle(e.target.value)}
              placeholder="Tiêu đề bảng giá..."
              className="min-h-[38px] px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={footerContact}
              onChange={(e) => setFooterContact(e.target.value)}
              placeholder="Hotline / Zalo / Địa chỉ..."
              className="flex-1 min-w-[200px] min-h-[38px] px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={includeVietQr}
                onChange={(e) => setIncludeVietQr(e.target.checked)}
                className="rounded text-blue-600"
              />
              <QrCode className="w-3.5 h-3.5 text-blue-600" />
              <span>Đính mã VietQR chân trang</span>
            </label>
          </div>

          {/* Items list */}
          <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
            {items.map((it) => (
              <div
                key={it.id}
                className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs"
              >
                <input
                  type="text"
                  value={it.name}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((x) => (x.id === it.id ? { ...x, name: e.target.value } : x)),
                    )
                  }
                  className="flex-1 min-w-0 min-h-[34px] px-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                />
                <input
                  type="text"
                  value={it.unit}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((x) => (x.id === it.id ? { ...x, unit: e.target.value } : x)),
                    )
                  }
                  className="w-24 min-h-[34px] px-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                />
                <input
                  type="number"
                  value={it.priceVnd}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((x) =>
                        x.id === it.id ? { ...x, priceVnd: Math.max(0, Number(e.target.value) || 0) } : x,
                      ),
                    )
                  }
                  className="w-24 min-h-[34px] px-2 font-mono text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                />
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                  aria-label="Xóa dòng"
                  className="p-1.5 text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddCustomRow} className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Tên món / sản phẩm mới..."
              className="sm:col-span-5 min-h-[38px] px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <input
              type="text"
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value)}
              placeholder="Đơn vị"
              className="sm:col-span-3 min-h-[38px] px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <input
              type="number"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder="Giá VND"
              className="sm:col-span-2 min-h-[38px] px-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <button
              type="submit"
              className="sm:col-span-2 min-h-[38px] inline-flex items-center justify-center gap-1 px-3 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm</span>
            </button>
          </form>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Xem trước ảnh Menu ({layout === "9:16" ? "1080×1920" : "1080×1350"})
          </div>
          <div className="bg-slate-950 rounded-xl p-3 flex justify-center">
            <canvas ref={canvasRef} className="w-full max-w-[310px] h-auto rounded-lg shadow-md" />
          </div>
        </div>
      </div>
    </div>
  );
}
