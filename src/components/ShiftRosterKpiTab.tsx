import React, { useMemo, useState } from "react";
import { CalendarRange, CheckCircle2, Download, Plus, Trash2, Users } from "lucide-react";
import type { Language } from "../types/app";
import { formatVnd } from "../utils/productCatalog";

interface ShiftRosterKpiTabProps {
  lang: Language;
}

const SHIFT_ROSTER_KEY = "socialflow_shift_roster_v1";

const WEEK_DAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] as const;
const SHIFT_SLOTS = [
  { id: "morning", label: "Ca Sáng (08:00–12:00)" },
  { id: "afternoon", label: "Ca Chiều (12:00–17:30)" },
  { id: "evening", label: "Ca Tối (17:30–22:30)" },
] as const;

interface SalesStaffMember {
  id: string;
  name: string;
  role: string;
  shiftPayVnd: number;
  commissionPct: number;
  monthlyTargetVnd: number;
  checkedInShifts: number;
  closedOrders: number;
  closedRevenueVnd: number;
}

interface RosterState {
  staff: SalesStaffMember[];
  // key format: `${dayIndex}-${slotId}` -> staffId
  assignments: Record<string, string>;
}

const DEFAULT_ROSTER: RosterState = {
  staff: [
    {
      id: "st-1",
      name: "Nguyễn Minh Anh",
      role: "Sale Trực Page",
      shiftPayVnd: 150_000,
      commissionPct: 3,
      monthlyTargetVnd: 60_000_000,
      checkedInShifts: 18,
      closedOrders: 74,
      closedRevenueVnd: 64_500_000,
    },
    {
      id: "st-2",
      name: "Trần Quốc Bảo",
      role: "Sale Zalo & Hotline",
      shiftPayVnd: 160_000,
      commissionPct: 3.5,
      monthlyTargetVnd: 75_000_000,
      checkedInShifts: 16,
      closedOrders: 59,
      closedRevenueVnd: 58_200_000,
    },
    {
      id: "st-3",
      name: "Lê Thu Hà",
      role: "Trực Ca Tối & Livestream",
      shiftPayVnd: 180_000,
      commissionPct: 4,
      monthlyTargetVnd: 50_000_000,
      checkedInShifts: 14,
      closedOrders: 62,
      closedRevenueVnd: 68_000_000,
    },
  ],
  assignments: {
    "0-morning": "st-1",
    "0-afternoon": "st-2",
    "0-evening": "st-3",
    "1-morning": "st-1",
    "1-afternoon": "st-2",
    "1-evening": "st-3",
    "2-morning": "st-2",
    "2-afternoon": "st-1",
    "2-evening": "st-3",
    "3-morning": "st-1",
    "3-afternoon": "st-2",
    "3-evening": "st-3",
    "4-morning": "st-1",
    "4-afternoon": "st-2",
    "4-evening": "st-3",
    "5-morning": "st-2",
    "5-afternoon": "st-3",
    "5-evening": "st-1",
    "6-morning": "st-3",
    "6-afternoon": "st-1",
    "6-evening": "st-2",
  },
};

function loadRosterState(): RosterState {
  if (typeof window === "undefined") return DEFAULT_ROSTER;
  try {
    const raw = window.localStorage.getItem(SHIFT_ROSTER_KEY);
    if (!raw) return DEFAULT_ROSTER;
    const parsed = JSON.parse(raw) as Partial<RosterState>;
    if (Array.isArray(parsed.staff) && parsed.staff.length > 0) {
      return {
        staff: parsed.staff,
        assignments: parsed.assignments || {},
      };
    }
    return DEFAULT_ROSTER;
  } catch {
    return DEFAULT_ROSTER;
  }
}

function calcKpiBonusVnd(revenueVnd: number, targetVnd: number): { bonusVnd: number; tierLabel: string } {
  if (targetVnd <= 0) return { bonusVnd: 0, tierLabel: "Chưa đạt KPI" };
  const ratio = revenueVnd / targetVnd;
  if (ratio >= 1.6) return { bonusVnd: 2_500_000, tierLabel: "Vượt 160% (+2.5tr)" };
  if (ratio >= 1.3) return { bonusVnd: 1_200_000, tierLabel: "Vượt 130% (+1.2tr)" };
  if (ratio >= 1.0) return { bonusVnd: 500_000, tierLabel: "Đạt 100% (+500k)" };
  return { bonusVnd: 0, tierLabel: `${Math.round(ratio * 100)}% chỉ tiêu` };
}

export function ShiftRosterKpiTab({ lang }: ShiftRosterKpiTabProps) {
  const [state, setState] = useState<RosterState>(() => loadRosterState());
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("Sale Trực Page");
  const [newShiftPay, setNewShiftPay] = useState(150_000);
  const [newCommissionPct, setNewCommissionPct] = useState(3);
  const [newTargetVnd, setNewTargetVnd] = useState(50_000_000);

  // Quick daily log inputs
  const [logStaffId, setLogStaffId] = useState<string>(() => state.staff[0]?.id || "");
  const [logOrdersDelta, setLogOrdersDelta] = useState<number>(1);
  const [logRevenueDelta, setLogRevenueDelta] = useState<number>(650_000);

  const persist = (next: RosterState) => {
    setState(next);
    try {
      window.localStorage.setItem(SHIFT_ROSTER_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleAssignCell = (cellKey: string, staffId: string) => {
    persist({
      ...state,
      assignments: {
        ...state.assignments,
        [cellKey]: staffId,
      },
    });
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const item: SalesStaffMember = {
      id: `st-${Date.now()}`,
      name: newName.trim(),
      role: newRole.trim() || "Sale Trực Page",
      shiftPayVnd: Math.max(0, newShiftPay),
      commissionPct: Math.max(0, newCommissionPct),
      monthlyTargetVnd: Math.max(1_000_000, newTargetVnd),
      checkedInShifts: 0,
      closedOrders: 0,
      closedRevenueVnd: 0,
    };
    const next = { ...state, staff: [...state.staff, item] };
    persist(next);
    setNewName("");
    if (!logStaffId) setLogStaffId(item.id);
  };

  const handleRemoveStaff = (id: string) => {
    const nextStaff = state.staff.filter((s) => s.id !== id);
    const nextAssign: Record<string, string> = {};
    for (const [k, v] of Object.entries(state.assignments)) {
      if (v !== id) nextAssign[k] = v;
    }
    persist({ staff: nextStaff, assignments: nextAssign });
  };

  const handleCheckInShift = (staffId: string) => {
    persist({
      ...state,
      staff: state.staff.map((s) =>
        s.id === staffId ? { ...s, checkedInShifts: s.checkedInShifts + 1 } : s,
      ),
    });
  };

  const handleLogSale = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = logStaffId || state.staff[0]?.id;
    if (!targetId) return;
    persist({
      ...state,
      staff: state.staff.map((s) =>
        s.id === targetId
          ? {
              ...s,
              closedOrders: s.closedOrders + Math.max(0, logOrdersDelta),
              closedRevenueVnd: s.closedRevenueVnd + Math.max(0, logRevenueDelta),
            }
          : s,
      ),
    });
  };

  const payrollSummary = useMemo(() => {
    return state.staff.map((s) => {
      const shiftSalaryVnd = s.checkedInShifts * s.shiftPayVnd;
      const commissionVnd = Math.round((s.closedRevenueVnd * s.commissionPct) / 100);
      const { bonusVnd, tierLabel } = calcKpiBonusVnd(s.closedRevenueVnd, s.monthlyTargetVnd);
      const totalIncomeVnd = shiftSalaryVnd + commissionVnd + bonusVnd;
      const weeklyScheduledCount = Object.values(state.assignments).filter((v) => v === s.id).length;
      return {
        ...s,
        shiftSalaryVnd,
        commissionVnd,
        bonusVnd,
        tierLabel,
        totalIncomeVnd,
        weeklyScheduledCount,
      };
    });
  }, [state]);

  const totals = useMemo(() => {
    return payrollSummary.reduce(
      (acc, r) => ({
        orders: acc.orders + r.closedOrders,
        revenue: acc.revenue + r.closedRevenueVnd,
        payroll: acc.payroll + r.totalIncomeVnd,
      }),
      { orders: 0, revenue: 0, payroll: 0 },
    );
  }, [payrollSummary]);

  const handleExportCsv = () => {
    const rows = [
      [
        "Nhân sự",
        "Vai trò",
        "Số ca check-in",
        "Lương ca (VND)",
        "Đơn chốt",
        "Doanh số (VND)",
        "Hoa hồng (VND)",
        "Thưởng KPI (VND)",
        "Tổng thu nhập (VND)",
      ],
      ...payrollSummary.map((r) => [
        `"${r.name.replace(/"/g, '""')}"`,
        `"${r.role.replace(/"/g, '""')}"`,
        String(r.checkedInShifts),
        String(r.shiftSalaryVnd),
        String(r.closedOrders),
        String(r.closedRevenueVnd),
        String(r.commissionVnd),
        String(r.bonusVnd),
        String(r.totalIncomeVnd),
      ]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bang-luong-kpi-sales-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header & Summary Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <CalendarRange className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              {lang === "vi"
                ? "Chia Ca Trực Page & Tính Thưởng KPI Sales"
                : "Page Shift Roster & Sales KPI Commission Tracker"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Xếp lịch trực Fanpage/Zalo 3 ca/ngày, bấm check-in ca & ghi nhận đơn chốt để tự động tính lương, hoa hồng và thưởng KPI.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg whitespace-nowrap shrink-0 self-start"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Xuất bảng lương KPI (.CSV)</span>
        </button>
      </div>

      {/* 3 Team KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tổng doanh số đội ngũ trong kỳ</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatVnd(totals.revenue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {totals.orders} đơn chốt thành công
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Quỹ lương ca + Hoa hồng + Thưởng KPI</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {formatVnd(totals.payroll)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Tỷ trọng chi phí sale:{" "}
            {totals.revenue > 0 ? `${((totals.payroll / totals.revenue) * 100).toFixed(1)}%` : "0%"}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Nhân sự trực Page đang hoạt động</p>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {state.staff.length} nhân sự
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Phủ sóng 21 ca trực / tuần (08:00–22:30)
          </p>
        </div>
      </div>

      {/* Weekly Shift Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Lịch phân ca trực Fanpage / Zalo theo tuần
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3 text-left font-medium w-44">Khung ca trực</th>
                {WEEK_DAYS.map((day) => (
                  <th key={day} className="py-2.5 px-1.5 text-center font-semibold">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {SHIFT_SLOTS.map((slot) => (
                <tr key={slot.id}>
                  <td className="py-2.5 pr-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {slot.label}
                  </td>
                  {WEEK_DAYS.map((_, dIdx) => {
                    const key = `${dIdx}-${slot.id}`;
                    const assignedId = state.assignments[key] || "";
                    return (
                      <td key={key} className="py-2 px-1">
                        <select
                          aria-label={`${slot.label} ${WEEK_DAYS[dIdx]}`}
                          value={assignedId}
                          onChange={(e) => handleAssignCell(key, e.target.value)}
                          className="w-full min-h-[38px] px-2 text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-md"
                        >
                          <option value="">-- Trống --</option>
                          {state.staff.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Daily Sale Log & Add Staff */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleLogSale}
          className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Ghi nhận chốt đơn nhanh trong ca
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Nhân sự chốt</span>
              <select
                value={logStaffId || state.staff[0]?.id || ""}
                onChange={(e) => setLogStaffId(e.target.value)}
                className="w-full min-h-[40px] px-2.5 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              >
                {state.staff.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Số đơn mới</span>
              <input
                type="number"
                min={1}
                value={logOrdersDelta}
                onChange={(e) => setLogOrdersDelta(Number(e.target.value) || 1)}
                className="w-full min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-600 dark:text-slate-400">Doanh số (VND)</span>
              <input
                type="number"
                step={50_000}
                min={0}
                value={logRevenueDelta}
                onChange={(e) => setLogRevenueDelta(Number(e.target.value) || 0)}
                className="w-full min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
              />
            </label>
          </div>
          <button
            type="submit"
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Cộng đơn & cập nhật KPI</span>
          </button>
        </form>

        <form
          onSubmit={handleAddStaff}
          className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
        >
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-slate-500" />
            <span>Thêm nhân sự trực Page / Sale</span>
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              required
              placeholder="Họ tên nhân sự"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="col-span-2 sm:col-span-1 min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
            />
            <input
              type="text"
              placeholder="Vai trò"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              className="min-h-[40px] px-3 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
            />
            <input
              type="number"
              step={10000}
              placeholder="Lương/ca"
              value={newShiftPay}
              onChange={(e) => setNewShiftPay(Number(e.target.value) || 0)}
              className="min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
            />
            <input
              type="number"
              step={0.5}
              placeholder="% Hoa hồng"
              value={newCommissionPct}
              onChange={(e) => setNewCommissionPct(Number(e.target.value) || 0)}
              className="min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
            />
            <input
              type="number"
              step={5_000_000}
              placeholder="KPI tháng"
              value={newTargetVnd}
              onChange={(e) => setNewTargetVnd(Number(e.target.value) || 0)}
              className="min-h-[40px] px-3 text-xs font-mono tabular-nums bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg"
            />
            <button
              type="submit"
              className="min-h-[40px] inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm</span>
            </button>
          </div>
        </form>
      </div>

      {/* Payroll & KPI Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Bảng chấm công ca & Tổng hợp hoa hồng KPI tháng
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3 font-medium">Nhân sự · Vai trò</th>
                <th className="py-2.5 px-2 font-medium text-right">Ca đã trực</th>
                <th className="py-2.5 px-2 font-medium text-right">Đơn · Doanh số</th>
                <th className="py-2.5 px-2 font-medium text-right">Hoa hồng</th>
                <th className="py-2.5 px-2 font-medium text-right">Mức thưởng KPI</th>
                <th className="py-2.5 px-2 font-medium text-right">Tổng thu nhập</th>
                <th className="py-2.5 pl-2 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {payrollSummary.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{r.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {r.role} · {r.weeklyScheduledCount} ca/tuần · KPI {formatVnd(r.monthlyTargetVnd)}
                    </p>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    <p>{r.checkedInShifts} ca</p>
                    <p className="text-[11px] text-slate-500">{formatVnd(r.shiftSalaryVnd)}</p>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    <p>{formatVnd(r.closedRevenueVnd)}</p>
                    <p className="text-[11px] text-slate-500">{r.closedOrders} đơn</p>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    <p>{formatVnd(r.commissionVnd)}</p>
                    <p className="text-[11px] text-slate-500">{r.commissionPct}%</p>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                    <span
                      className={
                        r.bonusVnd > 0
                          ? "font-semibold text-emerald-700 dark:text-emerald-400"
                          : "text-slate-500 dark:text-slate-400"
                      }
                    >
                      {r.tierLabel}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                    {formatVnd(r.totalIncomeVnd)}
                  </td>
                  <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleCheckInShift(r.id)}
                      className="min-h-[34px] px-2.5 py-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 rounded-md mr-1.5"
                    >
                      +1 Ca
                    </button>
                    <button
                      type="button"
                      aria-label="Xóa nhân sự"
                      onClick={() => handleRemoveStaff(r.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 align-middle"
                    >
                      <Trash2 className="w-3.5 h-3.5 inline" />
                    </button>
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
