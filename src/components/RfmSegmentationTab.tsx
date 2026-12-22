import React, { useMemo, useState } from "react";
import { Check, Copy, Download, Users } from "lucide-react";
import type { ContactLead, Language } from "../types/app";

interface RfmSegmentationTabProps {
  lang: Language;
  contacts: ContactLead[];
}

type RfmCohort = "vip" | "new_potential" | "at_risk" | "unconverted";

interface StoredOrderLite {
  customerPhone?: string;
  customerName?: string;
  totalVnd?: number;
  createdAt?: string;
}

interface SegmentedCustomer {
  contact: ContactLead;
  cohort: RfmCohort;
  orderCount: number;
  totalSpentVnd: number;
  daysSinceLastOrder: number | null;
  careScript: string;
}

const COHORT_META: Record<
  RfmCohort,
  { titleVi: string; descVi: string; accentText: string; scriptFn: (name: string) => string }
> = {
  vip: {
    titleVi: "Khách VIP / Mua đều",
    descVi: "Đã chốt từ 2 đơn trở lên hoặc chi tiêu cao — ưu tiên giữ chân & tặng đặc quyền.",
    accentText: "text-emerald-700 dark:text-emerald-400",
    scriptFn: (name) =>
      `Chào ${name} thân mến! Cảm ơn anh/chị đã luôn tin tưởng đồng hành cùng shop thời gian qua. Tuần này shop về lô hàng mới tuyển chọn & xin gửi riêng ${name} mã tri ân VIP giảm 10% + Freeship hỏa tốc cho đơn kế tiếp ạ!`,
  },
  new_potential: {
    titleVi: "Khách mới tiềm năng",
    descVi: "Mới tương tác/kết nối hoặc mới có 1 đơn gần đây — dễ upsell lần 2.",
    accentText: "text-blue-700 dark:text-blue-400",
    scriptFn: (name) =>
      `Chào ${name} ạ! Cảm ơn mình đã quan tâm sản phẩm của shop. Hiện bên em đang có ưu đãi trải nghiệm dành riêng cho khách mới (giảm 30.000đ + kiểm hàng trước khi thanh toán). Em gửi ${name} xem mẫu bán chạy nhất tuần này nhé!`,
  },
  at_risk: {
    titleVi: "Sắp rời bỏ (>30 ngày)",
    descVi: "Đã từng mua nhưng lâu chưa quay lại — cần kích hoạt lại bằng ưu đãi bất ngờ.",
    accentText: "text-amber-700 dark:text-amber-400",
    scriptFn: (name) =>
      `Lâu rồi chưa thấy ${name} ghé lại shop ạ! Không biết đợt hàng trước mình dùng có ưng ý không? Hôm nay shop xin gửi tặng riêng ${name} Voucher 50.000đ "Nhớ khách quen" áp dụng trong 48h, mình cần tư vấn lại cứ nhắn em ngay nhé!`,
  },
  unconverted: {
    titleVi: "Đã hỏi nhưng chưa chốt",
    descVi: "Khách đã nhắn tin/để lại SĐT nhưng chưa phát sinh đơn hàng.",
    accentText: "text-rose-700 dark:text-rose-400",
    scriptFn: (name) =>
      `Chào ${name} ạ! Hôm trước thấy mình có quan tâm dòng sản phẩm bên em mà chưa kịp chốt. Hôm nay kho đang chạy ưu đãi trợ giá + miễn ship, không biết ${name} còn cần em chụp cận cảnh hoặc tư vấn thêm để dễ chọn hơn không ạ?`,
  },
};

function readOrdersSafe(): StoredOrderLite[] {
  try {
    const raw = localStorage.getItem("socialflow_orders_v1");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredOrderLite[]) : [];
  } catch {
    return [];
  }
}

export function RfmSegmentationTab({ lang, contacts }: RfmSegmentationTabProps) {
  const [selectedCohort, setSelectedCohort] = useState<RfmCohort | "all">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const segmented = useMemo<SegmentedCustomer[]>(() => {
    const orders = readOrdersSafe();
    const nowMs = Date.now();

    return contacts.map((c) => {
      const cleanPhone = (c.phone || "").replace(/\D/g, "");
      const matched = orders.filter((o) => {
        const op = (o.customerPhone || "").replace(/\D/g, "");
        if (cleanPhone.length >= 8 && op && op === cleanPhone) return true;
        return (
          o.customerName &&
          c.fullName &&
          o.customerName.trim().toLowerCase() === c.fullName.trim().toLowerCase()
        );
      });

      const orderCount = matched.length;
      const totalSpentVnd = matched.reduce((s, o) => s + (Number(o.totalVnd) || 0), 0);

      let daysSinceLastOrder: number | null = null;
      if (matched.length > 0) {
        const latestMs = matched.reduce((max, o) => {
          const ts = o.createdAt ? Date.parse(o.createdAt) : 0;
          return Number.isFinite(ts) && ts > max ? ts : max;
        }, 0);
        if (latestMs > 0) {
          daysSinceLastOrder = Math.max(0, Math.floor((nowMs - latestMs) / 86_400_000));
        }
      }

      let cohort: RfmCohort;
      if (orderCount >= 2 || totalSpentVnd >= 1_500_000) {
        cohort = daysSinceLastOrder !== null && daysSinceLastOrder > 30 ? "at_risk" : "vip";
      } else if (orderCount === 1) {
        cohort = daysSinceLastOrder !== null && daysSinceLastOrder > 30 ? "at_risk" : "new_potential";
      } else if (c.friendStatus === "connected" || c.friendStatus === "nurturing") {
        cohort = "new_potential";
      } else {
        cohort = "unconverted";
      }

      return {
        contact: c,
        cohort,
        orderCount,
        totalSpentVnd,
        daysSinceLastOrder,
        careScript: COHORT_META[cohort].scriptFn(c.fullName),
      };
    });
  }, [contacts]);

  const counts = useMemo(() => {
    const map: Record<RfmCohort, number> = {
      vip: 0,
      new_potential: 0,
      at_risk: 0,
      unconverted: 0,
    };
    segmented.forEach((s) => {
      map[s.cohort] += 1;
    });
    return map;
  }, [segmented]);

  const visibleList =
    selectedCohort === "all"
      ? segmented
      : segmented.filter((s) => s.cohort === selectedCohort);

  const handleCopyScript = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExportCohortCsv = () => {
    const header = ["Ho Ten", "So Dien Thoai", "Thanh Pho", "Phan Tep RFM", "So Don", "Tong Chi Tieu VND", "Kich Ban Goi Y"];
    const rows = visibleList.map((item) => [
      item.contact.fullName,
      item.contact.phone,
      item.contact.city,
      COHORT_META[item.cohort].titleVi,
      String(item.orderCount),
      String(item.totalSpentVnd),
      item.careScript.replace(/"/g, '""'),
    ]);
    const csv =
      "\uFEFF" +
      [header, ...rows].map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rfm-${selectedCohort}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi" ? "Phân Tệp Khách Hàng Thông Minh (RFM Nội Bộ)" : "RFM Customer Segmentation"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Tự đối chiếu Danh bạ CRM và Lịch sử Đơn hàng để chia 4 tệp chăm sóc riêng biệt — Copy tin nhắn gợi ý & xuất CSV 1 chạm.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCohortCsv}
          className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Xuất CSV tệp đang lọc ({visibleList.length})</span>
        </button>
      </div>

      {/* 4 Interactive Cohort Filter Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {(Object.keys(COHORT_META) as RfmCohort[]).map((key) => {
          const meta = COHORT_META[key];
          const active = selectedCohort === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedCohort(active ? "all" : key)}
              className={`text-left p-4 rounded-xl border transition-colors ${
                active
                  ? "bg-blue-50/70 dark:bg-blue-950/40 border-blue-500"
                  : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-bold ${meta.accentText}`}>{meta.titleVi}</span>
                <span className="text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                  {counts[key]}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {meta.descVi}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filtered Customer List with Personalized 1-Click Care Scripts */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {selectedCohort === "all"
              ? `Toàn bộ khách hàng đã phân tệp (${visibleList.length})`
              : `${COHORT_META[selectedCohort].titleVi} (${visibleList.length})`}
          </span>
          {selectedCohort !== "all" && (
            <button
              type="button"
              onClick={() => setSelectedCohort("all")}
              className="text-blue-600 font-semibold hover:underline"
            >
              Xem tất cả
            </button>
          )}
        </div>

        {visibleList.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Chưa có khách hàng nào trong tệp này.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleList.map((item) => {
              const meta = COHORT_META[item.cohort];
              return (
                <div
                  key={item.contact.id}
                  className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {item.contact.fullName}
                      </span>
                      <span className="font-mono text-slate-500">{item.contact.phone}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className={`font-semibold ${meta.accentText}`}>{meta.titleVi}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {item.orderCount} đơn ({item.totalSpentVnd.toLocaleString("vi-VN")}đ)
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Gợi ý nhắn: “{item.careScript}”
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopyScript(item.contact.id, item.careScript)}
                    className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap shrink-0"
                  >
                    {copiedId === item.contact.id ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === item.contact.id ? "Đã Copy" : "Copy tin chăm sóc"}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
