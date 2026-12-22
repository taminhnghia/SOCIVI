import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BellRing,
  Download,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type { Language } from "../types/app";
import { sendHotLeadAlert } from "../utils/hotLeadAlerts";
import { formatVnd, loadProductCatalog } from "../utils/productCatalog";

export interface SkuInventoryItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  stockQty: number;
  lowStockThreshold: number;
  costVnd: number;
  retailVnd: number;
  updatedAt: string;
}

interface StockMovementRecord {
  id: string;
  sku: string;
  name: string;
  type: "in" | "out" | "order_deduct";
  delta: number;
  afterQty: number;
  note: string;
  createdAt: string;
}

const INVENTORY_STORAGE_KEY = "socialflow_sku_inventory_v1";
const MOVEMENTS_STORAGE_KEY = "socialflow_sku_movements_v1";

function buildInitialInventory(): SkuInventoryItem[] {
  const catalog = loadProductCatalog();
  if (catalog.length > 0) {
    return catalog.map((p, idx) => ({
      id: p.id || `sku-${idx + 1}`,
      sku: p.sku || `SKU-${100 + idx}`,
      name: p.name,
      category: p.category || "Sản phẩm chính",
      unit: p.unit || "Gói",
      stockQty: idx === 1 ? 6 : 24 + idx * 8,
      lowStockThreshold: 10,
      costVnd: Math.round((p.retailPriceVnd || 220_000) * 0.52),
      retailVnd: p.retailPriceVnd || 220_000,
      updatedAt: "Hôm nay",
    }));
  }
  return [
    {
      id: "sku-robusta-1kg",
      sku: "ROAR-RB-1KG",
      name: "Robusta Honey Rang Mộc 1kg",
      category: "Cà phê hạt",
      unit: "Túi 1kg",
      stockQty: 38,
      lowStockThreshold: 15,
      costVnd: 145_000,
      retailVnd: 265_000,
      updatedAt: "Hôm nay",
    },
    {
      id: "sku-arabica-500g",
      sku: "ROAR-AR-500",
      name: "Arabica Cầu Đất Medium Roast 500g",
      category: "Cà phê hạt",
      unit: "Túi 500g",
      stockQty: 7,
      lowStockThreshold: 12,
      costVnd: 118_000,
      retailVnd: 225_000,
      updatedAt: "Hôm nay",
    },
    {
      id: "sku-espresso-blend",
      sku: "ROAR-ESP-1KG",
      name: "Espresso Signature Blend (Pha Máy) 1kg",
      category: "Cà phê pha máy",
      unit: "Túi 1kg",
      stockQty: 5,
      lowStockThreshold: 10,
      costVnd: 162_000,
      retailVnd: 295_000,
      updatedAt: "Hôm nay",
    },
    {
      id: "sku-box-packaging",
      sku: "PKG-BAG-VALVE",
      name: "Túi Kraft Van 1 Chiều 500g (Vật tư đóng gói)",
      category: "Vật tư bao bì",
      unit: "Cái",
      stockQty: 185,
      lowStockThreshold: 80,
      costVnd: 4_800,
      retailVnd: 0,
      updatedAt: "Hôm nay",
    },
  ];
}

function loadInventory(): SkuInventoryItem[] {
  try {
    const raw = window.localStorage.getItem(INVENTORY_STORAGE_KEY);
    if (!raw) return buildInitialInventory();
    const parsed = JSON.parse(raw) as SkuInventoryItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : buildInitialInventory();
  } catch {
    return buildInitialInventory();
  }
}

function loadMovements(): StockMovementRecord[] {
  try {
    const raw = window.localStorage.getItem(MOVEMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StockMovementRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

interface SkuInventoryTabProps {
  lang: Language;
}

export function SkuInventoryTab({ lang }: SkuInventoryTabProps) {
  const [items, setItems] = useState<SkuInventoryItem[]>(() => loadInventory());
  const [movements, setMovements] = useState<StockMovementRecord[]>(() => loadMovements());
  const [filterMode, setFilterMode] = useState<"all" | "low" | "healthy">("all");
  const [search, setSearch] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [alertNotice, setAlertNotice] = useState<string | null>(null);

  // New SKU Form
  const [newSku, setNewSku] = useState("");
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Sản phẩm chính");
  const [newUnit, setNewUnit] = useState("Gói");
  const [newQty, setNewQty] = useState(20);
  const [newThreshold, setNewThreshold] = useState(10);
  const [newCost, setNewCost] = useState(120_000);
  const [newRetail, setNewRetail] = useState(240_000);

  useEffect(() => {
    try {
      window.localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MOVEMENTS_STORAGE_KEY, JSON.stringify(movements.slice(0, 80)));
    } catch {
      // ignore
    }
  }, [movements]);

  const lowStockItems = useMemo(
    () => items.filter((item) => item.stockQty <= item.lowStockThreshold),
    [items],
  );

  const summary = useMemo(() => {
    const totalUnits = items.reduce((s, i) => s + i.stockQty, 0);
    const totalCostValue = items.reduce((s, i) => s + i.stockQty * i.costVnd, 0);
    const totalRetailValue = items.reduce((s, i) => s + i.stockQty * i.retailVnd, 0);
    return { totalUnits, totalCostValue, totalRetailValue, lowCount: lowStockItems.length };
  }, [items, lowStockItems.length]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const isLow = item.stockQty <= item.lowStockThreshold;
      if (filterMode === "low" && !isLow) return false;
      if (filterMode === "healthy" && isLow) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [items, filterMode, search]);

  const adjustStock = (
    item: SkuInventoryItem,
    delta: number,
    type: StockMovementRecord["type"],
    note: string,
  ) => {
    const nextQty = Math.max(0, item.stockQty + delta);
    const nowStr = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    setItems((prev) =>
      prev.map((row) =>
        row.id === item.id ? { ...row, stockQty: nextQty, updatedAt: `Hôm nay ${nowStr}` } : row,
      ),
    );
    setMovements((prev) =>
      [
        {
          id: `mv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          sku: item.sku,
          name: item.name,
          type,
          delta,
          afterQty: nextQty,
          note,
          createdAt: new Date().toLocaleString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
            day: "2-digit",
            month: "2-digit",
          }),
        },
        ...prev,
      ].slice(0, 80),
    );
  };

  const handleAddSku = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const skuCode =
      newSku.trim().toUpperCase() || `SKU-${Math.floor(1000 + Math.random() * 8999)}`;
    const created: SkuInventoryItem = {
      id: `sku-${Date.now()}`,
      sku: skuCode,
      name: newName.trim(),
      category: newCategory.trim() || "Sản phẩm",
      unit: newUnit.trim() || "Cái",
      stockQty: Math.max(0, Math.round(newQty)),
      lowStockThreshold: Math.max(0, Math.round(newThreshold)),
      costVnd: Math.max(0, Math.round(newCost)),
      retailVnd: Math.max(0, Math.round(newRetail)),
      updatedAt: "Vừa thêm",
    };
    setItems((prev) => [created, ...prev]);
    setMovements((prev) => [
      {
        id: `mv-${Date.now()}`,
        sku: created.sku,
        name: created.name,
        type: "in",
        delta: created.stockQty,
        afterQty: created.stockQty,
        note: "Khởi tạo mã hàng tồn kho ban đầu",
        createdAt: new Date().toLocaleString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
          day: "2-digit",
          month: "2-digit",
        }),
      },
      ...prev,
    ]);
    setNewSku("");
    setNewName("");
    setShowAddForm(false);
  };

  const handleSendLowStockTelegram = async () => {
    if (lowStockItems.length === 0) {
      setAlertNotice("Hiện tất cả SKU đều đang ở mức tồn kho an toàn.");
      return;
    }
    const listText = lowStockItems
      .map((i) => `${i.sku} (${i.name}): còn ${i.stockQty}/${i.lowStockThreshold} ${i.unit}`)
      .join(" | ");
    await sendHotLeadAlert({
      authorName: `Cảnh báo Tồn kho thấp (${lowStockItems.length} SKU)`,
      phone: "INVENTORY-ALERT",
      intentSummary: listText,
      postTitle: "SocialFlow SKU Inventory Radar",
    });
    setAlertNotice(
      `Đã gửi cảnh báo ${lowStockItems.length} mã sắp hết hàng về kênh Telegram / Webhook quản trị.`,
    );
  };

  const handleExportCsv = () => {
    const header = ["SKU", "Ten San Pham", "Danh Muc", "Don Vi", "Ton Kho", "Nguong Canh Bao", "Gia Von VND", "Gia Ban VND", "Von Ton Kho VND"];
    const rows = items.map((i) => [
      i.sku,
      `"${i.name.replace(/"/g, '""')}"`,
      `"${i.category.replace(/"/g, '""')}"`,
      i.unit,
      i.stockQty,
      i.lowStockThreshold,
      i.costVnd,
      i.retailVnd,
      i.stockQty * i.costVnd,
    ]);
    const csv = "\uFEFF" + [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `socialflow-ton-kho-sku-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Low Stock Alert Banner */}
      {lowStockItems.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs">
              <div className="font-bold text-amber-950">
                Có {lowStockItems.length} mã hàng chạm hoặc dưới ngưỡng tồn tối thiểu
              </div>
              <div className="text-amber-800 mt-0.5">
                {lowStockItems
                  .slice(0, 3)
                  .map((i) => `${i.sku}: còn ${i.stockQty} ${i.unit}`)
                  .join(" · ")}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSendLowStockTelegram()}
            className="min-h-[36px] px-3.5 text-xs font-semibold text-amber-950 bg-amber-200 hover:bg-amber-300 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <BellRing className="w-3.5 h-3.5" />
            <span>Báo Telegram nhập hàng</span>
          </button>
        </div>
      )}

      {/* Summary & Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-950">
              {lang === "vi"
                ? "Quản Lý Tồn Kho SKU & Cảnh Báo Sắp Hết Hàng"
                : "SKU Inventory & Low-Stock Alert Ledger"}
            </h2>
            <p className="text-xs text-slate-500">
              Theo dõi số lượng thực tế, định mức cảnh báo nhập hàng, giá trị vốn tồn kho theo COGS và nhật ký xuất nhập.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[38px] px-3.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="min-h-[38px] px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm mã SKU mới</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs">
          <div>
            <div className="text-slate-500">Tổng số mã / Đơn vị tồn</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-950">
              {items.length} SKU · {summary.totalUnits} đv
            </div>
          </div>
          <div>
            <div className="text-slate-500">Cảnh báo sắp hết</div>
            <div
              className={`text-lg font-bold font-mono tabular-nums ${
                summary.lowCount > 0 ? "text-red-600" : "text-emerald-700"
              }`}
            >
              {summary.lowCount} mã cần nhập
            </div>
          </div>
          <div>
            <div className="text-slate-500">Tổng vốn nằm trong kho (COGS)</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-950">
              {formatVnd(summary.totalCostValue)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Giá trị bán lẻ ước tính</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-700">
              {formatVnd(summary.totalRetailValue)}
            </div>
          </div>
        </div>

        {alertNotice && (
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800 font-medium">
            {alertNotice}
          </div>
        )}

        {showAddForm && (
          <form
            onSubmit={handleAddSku}
            className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
          >
            <input
              type="text"
              value={newSku}
              onChange={(e) => setNewSku(e.target.value)}
              placeholder="Mã SKU (VD: ROAR-01)"
              className="min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg font-mono"
            />
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Tên sản phẩm / Nguyên liệu *"
              className="min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="Danh mục"
              className="min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value)}
              placeholder="Đơn vị tính (Túi, Hộp, Kg)"
              className="min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg"
            />
            <label className="space-y-1">
              <span className="text-slate-500">Tồn đầu kỳ</span>
              <input
                type="number"
                min={0}
                value={newQty}
                onChange={(e) => setNewQty(Number(e.target.value))}
                className="w-full min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Ngưỡng cảnh báo thấp</span>
              <input
                type="number"
                min={0}
                value={newThreshold}
                onChange={(e) => setNewThreshold(Number(e.target.value))}
                className="w-full min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Giá vốn COGS (VNĐ)</span>
              <input
                type="number"
                min={0}
                value={newCost}
                onChange={(e) => setNewCost(Number(e.target.value))}
                className="w-full min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-500">Giá bán lẻ (VNĐ)</span>
              <input
                type="number"
                min={0}
                value={newRetail}
                onChange={(e) => setNewRetail(Number(e.target.value))}
                className="w-full min-h-[38px] px-3 bg-white border border-slate-200 rounded-lg font-mono"
              />
            </label>
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
              >
                Lưu mã SKU vào kho
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {[
            { id: "all", label: `Tất cả (${items.length})` },
            { id: "low", label: `Sắp hết (${lowStockItems.length})` },
            { id: "healthy", label: `An toàn (${items.length - lowStockItems.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id as "all" | "low" | "healthy")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                filterMode === tab.id
                  ? "bg-white text-slate-950 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã SKU, tên sản phẩm..."
            className="w-full min-h-[38px] pl-9 pr-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
      </div>

      {/* High-Density Inventory Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <th className="py-2.5 px-4 font-semibold">Mã SKU & Sản phẩm</th>
              <th className="py-2.5 px-3 font-semibold text-right">Tồn kho</th>
              <th className="py-2.5 px-3 font-semibold text-right">Ngưỡng tối thiểu</th>
              <th className="py-2.5 px-3 font-semibold text-right">Giá vốn COGS</th>
              <th className="py-2.5 px-3 font-semibold text-right">Tổng vốn tồn</th>
              <th className="py-2.5 px-3 font-semibold">Trạng thái</th>
              <th className="py-2.5 px-4 font-semibold text-right">Nhập / Xuất nhanh</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredItems.map((item) => {
              const isLow = item.stockQty <= item.lowStockThreshold;
              return (
                <tr key={item.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-950">{item.name}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {item.sku} · {item.category} · {item.unit}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-950">
                    {item.stockQty}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500">
                    {item.lowStockThreshold}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                    {formatVnd(item.costVnd)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatVnd(item.stockQty * item.costVnd)}
                  </td>
                  <td className="py-3 px-3 font-semibold">
                    {isLow ? (
                      <span className="text-red-600">Cần nhập thêm</span>
                    ) : (
                      <span className="text-emerald-700">Đủ hàng</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => adjustStock(item, -1, "order_deduct", "Trừ kho theo đơn bán lẻ")}
                        className="min-h-[30px] px-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded inline-flex items-center gap-0.5"
                        title="Trừ 1 đơn vị (Xuất bán)"
                      >
                        <Minus className="w-3 h-3" />
                        <span>1</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustStock(item, 10, "in", "Nhập lô hàng mới (+10)")}
                        className="min-h-[30px] px-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded inline-flex items-center gap-0.5"
                        title="Nhập nhanh +10"
                      >
                        <Plus className="w-3 h-3" />
                        <span>10</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((r) => r.id !== item.id))}
                        className="min-h-[30px] px-1.5 text-slate-400 hover:text-red-600 rounded"
                        title="Xóa mã SKU"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredItems.length === 0 && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">
                  <Package className="w-6 h-6 mx-auto mb-1 text-slate-400" />
                  Không tìm thấy mã SKU phù hợp.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Recent Stock Movements */}
      {movements.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-900">
            Nhật ký xuất / nhập kho gần nhất ({movements.length})
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {movements.slice(0, 8).map((mv) => (
              <div key={mv.id} className="py-2 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  {mv.delta >= 0 ? (
                    <ArrowUpRight className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                  <div className="truncate">
                    <span className="font-mono font-semibold text-slate-900">{mv.sku}</span>
                    <span className="text-slate-500"> · {mv.note}</span>
                  </div>
                </div>
                <div className="font-mono tabular-nums shrink-0 text-right">
                  <span className={mv.delta >= 0 ? "text-emerald-700 font-bold" : "text-red-600 font-bold"}>
                    {mv.delta >= 0 ? `+${mv.delta}` : mv.delta}
                  </span>
                  <span className="text-slate-400"> (Tồn: {mv.afterQty}) · {mv.createdAt}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
