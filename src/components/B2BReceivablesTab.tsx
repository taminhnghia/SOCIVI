import React, { useMemo, useState } from "react";
import { Check, CheckCircle2, Copy, Download, Plus, QrCode, Trash2, Wallet } from "lucide-react";
import type { Language } from "../types/app";
import { loadWhiteLabelBrandConfig } from "../utils/brandConfig";
import { formatVnd } from "../utils/productCatalog";
import { renderVietQrDataUrl } from "../utils/vietQrGenerator";

interface B2BReceivablesTabProps {
  lang: Language;
}

const RECEIVABLES_KEY = "socialflow_b2b_receivables_v1";

type ReminderTone = "gentle" | "standard" | "firm";

interface ReceivableItem {
  id: string;
  invoiceCode: string;
  partnerName: string;
  phone: string;
  totalVnd: number;
  paidVnd: number;
  dueDate: string;
  termDays: number;
  note: string;
}

function offsetIso(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

const DEFAULT_RECEIVABLES: ReceivableItem[] = [
  {
    id: "rec-1",
    invoiceCode: "CN-2026-014",
    partnerName: "Quán Cà Phê Mộc — Quận 3",
    phone: "0908 441 229",
    totalVnd: 12_500_000,
    paidVnd: 5_000_000,
    dueDate: offsetIso(-3),
    termDays: 15,
    note: "Lô 50kg Espresso Gold đợt 1",
  },
  {
    id: "rec-2",
    invoiceCode: "CN-2026-019",
    partnerName: "Đại lý Nguyên Liệu Bình Dương",
    phone: "0937 882 104",
    totalVnd: 24_000_000,
    paidVnd: 10_000_000,
    dueDate: offsetIso(2),
    termDays: 15,
    note: "Công nợ 15 ngày đối tác cấp 1",
  },
  {
    id: "rec-3",
    invoiceCode: "CN-2026-022",
    partnerName: "Chuỗi Bánh Ngọt & Tea Thủ Đức",
    phone: "0919 652 330",
    totalVnd: 9_800_000,
    paidVnd: 0,
    dueDate: offsetIso(11),
    termDays: 30,
    note: "Giao định kỳ đầu tháng",
  },
];

function loadReceivables(): ReceivableItem[] {
  if (typeof window === "undefined") return DEFAULT_RECEIVABLES;
  try {
    const raw = window.localStorage.getItem(RECEIVABLES_KEY);
    if (!raw) return DEFAULT_RECEIVABLES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_RECEIVABLES;
  } catch {
    return DEFAULT_RECEIVABLES;
  }
}

function daysUntilDue(dueIso: string): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const due = new Date(dueIso);
  due.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - now.getTime()) / 86_400_000);
}

export function B2BReceivablesTab({ lang }: B2BReceivablesTabProps) {
  const brand = loadWhiteLabelBrandConfig();
  const [items, setItems] = useState<ReceivableItem[]>(() => loadReceivables());
  const [filter, setFilter] = useState<"all" | "overdue" | "soon" | "paid">("all");
  const [tone, setTone] = useState<ReminderTone>("gentle");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeQr, setActiveQr] = useState<{ item: ReceivableItem; dataUrl: string } | null>(null);

  // Add form state
  const [partnerName, setPartnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [totalVnd, setTotalVnd] = useState(10_000_000);
  const [paidVnd, setPaidVnd] = useState(3_000_000);
  const [termDays, setTermDays] = useState(15);
  const [note, setNote] = useState("");

  const persist = (next: ReceivableItem[]) => {
    setItems(next);
    try {
      window.localStorage.setItem(RECEIVABLES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const enriched = useMemo(() => {
    return items.map((item) => {
      const remaining = Math.max(0, item.totalVnd - item.paidVnd);
      const diff = daysUntilDue(item.dueDate);
      const status =
        remaining <= 0
          ? "paid"
          : diff < 0
            ? "overdue"
            : diff <= 3
              ? "soon"
              : "active";
      return { ...item, remaining, diff, status };
    });
  }, [items]);

  const summary = useMemo(() => {
    let totalOutstanding = 0;
    let overdueVnd = 0;
    let collectedVnd = 0;
    let overdueCount = 0;
    for (const r of enriched) {
      totalOutstanding += r.remaining;
      collectedVnd += r.paidVnd;
      if (r.status === "overdue") {
        overdueVnd += r.remaining;
        overdueCount += 1;
      }
    }
    return { totalOutstanding, overdueVnd, collectedVnd, overdueCount };
  }, [enriched]);

  const filtered = useMemo(() => {
    if (filter === "all") return enriched;
    return enriched.filter((x) => x.status === filter);
  }, [enriched, filter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerName.trim()) return;
    const nextItem: ReceivableItem = {
      id: `rec-${Date.now()}`,
      invoiceCode: `CN-${new Date().getFullYear()}-${String(items.length + 25).padStart(3, "0")}`,
      partnerName: partnerName.trim(),
      phone: phone.trim() || "0900 000 000",
      totalVnd: Math.max(0, totalVnd),
      paidVnd: Math.max(0, Math.min(totalVnd, paidVnd)),
      dueDate: offsetIso(termDays),
      termDays,
      note: note.trim() || "Công nợ giao sỉ",
    };
    persist([nextItem, ...items]);
    setPartnerName("");
    setPhone("");
    setNote("");
  };

  const handleRecordPayment = (id: string, amountToAdd: number) => {
    persist(
      items.map((item) =>
        item.id === id
          ? { ...item, paidVnd: Math.min(item.totalVnd, item.paidVnd + amountToAdd) }
          : item,
      ),
    );
  };

  const buildReminderMessage = (item: ReceivableItem & { remaining: number; diff: number }) => {
    const shop = brand.brandName || "SocialFlow";
    if (tone === "gentle") {
      return `Dạ chào anh/chị bên ${item.partnerName}, em bên ${shop} gửi đối chiếu nhẹ phiếu công nợ ${item.invoiceCode} (hạn thanh toán ${item.dueDate}). Số tiền còn lại là ${formatVnd(item.remaining)}. Anh/chị tiện lúc nào chuyển giúp em theo mã VietQR đính kèm để em lên lịch giao đợt hàng mới ưu tiên nhé. Cảm ơn anh/chị rất nhiều ạ!`;
    }
    if (tone === "standard") {
      return `Chào anh/chị ${item.partnerName}, ${shop} xin thông báo khoản công nợ mã ${item.invoiceCode} đến hạn ngày ${item.dueDate} với số tiền còn lại là ${formatVnd(item.remaining)}. Nhờ anh/chị hoàn tất thanh toán theo mã VietQR bên dưới trong hôm nay và gửi giúp em ảnh xác nhận để kế toán gạch nợ ạ.`;
    }
    return `Kính gửi anh/chị ${item.partnerName}, phiếu công nợ ${item.invoiceCode} trị giá còn lại ${formatVnd(item.remaining)} đã quá hạn ${Math.abs(item.diff)} ngày (hạn ${item.dueDate}). Mong anh/chị ưu tiên xử lý thanh toán qua VietQR trong ngày hôm nay để tránh gián đoạn chính sách chiết khấu & tiến độ giao đơn tiếp theo của ${shop}. Trân trọng!`;
  };

  const handleCopyReminder = async (item: ReceivableItem & { remaining: number; diff: number }) => {
    const msg = buildReminderMessage(item);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleOpenVietQr = async (item: ReceivableItem & { remaining: number }) => {
    const res = await renderVietQrDataUrl({
      amountVnd: item.remaining,
      description: `TT CONG NO ${item.invoiceCode}`,
      width: 360,
    });
    if (res?.dataUrl) {
      setActiveQr({ item, dataUrl: res.dataUrl });
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ["Mã phiếu", "Đối tác", "SĐT", "Tổng đơn", "Đã thu", "Còn lại", "Hạn TT", "Trạng thái"],
      ...enriched.map((r) => [
        r.invoiceCode,
        `"${r.partnerName.replace(/"/g, '""')}"`,
        `"${r.phone}"`,
        String(r.totalVnd),
        String(r.paidVnd),
        String(r.remaining),
        r.dueDate,
        r.status,
      ]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `so-cong-no-dai-ly-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Wallet className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              {lang === "vi"
                ? "Sổ Công Nợ Đại Lý & Nhắc Thanh Toán VietQR"
                : "B2B Receivables & VietQR Payment Reminders"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Theo dõi công nợ khách sỉ 7–30 ngày, gạch nợ từng phần và xuất ngay tin nhắn nhắc khéo + mã VietQR đúng số tiền còn thiếu.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg whitespace-nowrap shrink-0 self-start"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Xuất sổ công nợ CSV</span>
        </button>
      </div>

      {/* 3 KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tổng công nợ phải thu</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatVnd(summary.totalOutstanding)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {enriched.filter((x) => x.remaining > 0).length} khoản chưa tất toán
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Quá hạn cần thu hồi gấp</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
            {formatVnd(summary.overdueVnd)}
          </p>
          <p className="mt-1 text-xs text-red-600 dark:text-red-400">
            {summary.overdueCount} phiếu đã quá hạn
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Đã thu hồi thành công</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatVnd(summary.collectedVnd)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tổng tiền mặt / chuyển khoản đã vào sổ
          </p>
        </div>
      </div>

      {/* Quick Add Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
      >
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Ghi nhận phiếu công nợ đại lý mới
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <input
            type="text"
            required
            placeholder="Tên đại lý / Khách sỉ"
            value={partnerName}
            onChange={(e) => setPartnerName(e.target.value)}
            className="lg:col-span-2 min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
          <input
            type="text"
            placeholder="SĐT Zalo"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="min-h-[40px] px-3 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
          <input
            type="number"
            step={100000}
            placeholder="Tổng giá trị"
            value={totalVnd}
            onChange={(e) => setTotalVnd(Number(e.target.value) || 0)}
            className="min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
          <input
            type="number"
            step={100000}
            placeholder="Đã cọc"
            value={paidVnd}
            onChange={(e) => setPaidVnd(Number(e.target.value) || 0)}
            className="min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
          <select
            value={termDays}
            onChange={(e) => setTermDays(Number(e.target.value))}
            className="min-h-[40px] px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          >
            <option value={7}>Hạn 7 ngày</option>
            <option value={15}>Hạn 15 ngày</option>
            <option value={30}>Hạn 30 ngày</option>
          </select>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="Ghi chú lô hàng / điều khoản..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="flex-1 min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
          />
          <button
            type="submit"
            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm vào sổ nợ</span>
          </button>
        </div>
      </form>

      {/* Filter & Tone Bar + Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto no-scrollbar mobile-scroll-tabs self-start">
            {(
              [
                { id: "all", label: `Tất cả (${enriched.length})` },
                { id: "overdue", label: `Quá hạn (${summary.overdueCount})` },
                { id: "soon", label: `Sắp đến hạn (${enriched.filter((x) => x.status === "soon").length})` },
                { id: "paid", label: `Đã tất toán (${enriched.filter((x) => x.status === "paid").length})` },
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

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">Giọng nhắc Zalo:</span>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as ReminderTone)}
              className="min-h-[38px] px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-lg"
            >
              <option value="gentle">Nhắc nhẹ nhàng (giữ quan hệ)</option>
              <option value="standard">Nhắc chuẩn đến hạn</option>
              <option value="firm">Nhắc dứt khoát (quá hạn)</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3 font-medium">Đối tác · Mã phiếu</th>
                <th className="py-2.5 px-2 font-medium text-right">Tổng / Đã thu</th>
                <th className="py-2.5 px-2 font-medium text-right">Còn phải thu</th>
                <th className="py-2.5 px-2 font-medium">Hạn thanh toán</th>
                <th className="py-2.5 pl-2 text-right">Thu nợ & Nhắc VietQR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-3">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{item.partnerName}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{item.invoiceCode}</span> · {item.phone} · {item.note}
                    </p>
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    <p>{formatVnd(item.totalVnd)}</p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      Đã thu: {formatVnd(item.paidVnd)}
                    </p>
                  </td>
                  <td className="py-3 px-2 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                    {formatVnd(item.remaining)}
                  </td>
                  <td className="py-3 px-2 font-mono tabular-nums">
                    <p className="text-slate-800 dark:text-slate-200">{item.dueDate}</p>
                    <p
                      className={`text-[11px] font-medium ${
                        item.status === "paid"
                          ? "text-emerald-700 dark:text-emerald-400"
                          : item.status === "overdue"
                            ? "text-red-600 dark:text-red-400"
                            : item.status === "soon"
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {item.status === "paid"
                        ? "Đã tất toán"
                        : item.diff < 0
                          ? `Quá hạn ${Math.abs(item.diff)} ngày`
                          : item.diff === 0
                            ? "Đến hạn hôm nay"
                            : `Còn ${item.diff} ngày`}
                    </p>
                  </td>
                  <td className="py-3 pl-2 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {item.remaining > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleCopyReminder(item)}
                            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md"
                          >
                            {copiedId === item.id ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedId === item.id ? "Đã copy" : "Copy nhắc"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleOpenVietQr(item)}
                            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 rounded-md"
                          >
                            <QrCode className="w-3 h-3" />
                            <span>VietQR</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRecordPayment(item.id, item.remaining)}
                            className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 rounded-md"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Tất toán</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        aria-label="Xóa khoản nợ"
                        onClick={() => persist(items.filter((x) => x.id !== item.id))}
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

      {/* Inline VietQR Drawer when selected */}
      {activeQr && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={activeQr.dataUrl}
              alt="VietQR thu công nợ"
              referrerPolicy="no-referrer"
              className="w-32 h-32 rounded-lg border border-slate-200 bg-white p-1"
            />
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                Mã VietQR thu nợ: {activeQr.item.partnerName}
              </p>
              <p className="font-mono tabular-nums text-sm font-bold text-blue-700 dark:text-blue-400">
                Số tiền: {formatVnd(Math.max(0, activeQr.item.totalVnd - activeQr.item.paidVnd))}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Nội dung CK: TT CONG NO {activeQr.item.invoiceCode}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={activeQr.dataUrl}
              download={`vietqr-${activeQr.item.invoiceCode}.png`}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Tải ảnh VietQR</span>
            </a>
            <button
              type="button"
              onClick={() => setActiveQr(null)}
              className="min-h-[40px] px-3 py-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
