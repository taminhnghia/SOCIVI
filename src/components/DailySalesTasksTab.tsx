import React, { useEffect, useMemo, useState } from "react";
import {
  Cake,
  Check,
  CheckSquare,
  ClipboardCheck,
  Copy,
  CreditCard,
  Plus,
  RefreshCw,
  Square,
  Trash2,
} from "lucide-react";
import type { ContactLead, Language } from "../types/app";
import { loadOrders } from "../utils/orderLabelsPdf";
import { formatVnd } from "../utils/productCatalog";
import {
  buildAllLoyaltyProfiles,
  isBirthdayWithinNextDays,
  loadVouchers,
} from "../utils/vouchersLoyalty";

interface DailySalesTasksTabProps {
  lang: Language;
  contacts: ContactLead[];
  onFeedback: (msg: string) => void;
  onJumpOrders?: () => void;
}

export interface ManualCrmTask {
  id: string;
  title: string;
  customerRef: string;
  priority: "high" | "normal";
  done: boolean;
  dueDate: string;
}

export const DAILY_CRM_TASKS_STORAGE_KEY = "socialflow_daily_crm_tasks_v1";

function loadManualTasks(): ManualCrmTask[] {
  try {
    const raw = window.localStorage.getItem(DAILY_CRM_TASKS_STORAGE_KEY);
    if (!raw) {
      return [
        {
          id: "tsk-init-1",
          title: "Gọi xác nhận lịch giao định kỳ 10kg cho Mộc Espresso",
          customerRef: "Nguyễn Hoàng Long · 0908445123",
          priority: "high",
          done: false,
          dueDate: new Date().toISOString().slice(0, 10),
        },
        {
          id: "tsk-init-2",
          title: "Gửi bảng báo giá PDF Hộp Quà Tết kèm mã VIP50K cho khách doanh nghiệp",
          customerRef: "Trần Minh Thư · 0912889456",
          priority: "normal",
          done: false,
          dueDate: new Date().toISOString().slice(0, 10),
        },
      ];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ManualCrmTask[]) : [];
  } catch {
    return [];
  }
}

export function DailySalesTasksTab({
  lang,
  contacts,
  onFeedback,
  onJumpOrders,
}: DailySalesTasksTabProps) {
  const isVi = lang === "vi";
  const [tasks, setTasks] = useState<ManualCrmTask[]>(() => loadManualTasks());
  const [dismissedAutoIds, setDismissedAutoIds] = useState<Record<string, boolean>>({});
  const [newTitle, setNewTitle] = useState("");
  const [newCustomer, setNewCustomer] = useState("");
  const [newPriority, setNewPriority] = useState<"high" | "normal">("high");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(DAILY_CRM_TASKS_STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // ignore
    }
  }, [tasks]);

  const orders = useMemo(() => loadOrders(), []);
  const loyaltyProfiles = useMemo(() => buildAllLoyaltyProfiles(), []);
  const firstActiveVoucher = useMemo(
    () => loadVouchers().find((v) => v.active)?.code || "VIP50K",
    [],
  );

  // Queue 1: Unpaid or B2B credit orders needing confirmation/follow-up
  const unpaidOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.paymentStatus === "unpaid" ||
          o.paymentStatus === "b2b_credit_15d" ||
          o.status === "pending_roast",
      ),
    [orders],
  );

  // Queue 2: Customers with birthdays within next 7 days
  const upcomingBirthdays = useMemo(
    () => loyaltyProfiles.filter((p) => isBirthdayWithinNextDays(p.birthdayMmDd, 7)),
    [loyaltyProfiles],
  );

  // Queue 3: Reorder / follow-up leads from CRM contacts
  const reorderLeads = useMemo(
    () =>
      contacts
        .filter((c) => c.friendStatus === "connected" || c.friendStatus === "nurturing")
        .slice(0, 6),
    [contacts],
  );

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: ManualCrmTask = {
      id: `tsk-${Date.now()}`,
      title: newTitle.trim(),
      customerRef: newCustomer.trim() || (isVi ? "Việc nội bộ Sale" : "Internal Sales"),
      priority: newPriority,
      done: false,
      dueDate: new Date().toISOString().slice(0, 10),
    };
    setTasks((prev) => [item, ...prev]);
    setNewTitle("");
    setNewCustomer("");
    onFeedback(isVi ? "Đã thêm việc mới vào danh sách Sale hôm nay!" : "Added daily sales task!");
  };

  const handleCopyScript = async (id: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onFeedback(label);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onFeedback(label);
    }
  };

  const openManualCount = tasks.filter((t) => !t.done).length;
  const totalTodayCount =
    openManualCount +
    unpaidOrders.filter((o) => !dismissedAutoIds[`ord-${o.id}`]).length +
    upcomingBirthdays.filter((b) => !dismissedAutoIds[`bday-${b.phone}`]).length;

  return (
    <div className="space-y-5">
      {/* Morning Pulse Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">{isVi ? "Tổng việc ưu tiên hôm nay" : "Priority Queue Today"}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-blue-700">
            {totalTodayCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {isVi ? "Tự gom từ Sổ Đơn · VIP · CRM" : "Auto-aggregated from Orders & CRM"}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">{isVi ? "Đơn chờ xác nhận / công nợ" : "Orders Need Follow-Up"}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-700">
            {unpaidOrders.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {isVi ? "Kiểm tra chuyển khoản & nhắc sỉ" : "Payment & B2B receivables"}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">{isVi ? "Sinh nhật khách trong 7 ngày" : "Upcoming Birthdays (7d)"}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-700">
            {upcomingBirthdays.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {isVi ? "1 chạm copy lời chúc + Voucher" : "1-click birthday wish + voucher"}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">{isVi ? "Việc Sale tự tạo đang mở" : "Custom Sale Tasks"}</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {openManualCount}/{tasks.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {isVi ? "Tích hoàn thành ngay khi gọi xong" : "Tick off as calls complete"}
          </div>
        </div>
      </div>

      {/* Main 2-Column Daily Board */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Column 1: Auto-Detected Orders & Birthdays */}
        <div className="space-y-5">
          {/* Unpaid / Pending Orders Queue */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-amber-600" />
                <span>{isVi ? "1. Đơn chờ xác nhận & Công nợ cần nhắc" : "1. Pending Orders & Receivables"}</span>
              </h3>
              {onJumpOrders && (
                <button
                  type="button"
                  onClick={onJumpOrders}
                  className="text-xs font-semibold text-blue-600 hover:underline whitespace-nowrap"
                >
                  {isVi ? "Mở Sổ Đơn →" : "Open Orders →"}
                </button>
              )}
            </div>

            {unpaidOrders.length === 0 ? (
              <div className="p-4 text-xs text-slate-500 bg-slate-50 rounded-xl">
                {isVi ? "Tuyệt vời! Không có đơn chờ thu tiền nào hôm nay." : "All orders are settled."}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {unpaidOrders.slice(0, 6).map((ord) => {
                  const key = `ord-${ord.id}`;
                  const done = Boolean(dismissedAutoIds[key]);
                  return (
                    <div
                      key={ord.id}
                      className={`p-3.5 flex items-start justify-between gap-3 ${
                        done ? "bg-emerald-50/40 opacity-70" : "bg-white"
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            setDismissedAutoIds((p) => ({ ...p, [key]: !p[key] }))
                          }
                          className="mt-0.5 text-slate-400 hover:text-blue-600 shrink-0"
                        >
                          {done ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                        <div className="min-w-0 text-xs space-y-0.5">
                          <div className={`font-semibold text-slate-900 ${done ? "line-through" : ""}`}>
                            {ord.customerName} ·{" "}
                            <span className="font-mono text-blue-700">{ord.orderCode}</span>
                          </div>
                          <div className="text-slate-600">
                            {ord.qty}× {ord.productName} ·{" "}
                            <strong className="font-mono tabular-nums text-slate-900">
                              {formatVnd(ord.totalVnd)}
                            </strong>
                          </div>
                          <div className="text-[11px] text-amber-700 font-medium">
                            {ord.paymentStatus === "b2b_credit_15d"
                              ? isVi
                                ? "Công nợ sỉ 15 ngày"
                                : "B2B 15d Credit"
                              : isVi
                                ? "Chờ xác nhận thanh toán / chuẩn bị hàng"
                                : "Awaiting confirmation"}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyScript(
                            key,
                            `Chào ${ord.customerName}, shop xác nhận đơn ${ord.orderCode} (${ord.qty}× ${ord.productName}, tổng ${formatVnd(ord.totalVnd)}) đang được chuẩn bị gửi sớm nhất ạ. Anh/chị xác nhận lại địa chỉ ${ord.shippingAddress} giúp em nhé!`,
                            isVi ? `Đã copy tin nhắn xác nhận đơn ${ord.orderCode}!` : "Copied confirmation!",
                          )
                        }
                        className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        {copiedId === key ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{isVi ? "Nhắn Zalo" : "Copy Msg"}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Upcoming Birthdays Queue */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Cake className="w-4 h-4 text-rose-600" />
              <span>{isVi ? "2. Sinh nhật khách VIP tuần này (Gửi lời chúc + Voucher)" : "2. VIP Birthdays This Week"}</span>
            </h3>

            {upcomingBirthdays.length === 0 ? (
              <div className="p-4 text-xs text-slate-500 bg-slate-50 rounded-xl">
                {isVi
                  ? "Chưa có sinh nhật nào trong 7 ngày tới. Bạn có thể cập nhật ngày sinh khách trong tab Voucher & Loyalty VIP."
                  : "No birthdays in the next 7 days."}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {upcomingBirthdays.map((vip) => {
                  const key = `bday-${vip.phone}`;
                  const done = Boolean(dismissedAutoIds[key]);
                  return (
                    <div
                      key={vip.phone}
                      className={`p-3.5 flex items-center justify-between gap-3 ${
                        done ? "bg-emerald-50/40 opacity-70" : "bg-white"
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            setDismissedAutoIds((p) => ({ ...p, [key]: !p[key] }))
                          }
                          className="mt-0.5 text-slate-400 hover:text-rose-600 shrink-0"
                        >
                          {done ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                        <div className="min-w-0 text-xs">
                          <div className={`font-semibold text-slate-900 ${done ? "line-through" : ""}`}>
                            {vip.customerName} · <span className="font-mono text-rose-700">{vip.birthdayMmDd}</span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {vip.tierLabelVi} · {vip.availablePoints} điểm · {vip.phone}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyScript(
                            key,
                            `Chúc mừng sinh nhật ${vip.customerName}! Cảm ơn bạn đã là khách ${vip.tierLabelVi} thân thiết. Shop xin gửi tặng riêng mã quà tặng ${firstActiveVoucher} để giảm ngay cho đơn hàng trong tháng sinh nhật nhé!`,
                            isVi ? `Đã copy lời chúc sinh nhật + mã ${firstActiveVoucher}!` : "Copied birthday wish!",
                          )
                        }
                        className="px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        {copiedId === key ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{isVi ? "Copy chúc + Mã" : "Copy Wish"}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Column 2: Custom Sale Checklist + Reorder Reminders */}
        <div className="space-y-5">
          {/* Manual Sales Task Checklist */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-blue-600" />
              <span>{isVi ? "3. Danh sách việc cần gọi / chốt đơn hôm nay" : "3. Today's Sales Checklist"}</span>
            </h3>

            <form onSubmit={handleAddTask} className="space-y-2.5">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={isVi ? "Nhập việc cần làm (VD: Gọi chốt đơn sỉ 20kg anh Nam)..." : "Add sales follow-up task..."}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newCustomer}
                  onChange={(e) => setNewCustomer(e.target.value)}
                  placeholder={isVi ? "Tên khách / SĐT (tùy chọn)" : "Customer / Phone"}
                  className="flex-1 min-w-[160px] px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as "high" | "normal")}
                  className="px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="high">{isVi ? "Ưu tiên cao" : "High"}</option>
                  <option value="normal">{isVi ? "Bình thường" : "Normal"}</option>
                </select>
                <button
                  type="submit"
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isVi ? "Thêm việc" : "Add"}</span>
                </button>
              </div>
            </form>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {tasks.map((t) => (
                <div
                  key={t.id}
                  className={`p-3.5 flex items-start justify-between gap-3 ${
                    t.done ? "bg-emerald-50/40" : "bg-white"
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        setTasks((prev) =>
                          prev.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)),
                        )
                      }
                      className="mt-0.5 text-slate-400 hover:text-blue-600 shrink-0"
                    >
                      {t.done ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                    <div className="min-w-0 text-xs space-y-0.5">
                      <div className={`font-semibold text-slate-900 ${t.done ? "line-through text-slate-500" : ""}`}>
                        {t.title}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {t.customerRef} ·{" "}
                        <span className={t.priority === "high" ? "text-rose-600 font-semibold" : ""}>
                          {t.priority === "high" ? (isVi ? "Gấp hôm nay" : "High") : isVi ? "Thường" : "Normal"}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTasks((prev) => prev.filter((x) => x.id !== t.id))}
                    aria-label="Delete task"
                    className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Reorder & Nurturing CRM Leads */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-emerald-600" />
              <span>{isVi ? "4. Khách CRM cần chăm sóc tái đặt hàng" : "4. CRM Reorder Check-In"}</span>
            </h3>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {reorderLeads.map((lead) => {
                const key = `lead-${lead.id}`;
                return (
                  <div key={lead.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 text-xs">
                      <div className="font-semibold text-slate-900 truncate">
                        {lead.fullName} · <span className="font-mono text-slate-500">{lead.phone}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {lead.city} · {lead.interest}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyScript(
                          key,
                          `Chào ${lead.fullName}, đợt hàng trước anh/chị dùng gần hết chưa ạ? Hôm nay xưởng có lô mới ra rất thơm ngon, em giữ sẵn ưu đãi mã ${firstActiveVoucher} cho đơn đặt lại của mình nhé!`,
                          isVi ? `Đã copy tin nhắn hỏi thăm ${lead.fullName}!` : "Copied check-in message!",
                        )
                      }
                      className="px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg whitespace-nowrap shrink-0"
                    >
                      {copiedId === key ? "Đã copy" : isVi ? "Copy hỏi tái đặt" : "Copy Check-in"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
