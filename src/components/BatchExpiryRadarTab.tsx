import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Film,
  PackageCheck,
  Plus,
  Trash2,
} from "lucide-react";
import type { Language } from "../types/app";
import { handoffExpiryBatchToMenu, handoffExpiryBatchToVideo } from "../utils/crossToolBridge";
import { formatVnd, loadProductCatalog } from "../utils/productCatalog";

interface BatchExpiryRadarTabProps {
  lang: Language;
}

const BATCH_EXPIRY_KEY = "socialflow_batch_expiry_v1";

interface InventoryBatch {
  id: string;
  batchCode: string;
  productName: string;
  qtyRemaining: number;
  unitCostVnd: number;
  mfgDate: string;
  expDate: string;
  warehouseNote: string;
}

function addDaysIso(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

const DEFAULT_BATCHES: InventoryBatch[] = [
  {
    id: "bat-1",
    batchCode: "LO-2601-A",
    productName: "ROAR Robusta House Blend 500g",
    qtyRemaining: 28,
    unitCostVnd: 86_000,
    mfgDate: addDaysIso(-168),
    expDate: addDaysIso(12),
    warehouseNote: "Kệ A1 — Ưu tiên xuất Flash Sale / Tặng kèm",
  },
  {
    id: "bat-2",
    batchCode: "LO-2603-B",
    productName: "ROAR Espresso Gold 500g",
    qtyRemaining: 64,
    unitCostVnd: 112_000,
    mfgDate: addDaysIso(-135),
    expDate: addDaysIso(45),
    warehouseNote: "Kệ A2 — Đẩy combo sỉ quán tuần này",
  },
  {
    id: "bat-3",
    batchCode: "LO-2609-C",
    productName: "Hộp Quà Cà Phê Phin Giấy 10 Gói",
    qtyRemaining: 110,
    unitCostVnd: 95_000,
    mfgDate: addDaysIso(-20),
    expDate: addDaysIso(160),
    warehouseNote: "Kho mát — An toàn",
  },
];

function loadBatches(): InventoryBatch[] {
  if (typeof window === "undefined") return DEFAULT_BATCHES;
  try {
    const raw = window.localStorage.getItem(BATCH_EXPIRY_KEY);
    if (!raw) return DEFAULT_BATCHES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_BATCHES;
  } catch {
    return DEFAULT_BATCHES;
  }
}

function getDaysLeft(expIso: string): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const exp = new Date(expIso);
  exp.setHours(0, 0, 0, 0);
  return Math.round((exp.getTime() - now.getTime()) / 86_400_000);
}

export function BatchExpiryRadarTab({ lang }: BatchExpiryRadarTabProps) {
  const catalog = useMemo(() => loadProductCatalog(), []);
  const [batches, setBatches] = useState<InventoryBatch[]>(() => loadBatches());
  const [filter, setFilter] = useState<"all" | "urgent" | "warning" | "safe">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add batch inputs
  const [batchCode, setBatchCode] = useState(`LO-${new Date().getFullYear().toString().slice(-2)}${String(new Date().getMonth() + 1).padStart(2, "0")}-X`);
  const [productName, setProductName] = useState(catalog[0]?.name || "");
  const [qtyRemaining, setQtyRemaining] = useState(50);
  const [unitCostVnd, setUnitCostVnd] = useState(catalog[0]?.unitCostVnd || 95_000);
  const [mfgDate, setMfgDate] = useState(addDaysIso(0));
  const [expDate, setExpDate] = useState(addDaysIso(180));
  const [warehouseNote, setWarehouseNote] = useState("");

  const persist = (next: InventoryBatch[]) => {
    setBatches(next);
    try {
      window.localStorage.setItem(BATCH_EXPIRY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const enriched = useMemo(() => {
    return batches
      .map((b) => {
        const daysLeft = getDaysLeft(b.expDate);
        const stockValueVnd = b.qtyRemaining * b.unitCostVnd;
        const level: "urgent" | "warning" | "safe" =
          daysLeft <= 15 ? "urgent" : daysLeft <= 60 ? "warning" : "safe";
        return { ...b, daysLeft, stockValueVnd, level };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [batches]);

  const metrics = useMemo(() => {
    let totalCapitalVnd = 0;
    let atRiskCapitalVnd = 0;
    let urgentCount = 0;
    let warningCount = 0;
    for (const b of enriched) {
      totalCapitalVnd += b.stockValueVnd;
      if (b.level === "urgent") {
        atRiskCapitalVnd += b.stockValueVnd;
        urgentCount += 1;
      } else if (b.level === "warning") {
        atRiskCapitalVnd += b.stockValueVnd;
        warningCount += 1;
      }
    }
    return { totalCapitalVnd, atRiskCapitalVnd, urgentCount, warningCount };
  }, [enriched]);

  const filtered = useMemo(() => {
    if (filter === "all") return enriched;
    return enriched.filter((b) => b.level === filter);
  }, [enriched, filter]);

  const handleAddBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) return;
    const item: InventoryBatch = {
      id: `bat-${Date.now()}`,
      batchCode: batchCode.trim() || `LO-${Date.now().toString().slice(-4)}`,
      productName: productName.trim(),
      qtyRemaining: Math.max(0, qtyRemaining),
      unitCostVnd: Math.max(0, unitCostVnd),
      mfgDate,
      expDate,
      warehouseNote: warehouseNote.trim() || "Kho chính",
    };
    persist([item, ...batches]);
    setWarehouseNote("");
  };

  const adjustQty = (id: string, delta: number) => {
    persist(
      batches.map((b) =>
        b.id === id ? { ...b, qtyRemaining: Math.max(0, b.qtyRemaining + delta) } : b,
      ),
    );
  };

  const handleCopyClearancePost = async (b: InventoryBatch & { daysLeft: number }) => {
    const discount = b.daysLeft <= 15 ? 40 : 25;
    const text = `⚡ FLASH SALE XẢ KHO HÔM NAY — GIẢM NGAY ${discount}%\n\nShop còn đúng ${b.qtyRemaining} suất ${b.productName} (Lô ${b.batchCode}, hạn dùng tới ${b.expDate}).\nHàng chuẩn mới nguyên seal, ưu tiên trợ giá cực sâu cho khách đặt sớm trong hôm nay để dọn kho nhập lô mới!\n\n👉 Comment "LẤY + SĐT" hoặc nhắn tin ngay để giữ suất (hết ${b.qtyRemaining} suất em xin phép đóng deal ạ).`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(b.id);
      window.setTimeout(() => setCopiedId((p) => (p === b.id ? null : p)), 2000);
    } catch {
      // ignore
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ["Mã lô", "Sản phẩm", "SL tồn", "Giá vốn", "Tổng vốn tồn", "NSX", "HSD", "Còn lại (ngày)"],
      ...enriched.map((b) => [
        b.batchCode,
        `"${b.productName.replace(/"/g, '""')}"`,
        String(b.qtyRemaining),
        String(b.unitCostVnd),
        String(b.stockValueVnd),
        b.mfgDate,
        b.expDate,
        String(b.daysLeft),
      ]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ton-kho-can-date-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {lang === "vi"
                ? "Quản Lý Lô Hàng & Cảnh Báo Cận Date (FEFO)"
                : "Inventory Batch Stock & Expiry Radar"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tự động xếp ưu tiên lô sắp hết hạn trước (FEFO), đo vốn tồn đọng và tạo sẵn bài Flash Sale xả kho 1 chạm.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg whitespace-nowrap shrink-0 self-start"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Xuất bảng lô hàng CSV</span>
        </button>
      </div>

      {/* 3 KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tổng giá trị vốn đang tồn kho</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatVnd(metrics.totalCapitalVnd)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {enriched.length} lô hàng đang theo dõi
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Vốn nằm ở lô cận date (≤60 ngày)</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {formatVnd(metrics.atRiskCapitalVnd)}
          </p>
          <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
            {metrics.urgentCount} lô gấp (≤15 ngày) · {metrics.warningCount} lô cần đẩy sớm
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Nguyên tắc xuất kho khuyến nghị</p>
          <p className="mt-1.5 text-base font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <PackageCheck className="w-4 h-4" />
            <span>FEFO — Hết hạn trước xuất trước</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Danh sách bên dưới tự động xếp lô cận nhất lên đầu
          </p>
        </div>
      </div>

      {/* Add New Batch Form */}
      <form
        onSubmit={handleAddBatch}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Nhập lô hàng mới</h3>
          {catalog.length > 0 && (
            <select
              aria-label="Chọn sản phẩm từ kho"
              defaultValue=""
              onChange={(e) => {
                const p = catalog.find((x) => x.id === e.target.value);
                if (!p) return;
                setProductName(p.name);
                if (p.unitCostVnd) setUnitCostVnd(p.unitCostVnd);
              }}
              className="min-h-[38px] px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-lg"
            >
              <option value="" disabled>
                Nạp nhanh tên & giá vốn từ Kho SP...
              </option>
              {catalog.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <input
            type="text"
            placeholder="Mã lô"
            value={batchCode}
            onChange={(e) => setBatchCode(e.target.value)}
            className="min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
          <input
            type="text"
            required
            placeholder="Tên sản phẩm"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            className="lg:col-span-2 min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
          <input
            type="number"
            min={1}
            placeholder="SL nhập"
            value={qtyRemaining}
            onChange={(e) => setQtyRemaining(Number(e.target.value) || 0)}
            className="min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
          <input
            type="date"
            aria-label="Ngày sản xuất"
            value={mfgDate}
            onChange={(e) => setMfgDate(e.target.value)}
            className="min-h-[40px] px-2.5 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
          <input
            type="date"
            aria-label="Hạn sử dụng"
            value={expDate}
            onChange={(e) => setExpDate(e.target.value)}
            className="min-h-[40px] px-2.5 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="number"
            step={1000}
            placeholder="Giá vốn/đv (VND)"
            value={unitCostVnd}
            onChange={(e) => setUnitCostVnd(Number(e.target.value) || 0)}
            className="sm:w-44 min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
          <input
            type="text"
            placeholder="Vị trí kệ / Ghi chú kho..."
            value={warehouseNote}
            onChange={(e) => setWarehouseNote(e.target.value)}
            className="flex-1 min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
          <button
            type="submit"
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm lô vào kho</span>
          </button>
        </div>
      </form>

      {/* Filter & Batch Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto no-scrollbar mobile-scroll-tabs self-start max-w-full">
          {(
            [
              { id: "all", label: `Tất cả (${enriched.length})` },
              { id: "urgent", label: `Nguy cấp ≤15 ngày (${metrics.urgentCount})` },
              { id: "warning", label: `Cận date 16–60 ngày (${metrics.warningCount})` },
              { id: "safe", label: `An toàn >60 ngày (${enriched.filter((x) => x.level === "safe").length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[38px] px-3 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3 font-medium">Lô · Sản phẩm</th>
                <th className="py-2.5 px-2 font-medium text-right">Tồn kho</th>
                <th className="py-2.5 px-2 font-medium text-right">Vốn tồn</th>
                <th className="py-2.5 px-2 font-medium">NSX · Hạn sử dụng</th>
                <th className="py-2.5 pl-2 text-right">Xuất kho & Xả hàng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-3">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{b.productName}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{b.batchCode}</span> · {b.warehouseNote}
                    </p>
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {b.qtyRemaining}
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {formatVnd(b.stockValueVnd)}
                  </td>
                  <td className="py-3 px-2 font-mono tabular-nums">
                    <p className="text-slate-800 dark:text-slate-200">
                      {b.mfgDate} → {b.expDate}
                    </p>
                    <p
                      className={`text-[11px] font-semibold ${
                        b.level === "urgent"
                          ? "text-red-600 dark:text-red-400"
                          : b.level === "warning"
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-700 dark:text-emerald-400"
                      }`}
                    >
                      {b.daysLeft < 0
                        ? `Đã quá hạn ${Math.abs(b.daysLeft)} ngày`
                        : `Còn ${b.daysLeft} ngày`}
                    </p>
                  </td>
                  <td className="py-3 pl-2 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => adjustQty(b.id, -1)}
                        className="min-h-[34px] px-2 text-[11px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-md"
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustQty(b.id, -10)}
                        className="min-h-[34px] px-2 text-[11px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-md"
                      >
                        -10
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyClearancePost(b)}
                        className="min-h-[34px] inline-flex items-center gap-1 px-2.5 text-[11px] font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 rounded-md"
                      >
                        {copiedId === b.id ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedId === b.id ? "Đã copy bài" : "Bài Flash Sale"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handoffExpiryBatchToVideo({
                            productName: b.productName,
                            batchCode: b.batchCode,
                            expiryDate: b.expDate,
                            remainingQty: b.qtyRemaining,
                            unit: "sp",
                            unitCostVnd: b.unitCostVnd,
                            discountPct: b.level === "urgent" ? 40 : 25,
                          })
                        }
                        title="Đẩy thẳng kịch bản xả kho sang Tạo Video Nội Bộ"
                        className="min-h-[34px] inline-flex items-center gap-1 px-2 text-[11px] font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 rounded-md"
                      >
                        <Film className="w-3 h-3" />
                        <span>Video</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const disc = b.level === "urgent" ? 40 : 25;
                          const clearancePrice =
                            Math.max(10_000, Math.round((b.unitCostVnd * 1.15) / 1000) * 1000);
                          handoffExpiryBatchToMenu({
                            productName: b.productName,
                            unit: "Gói",
                            clearancePriceVnd: clearancePrice,
                            discountPct: disc,
                          });
                        }}
                        title="Thêm sản phẩm giảm giá xả kho lên đầu Bảng Giá VietQR"
                        className="min-h-[34px] inline-flex items-center gap-1 px-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 rounded-md"
                      >
                        <FileSpreadsheet className="w-3 h-3" />
                        <span>Bảng Giá</span>
                      </button>
                      <button
                        type="button"
                        aria-label="Xóa lô hàng"
                        onClick={() => persist(batches.filter((x) => x.id !== b.id))}
                        className="p-1.5 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
