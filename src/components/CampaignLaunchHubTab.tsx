import React, { useEffect, useMemo, useState } from "react";
import { Check, Clock, Plus, Rocket, RotateCcw, Trash2 } from "lucide-react";
import type { Language } from "../types/app";

interface CampaignLaunchHubTabProps {
  lang: Language;
}

const CAMPAIGN_HUB_KEY = "socialflow_campaign_hub_v1";

type TaskDepartment = "Video & Nội dung" | "Thiết kế & Ảnh" | "Mini-Game & Ưu đãi" | "Kho & VietQR" | "Trực Page & Sales";

interface LaunchTaskItem {
  id: string;
  department: TaskDepartment;
  title: string;
  owner: string;
  done: boolean;
}

interface CampaignHubState {
  campaignName: string;
  launchIso: string;
  revenueGoalVnd: number;
  orderGoalCount: number;
  tasks: LaunchTaskItem[];
}

function getDefaultLaunchIso(daysFromNow = 5): string {
  const d = new Date(Date.now() + daysFromNow * 86_400_000);
  d.setHours(20, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T20:00`;
}

const PRESET_CAMPAIGNS: Array<{ name: string; daysAhead: number; revGoal: number; ordGoal: number }> = [
  { name: "Mega Sale Ngày Đôi 12/12 · Bùng Nổ Đơn Hàng", daysAhead: 3, revGoal: 120_000_000, ordGoal: 350 },
  { name: "Chiến Dịch Quà Tết & Combo Sum Vầy", daysAhead: 14, revGoal: 280_000_000, ordGoal: 600 },
  { name: "Flash Sale Lương Về Cuối Tháng (48 Giờ)", daysAhead: 7, revGoal: 85_000_000, ordGoal: 240 },
  { name: "Ra Mắt Sản Phẩm Mới & Ưu Đãi Mở Bán", daysAhead: 5, revGoal: 60_000_000, ordGoal: 180 },
];

const DEFAULT_TASKS: LaunchTaskItem[] = [
  { id: "t-1", department: "Video & Nội dung", title: "Dựng 3 Video ngắn 9:16 + xuất kèm khung 1:1 & 16:9", owner: "Team Content", done: true },
  { id: "t-2", department: "Video & Nội dung", title: "Quét Policy Guard TikTok/FB ≥ 90 điểm & gửi duyệt nhóm", owner: "Trưởng nhóm", done: false },
  { id: "t-3", department: "Thiết kế & Ảnh", title: "Tạo bộ ảnh Carousel 6 trang + Cắt ảnh bìa 6 nền tảng", owner: "Design", done: false },
  { id: "t-4", department: "Thiết kế & Ảnh", title: "Xuất ảnh Menu bảng giá ưu đãi đính mã VietQR", owner: "Design", done: false },
  { id: "t-5", department: "Mini-Game & Ưu đãi", title: "Cấu hình Vòng Quay Voucher & mã Freeship ngày mở bán", owner: "Marketing", done: false },
  { id: "t-6", department: "Kho & VietQR", title: "Kiểm tồn kho SKU chủ lực, in sẵn mẫu tem nhiệt & kiểm tra VietQR", owner: "Vận hành Kho", done: false },
  { id: "t-7", department: "Trực Page & Sales", title: "Cập nhật mẫu câu trả lời nhanh (/gia, /ship, /ck) & lọc tệp RFM gửi tin trước 24h", owner: "Team Sales", done: false },
];

function loadCampaignHub(): CampaignHubState {
  const fallback: CampaignHubState = {
    campaignName: PRESET_CAMPAIGNS[0].name,
    launchIso: getDefaultLaunchIso(3),
    revenueGoalVnd: PRESET_CAMPAIGNS[0].revGoal,
    orderGoalCount: PRESET_CAMPAIGNS[0].ordGoal,
    tasks: DEFAULT_TASKS,
  };
  try {
    const raw = localStorage.getItem(CAMPAIGN_HUB_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CampaignHubState>;
    return {
      campaignName: parsed.campaignName || fallback.campaignName,
      launchIso: parsed.launchIso || fallback.launchIso,
      revenueGoalVnd: Number(parsed.revenueGoalVnd) || fallback.revenueGoalVnd,
      orderGoalCount: Number(parsed.orderGoalCount) || fallback.orderGoalCount,
      tasks: Array.isArray(parsed.tasks) && parsed.tasks.length > 0 ? parsed.tasks : DEFAULT_TASKS,
    };
  } catch {
    return fallback;
  }
}

export function CampaignLaunchHubTab({ lang }: CampaignLaunchHubTabProps) {
  const [state, setState] = useState<CampaignHubState>(() => loadCampaignHub());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDept, setNewTaskDept] = useState<TaskDepartment>("Video & Nội dung");
  const [newTaskOwner, setNewTaskOwner] = useState("Team Content");

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const persist = (updater: (prev: CampaignHubState) => CampaignHubState) => {
    setState((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(CAMPAIGN_HUB_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const countdown = useMemo(() => {
    const targetMs = Date.parse(state.launchIso);
    if (!Number.isFinite(targetMs)) {
      return { days: 0, hours: 0, mins: 0, secs: 0, launched: false };
    }
    const diff = targetMs - nowMs;
    if (diff <= 0) return { days: 0, hours: 0, mins: 0, secs: 0, launched: true };
    const totalSec = Math.floor(diff / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return { days, hours, mins, secs, launched: false };
  }, [state.launchIso, nowMs]);

  const doneCount = state.tasks.filter((t) => t.done).length;
  const readinessPct =
    state.tasks.length > 0 ? Math.round((doneCount / state.tasks.length) * 100) : 0;

  const handleApplyPreset = (preset: (typeof PRESET_CAMPAIGNS)[number]) => {
    persist((prev) => ({
      ...prev,
      campaignName: preset.name,
      launchIso: getDefaultLaunchIso(preset.daysAhead),
      revenueGoalVnd: preset.revGoal,
      orderGoalCount: preset.ordGoal,
    }));
  };

  const handleToggleTask = (id: string) => {
    persist((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    }));
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    persist((prev) => ({
      ...prev,
      tasks: [
        ...prev.tasks,
        {
          id: `t-${Date.now()}`,
          department: newTaskDept,
          title: newTaskTitle.trim(),
          owner: newTaskOwner.trim() || "Team",
          done: false,
        },
      ],
    }));
    setNewTaskTitle("");
  };

  const handleDeleteTask = (id: string) => {
    persist((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
  };

  const handleResetChecklist = () => {
    persist((prev) => ({
      ...prev,
      tasks: DEFAULT_TASKS.map((t) => ({ ...t, done: false })),
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Rocket className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi"
                ? "Trung Tâm Điều Phối Chiến Dịch Sale & Đếm Ngược Giờ G"
                : "Mega-Sale Campaign Launch Hub & Countdown"}
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Đồng bộ tiến độ chuẩn bị Video, Carousel, Vòng Quay, Kho hàng & Kịch bản Sales cho ngày đôi 11/11, 12/12, Tết.
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {PRESET_CAMPAIGNS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => handleApplyPreset(p)}
              className="min-h-[34px] px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 hover:text-blue-700 rounded-lg whitespace-nowrap shrink-0"
            >
              {p.name.split("·")[0].trim()}
            </button>
          ))}
        </div>
      </div>

      {/* Countdown & Goal Hero Card */}
      <div className="bg-slate-900 text-white rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-6 space-y-2.5">
          <div className="text-xs text-blue-300 font-semibold flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>{countdown.launched ? "CHIẾN DỊCH ĐANG DIỄN RA" : "ĐẾM NGƯỢC TỚI GIỜ MỞ BÁN"}</span>
          </div>
          <input
            type="text"
            value={state.campaignName}
            onChange={(e) => persist((prev) => ({ ...prev, campaignName: e.target.value }))}
            className="w-full bg-slate-800/80 border border-slate-700 rounded-lg px-3 py-2 text-base font-bold text-white"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs pt-1">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Thời điểm mở bán</label>
              <input
                type="datetime-local"
                value={state.launchIso}
                onChange={(e) => persist((prev) => ({ ...prev, launchIso: e.target.value }))}
                className="w-full bg-slate-800 border border-slate-700 rounded-md px-2 py-1.5 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Mục tiêu Doanh thu (VNĐ)</label>
              <input
                type="number"
                value={state.revenueGoalVnd}
                onChange={(e) =>
                  persist((prev) => ({ ...prev, revenueGoalVnd: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full bg-slate-800 border border-slate-700 rounded-md px-2 py-1.5 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Mục tiêu Số đơn</label>
              <input
                type="number"
                value={state.orderGoalCount}
                onChange={(e) =>
                  persist((prev) => ({ ...prev, orderGoalCount: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full bg-slate-800 border border-slate-700 rounded-md px-2 py-1.5 text-xs font-mono text-white"
              />
            </div>
          </div>
        </div>

        {/* Live 4-Digit Countdown Clock + Readiness Bar */}
        <div className="lg:col-span-6 space-y-4">
          <div className="grid grid-cols-4 gap-2.5 text-center">
            {[
              { label: "Ngày", val: countdown.days },
              { label: "Giờ", val: countdown.hours },
              { label: "Phút", val: countdown.mins },
              { label: "Giây", val: countdown.secs },
            ].map((box) => (
              <div key={box.label} className="bg-slate-800 border border-slate-700 rounded-xl py-3 px-2">
                <div className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-white">
                  {String(box.val).padStart(2, "0")}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">{box.label}</div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">Độ sẵn sàng trước giờ G</span>
              <span className="font-mono tabular-nums font-bold text-emerald-400">
                {doneCount}/{state.tasks.length} hạng mục ({readinessPct}%)
              </span>
            </div>
            <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{ width: `${readinessPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Checklist Container */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Checklist chuẩn bị liên phòng ban
          </h3>
          <button
            type="button"
            onClick={handleResetChecklist}
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-blue-600"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Đặt lại trạng thái</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {state.tasks.map((task) => (
            <div key={task.id} className="py-3 flex items-start sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleToggleTask(task.id)}
                className="flex items-start gap-3 text-left flex-1 min-w-0"
              >
                <span
                  className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                    task.done
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600"
                  }`}
                >
                  {task.done && <Check className="w-3.5 h-3.5" />}
                </span>
                <div className="min-w-0">
                  <div
                    className={`text-xs sm:text-sm font-medium ${
                      task.done
                        ? "line-through text-slate-400"
                        : "text-slate-900 dark:text-slate-100"
                    }`}
                  >
                    {task.title}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {task.department} · Phụ trách: {task.owner}
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleDeleteTask(task.id)}
                aria-label="Xóa đầu việc"
                className="p-1.5 text-slate-400 hover:text-red-600 shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddTask} className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <select
            value={newTaskDept}
            onChange={(e) => setNewTaskDept(e.target.value as TaskDepartment)}
            className="sm:col-span-3 min-h-[38px] px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            <option value="Video & Nội dung">Video & Nội dung</option>
            <option value="Thiết kế & Ảnh">Thiết kế & Ảnh</option>
            <option value="Mini-Game & Ưu đãi">Mini-Game & Ưu đãi</option>
            <option value="Kho & VietQR">Kho & VietQR</option>
            <option value="Trực Page & Sales">Trực Page & Sales</option>
          </select>
          <input
            type="text"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            placeholder="Thêm đầu việc cần hoàn thành trước giờ G..."
            className="sm:col-span-5 min-h-[38px] px-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <input
            type="text"
            value={newTaskOwner}
            onChange={(e) => setNewTaskOwner(e.target.value)}
            placeholder="Người phụ trách"
            className="sm:col-span-2 min-h-[38px] px-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
          <button
            type="submit"
            className="sm:col-span-2 min-h-[38px] inline-flex items-center justify-center gap-1 px-3 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm việc</span>
          </button>
        </form>
      </div>
    </div>
  );
}
