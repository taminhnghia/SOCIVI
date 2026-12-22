import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  Copy,
  Kanban,
  Plus,
  RefreshCw,
} from "lucide-react";
import type { ContactLead, Language, PersonaProfile } from "../types/app";
import { formatVnd } from "../utils/productCatalog";

export type KanbanStageId =
  | "new_lead"
  | "sample_sent"
  | "bar_testing"
  | "pdf_quoted"
  | "recurring_wholesale";

export interface B2BDealCard {
  id: string;
  contactId?: string;
  customerName: string;
  phone: string;
  shopName: string;
  stage: KanbanStageId;
  monthlyValueVnd: number;
  productFocus: string;
  reorderCycleDays: number;
  daysSinceLastOrder: number;
}

interface B2BSalesKanbanTabProps {
  lang: Language;
  contacts: ContactLead[];
  persona: PersonaProfile;
  onUpdateContact: (id: string, patch: Partial<ContactLead>) => void;
  onFeedback: (msg: string) => void;
}

const KANBAN_STORAGE_KEY = "socialflow_b2b_kanban_v1";

const STAGES: { id: KanbanStageId; labelVi: string; labelEn: string; accent: string }[] = [
  { id: "new_lead", labelVi: "1. Khách Mới", labelEn: "1. New Lead", accent: "border-t-slate-400" },
  {
    id: "sample_sent",
    labelVi: "2. Đã Gửi Mẫu 500g",
    labelEn: "2. 500g Sample Sent",
    accent: "border-t-blue-500",
  },
  {
    id: "bar_testing",
    labelVi: "3. Đang Test Tại Quầy",
    labelEn: "3. Bar Testing",
    accent: "border-t-amber-500",
  },
  {
    id: "pdf_quoted",
    labelVi: "4. Đã Báo Giá PDF",
    labelEn: "4. PDF Quoted",
    accent: "border-t-indigo-600",
  },
  {
    id: "recurring_wholesale",
    labelVi: "5. Khách Sỉ Định Kỳ",
    labelEn: "5. Recurring B2B",
    accent: "border-t-emerald-600",
  },
];

function buildInitialDeals(contacts: ContactLead[]): B2BDealCard[] {
  return [
    {
      id: "deal-1",
      contactId: contacts[0]?.id,
      customerName: contacts[0]?.fullName || "Nguyễn Hoàng Long",
      phone: contacts[0]?.phone || "0908445123",
      shopName: "Mộc Espresso Thủ Đức (40kg/tháng)",
      stage: "recurring_wholesale",
      monthlyValueVnd: 14000000,
      productFocus: "ROAR Espresso Gold (Sỉ B2B)",
      reorderCycleDays: 14,
      daysSinceLastOrder: 13,
    },
    {
      id: "deal-2",
      contactId: contacts[1]?.id,
      customerName: contacts[1]?.fullName || "Trần Minh Thư",
      phone: contacts[1]?.phone || "0912889456",
      shopName: "Công ty TNHH An Khang (60 Hộp Quà)",
      stage: "pdf_quoted",
      monthlyValueVnd: 31200000,
      productFocus: "Hộp Quà ROAR Signature Reserve",
      reorderCycleDays: 30,
      daysSinceLastOrder: 4,
    },
    {
      id: "deal-3",
      contactId: contacts[2]?.id,
      customerName: contacts[2]?.fullName || "Lê Gia Bảo",
      phone: contacts[2]?.phone || "0934556789",
      shopName: "Chuỗi 2 Quán Phin Đậm Quận 3",
      stage: "bar_testing",
      monthlyValueVnd: 9800000,
      productFocus: "ROAR Robusta House Blend",
      reorderCycleDays: 21,
      daysSinceLastOrder: 5,
    },
    {
      id: "deal-4",
      contactId: contacts[3]?.id,
      customerName: contacts[3]?.fullName || "Phạm Quốc Khánh",
      phone: contacts[3]?.phone || "0977112233",
      shopName: "Xưởng Gia Công OEM Bình Thạnh",
      stage: "sample_sent",
      monthlyValueVnd: 18500000,
      productFocus: "OEM 27-SKU Nhân Xanh S16/S18",
      reorderCycleDays: 21,
      daysSinceLastOrder: 3,
    },
    {
      id: "deal-5",
      customerName: "Võ Thanh Tùng",
      phone: "0903112288",
      shopName: "Tùng Specialty Coffee Đà Nẵng",
      stage: "recurring_wholesale",
      monthlyValueVnd: 11200000,
      productFocus: "ROAR Espresso Gold + Arabica Cầu Đất",
      reorderCycleDays: 21,
      daysSinceLastOrder: 20,
    },
  ];
}

function loadDeals(contacts: ContactLead[]): B2BDealCard[] {
  if (typeof window === "undefined") return buildInitialDeals(contacts);
  try {
    const raw = window.localStorage.getItem(KANBAN_STORAGE_KEY);
    if (!raw) return buildInitialDeals(contacts);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as B2BDealCard[])
      : buildInitialDeals(contacts);
  } catch {
    return buildInitialDeals(contacts);
  }
}

export function B2BSalesKanbanTab({
  lang,
  contacts,
  persona,
  onUpdateContact,
  onFeedback,
}: B2BSalesKanbanTabProps) {
  const [deals, setDeals] = useState<B2BDealCard[]>(() => loadDeals(contacts));
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newShop, setNewShop] = useState("");
  const [newValue, setNewValue] = useState("8500000");
  const [newProduct, setNewProduct] = useState("ROAR Espresso Gold (Sỉ B2B)");
  const [newCycle, setNewCycle] = useState("14");
  const [copiedDealId, setCopiedDealId] = useState<string | null>(null);

  const persistDeals = (next: B2BDealCard[]) => {
    setDeals(next);
    try {
      window.localStorage.setItem(KANBAN_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const totalPipelineValue = useMemo(
    () => deals.reduce((sum, d) => sum + d.monthlyValueVnd, 0),
    [deals],
  );
  const recurringMonthlyValue = useMemo(
    () =>
      deals
        .filter((d) => d.stage === "recurring_wholesale")
        .reduce((sum, d) => sum + d.monthlyValueVnd, 0),
    [deals],
  );

  // Recurring wholesale accounts approaching reorder window (<= 3 days remaining)
  const dueReorders = useMemo(
    () =>
      deals.filter(
        (d) =>
          d.stage === "recurring_wholesale" &&
          d.reorderCycleDays - d.daysSinceLastOrder <= 3,
      ),
    [deals],
  );

  const handleMoveStage = (dealId: string, direction: -1 | 1) => {
    const stageOrder = STAGES.map((s) => s.id);
    const next = deals.map((d) => {
      if (d.id !== dealId) return d;
      const idx = stageOrder.indexOf(d.stage);
      const nextIdx = Math.max(0, Math.min(stageOrder.length - 1, idx + direction));
      const nextStage = stageOrder[nextIdx];
      if (d.contactId) {
        const label = STAGES[nextIdx].labelVi;
        onUpdateContact(d.contactId, {
          friendStatus: "nurturing",
          lastInteractionSummary: `[B2B Kanban] Chuyển sang chặng "${label}" (${formatVnd(d.monthlyValueVnd)}/tháng).`,
        });
      }
      return { ...d, stage: nextStage };
    });
    persistDeals(next);
  };

  const handleCopyReorderReminder = async (deal: B2BDealCard) => {
    const firstName = deal.customerName.trim().split(/\s+/).slice(-1)[0] || "anh/chị";
    const msg = `Chào ${firstName}, bên ${persona.name} (ROAR COFFEE®) thấy đã gần đến chu kỳ ${deal.reorderCycleDays} ngày của quán (${deal.shopName}) rồi ạ. Xưởng hôm nay vừa có mẻ rang mộc mới dòng ${deal.productFocus} cực thơm — ${firstName} giữ lịch giao lại số lượng như cũ hay tăng thêm để em ưu tiên đóng bao gửi sớm nha!`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedDealId(deal.id);
      window.setTimeout(() => setCopiedDealId((c) => (c === deal.id ? null : c)), 2200);
    } catch {
      // fallback toast still shown
    }
    if (deal.contactId) {
      onUpdateContact(deal.contactId, {
        lastInteractionSummary: `[Nhắc tái đặt chu kỳ ${deal.reorderCycleDays} ngày] Đã soạn tin nhắc giao mẻ rang mới cho ${deal.shopName}.`,
      });
    }
    onFeedback(
      lang === "vi"
        ? `Đã chép tin nhắn nhắc tái đặt cho "${deal.shopName}" & ghi nhận vào lịch sử CRM.`
        : `Copied reorder reminder for "${deal.shopName}" and logged to CRM.`,
    );
  };

  const handleMarkReordered = (dealId: string) => {
    const next = deals.map((d) =>
      d.id === dealId ? { ...d, daysSinceLastOrder: 0 } : d,
    );
    persistDeals(next);
    onFeedback(
      lang === "vi"
        ? "Đã xác nhận khách tái đặt đơn mới — bộ đếm chu kỳ tái đặt đã tự reset về Ngày 0!"
        : "Reorder confirmed — cycle timer reset to Day 0!",
    );
  };

  const handleAddDeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newShop.trim()) return;
    const created: B2BDealCard = {
      id: `deal-${Date.now()}`,
      customerName: newName.trim(),
      phone: newPhone.trim() || "Chưa có SĐT",
      shopName: newShop.trim(),
      stage: "new_lead",
      monthlyValueVnd: Math.max(500000, Number(newValue) || 5000000),
      productFocus: newProduct.trim() || "ROAR Espresso Gold",
      reorderCycleDays: Math.max(7, Number(newCycle) || 14),
      daysSinceLastOrder: 0,
    };
    persistDeals([created, ...deals]);
    setNewName("");
    setNewPhone("");
    setNewShop("");
    setShowAddForm(false);
    onFeedback(
      lang === "vi"
        ? `Đã thêm cơ hội sỉ "${created.shopName}" (${formatVnd(created.monthlyValueVnd)}) vào Pipeline.`
        : `Added "${created.shopName}" to B2B Pipeline.`,
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Pipeline KPIs & Add Button */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
            <Kanban className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi"
                ? "Bảng Đường Ống Chốt Sỉ B2B / HORECA & Nhắc Tái Đặt 14–21 Ngày"
                : "B2B / HORECA Sales Kanban & Recurring Reorder Tracker"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {lang === "vi"
              ? "Theo dõi hành trình từng chủ quán từ lúc gửi mẫu 500g đến khi trở thành khách sỉ định kỳ và tự nhắc tái đặt khi quán sắp hết hạt."
              : "Track every cafe & corporate buyer from 500g sample to recurring wholesale orders with automatic reorder reminders."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <div className="text-[11px] text-slate-500">
              {lang === "vi" ? "Tổng Pipeline đang theo" : "Total Pipeline"}
            </div>
            <div className="font-mono font-bold text-slate-900 text-sm">
              {formatVnd(totalPipelineValue)}
            </div>
          </div>
          <div className="px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
            <div className="text-[11px] text-emerald-700">
              {lang === "vi" ? "Doanh thu sỉ định kỳ/tháng" : "Recurring B2B / mo"}
            </div>
            <div className="font-mono font-bold text-emerald-900 text-sm">
              {formatVnd(recurringMonthlyValue)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === "vi" ? "Thêm khách sỉ" : "Add Deal"}</span>
          </button>
        </div>
      </div>

      {/* Automatic 14–21 Day Reorder Alerts Banner */}
      {dueReorders.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
            <Bell className="w-4 h-4 text-amber-600" />
            <span>
              {lang === "vi"
                ? `Cảnh báo Tái Đặt Hàng: ${dueReorders.length} quán sỉ sắp hết hạt (còn ≤ 3 ngày tới chu kỳ giao)!`
                : `Reorder Alert: ${dueReorders.length} recurring wholesale accounts due within 3 days!`}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {dueReorders.map((deal) => {
              const daysLeft = Math.max(0, deal.reorderCycleDays - deal.daysSinceLastOrder);
              return (
                <div
                  key={deal.id}
                  className="p-3 bg-white border border-amber-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="text-xs">
                    <div className="font-bold text-slate-900">{deal.shopName}</div>
                    <div className="text-slate-600">
                      {deal.customerName} · {deal.phone} ·{" "}
                      <span className="font-semibold text-amber-700">
                        {daysLeft === 0
                          ? "Đến ngày giao hôm nay"
                          : `Còn ${daysLeft} ngày (chu kỳ ${deal.reorderCycleDays}n)`}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyReorderReminder(deal)}
                      className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-md whitespace-nowrap"
                    >
                      {copiedDealId === deal.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedDealId === deal.id ? "Đã chép tin" : "Chép tin nhắc Zalo"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkReordered(deal.id)}
                      className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md whitespace-nowrap"
                      title="Xác nhận đã tái đặt đơn mới"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Đã tái đặt</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Optional Add B2B Deal Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddDeal}
          className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end"
        >
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Chủ quán / LH</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Anh Minh"
              className="w-full min-h-[38px] px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">SĐT / Zalo</label>
            <input
              type="text"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="0909..."
              className="w-full min-h-[38px] px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Tên Quán / Cty</label>
            <input
              type="text"
              required
              value={newShop}
              onChange={(e) => setNewShop(e.target.value)}
              placeholder="Cà phê Góc Phố Q1"
              className="w-full min-h-[38px] px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Giá trị/tháng (đ)</label>
            <input
              type="number"
              min={500000}
              step={500000}
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              className="w-full min-h-[38px] px-2.5 py-1.5 text-xs font-mono border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Chu kỳ nhắc (ngày)</label>
            <select
              value={newCycle}
              onChange={(e) => setNewCycle(e.target.value)}
              className="w-full min-h-[38px] px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white"
            >
              <option value="14">14 ngày / lần</option>
              <option value="21">21 ngày / lần</option>
              <option value="30">30 ngày / lần</option>
            </select>
          </div>
          <button
            type="submit"
            className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
          >
            {lang === "vi" ? "Lưu vào Pipeline" : "Save Deal"}
          </button>
        </form>
      )}

      {/* 5-Column Responsive Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3.5">
        {STAGES.map((stage, stageIdx) => {
          const stageDeals = deals.filter((d) => d.stage === stage.id);
          const stageSum = stageDeals.reduce((sum, d) => sum + d.monthlyValueVnd, 0);
          return (
            <div
              key={stage.id}
              className={`bg-slate-50 border border-slate-200 border-t-4 ${stage.accent} rounded-xl p-3 flex flex-col space-y-2.5 min-h-[260px]`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-900">
                  {lang === "vi" ? stage.labelVi : stage.labelEn}
                </span>
                <span className="font-mono text-[11px] font-semibold text-slate-500">
                  {stageDeals.length}
                </span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500 border-b border-slate-200 pb-2">
                {formatVnd(stageSum)}
              </div>

              <div className="space-y-2.5 flex-1">
                {stageDeals.map((deal) => (
                  <div
                    key={deal.id}
                    className="p-3 bg-white border border-slate-200 rounded-lg space-y-2 shadow-2xs"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 leading-snug">
                        {deal.shopName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {deal.customerName} · <span className="font-mono">{deal.phone}</span>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-600">{deal.productFocus}</div>
                    <div className="flex items-center justify-between text-xs pt-0.5">
                      <span className="font-mono font-bold text-blue-700">
                        {formatVnd(deal.monthlyValueVnd)}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        {deal.reorderCycleDays}n/đơn
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-slate-100">
                      <button
                        type="button"
                        disabled={stageIdx === 0}
                        onClick={() => handleMoveStage(deal.id, -1)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 rounded"
                        title="Lùi bước trước"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyReorderReminder(deal)}
                        className="text-[10px] font-semibold text-slate-600 hover:text-blue-700"
                      >
                        {copiedDealId === deal.id ? "Đã chép" : "Nhắc Zalo"}
                      </button>
                      <button
                        type="button"
                        disabled={stageIdx === STAGES.length - 1}
                        onClick={() => handleMoveStage(deal.id, 1)}
                        className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 disabled:opacity-30 rounded"
                        title="Chuyển bước tiếp theo"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
