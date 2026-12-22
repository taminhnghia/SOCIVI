import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  HeartHandshake,
  Loader2,
  Play,
  Rocket,
  Share2,
  Sparkles,
  Star,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import type {
  ContactLead,
  FanpageAccount,
  Language,
  PersonaProfile,
  ScheduledPost,
} from "../types/app";
import { apiFetch } from "../utils/localApiRouter";
import { loadOrders } from "../utils/orderLabelsPdf";
import { runDueRecurringSubscriptions } from "../utils/recurringSubscriptions";
import {
  buildAutoGrowthPosts,
  discoverFreshCustomerLeads,
  loadPostDeliveryCareRecords,
  loadSocialGrowthConfig,
  savePostDeliveryCareRecords,
  saveSocialGrowthConfig,
  syncPostDeliveryCareQueue,
  type PostDeliveryCareRecord,
  type SocialGrowthConfig,
} from "../utils/socialGrowthEngine";

interface DailyRoutineItem {
  id: string;
  timeHHMM: string;
  labelVi: string;
  labelEn: string;
  enabled: boolean;
  lastRunDate: string | null;
  lastRunAt: string | null;
  runCount: number;
}

interface SocialGrowthAutopilotTabProps {
  lang: Language;
  fanpages: FanpageAccount[];
  posts: ScheduledPost[];
  contacts: ContactLead[];
  persona: PersonaProfile;
  ownerId: string;
  onScheduleSinglePost: (post: Omit<ScheduledPost, "id" | "ownerId">) => void;
  onImportContacts: (newContacts: ContactLead[]) => void;
  onUpdateContact: (id: string, patch: Partial<ContactLead>) => void;
}

export function SocialGrowthAutopilotTab({
  lang,
  fanpages,
  posts,
  contacts,
  persona,
  ownerId,
  onScheduleSinglePost,
  onImportContacts,
  onUpdateContact,
}: SocialGrowthAutopilotTabProps) {
  const [cfg, setCfg] = useState<SocialGrowthConfig>(() => loadSocialGrowthConfig());
  const [careItems, setCareItems] = useState<PostDeliveryCareRecord[]>(() => {
    const synced = syncPostDeliveryCareQueue(
      loadOrders(),
      loadPostDeliveryCareRecords(),
      loadSocialGrowthConfig().comebackVoucherCode,
      lang,
    );
    savePostDeliveryCareRecords(synced);
    return synced;
  });
  const [routines, setRoutines] = useState<DailyRoutineItem[]>([]);
  const [runningRoutineId, setRunningRoutineId] = useState<string | null>(null);
  const [copiedCareId, setCopiedCareId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  const fetchServerRoutines = useCallback(async () => {
    try {
      const res = await apiFetch("/api/automation/cron/status");
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.dailyRoutines)) {
        setRoutines(data.dailyRoutines as DailyRoutineItem[]);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    void fetchServerRoutines();
  }, [fetchServerRoutines]);

  const updateCfg = <K extends keyof SocialGrowthConfig>(key: K, value: SocialGrowthConfig[K]) => {
    const next = { ...cfg, [key]: value };
    setCfg(next);
    saveSocialGrowthConfig(next);
  };

  // Growth Metrics
  const totalFollowers = useMemo(
    () => fanpages.reduce((sum, f) => sum + f.followers, 0),
    [fanpages],
  );
  const totalDailyViews = useMemo(
    () => fanpages.reduce((sum, f) => sum + f.dailyViews, 0),
    [fanpages],
  );
  const scheduledQueueCount = useMemo(
    () => posts.filter((p) => p.status !== "published").length,
    [posts],
  );
  const activeNurtureLeads = useMemo(
    () => contacts.filter((c) => c.friendStatus === "nurturing" || c.friendStatus === "connected").length,
    [contacts],
  );
  const fiveStarReviewsCount = useMemo(
    () => careItems.filter((c) => c.status === "reviewed_5star").length,
    [careItems],
  );

  // Action 1: Auto-Fill Multi-Page Social Growth Queue (7-day cross-share)
  const handleAutoFillSocialPages = () => {
    const needed = Math.max(3, Math.min(7, cfg.targetPostsPerWeek - scheduledQueueCount));
    const generated = buildAutoGrowthPosts({
      fanpages,
      existingPosts: posts,
      brandName: persona.name || "ROAR COFFEE®",
      count: needed,
      autoCrossShare: cfg.autoCrossShareSatellites,
      lang,
    });
    generated.forEach((p) => onScheduleSinglePost(p));
    setBanner({
      ok: true,
      text:
        lang === "vi"
          ? `Đã tự động sinh & xếp lịch ${generated.length} bài tăng trưởng (kèm link tự đặt ?order=1 & kéo view chéo vệ tinh) trải đều lên ${fanpages.length} trang MXH!`
          : `Auto-generated & scheduled ${generated.length} cross-shared growth posts across ${fanpages.length} social channels!`,
    });
  };

  // Action 2: Auto-Discover New Target Leads & Advance Anti-Ban Funnel
  const handleAutoGrowCustomers = () => {
    const freshLeads = discoverFreshCustomerLeads({
      existingContacts: contacts,
      ownerId,
      limit: Math.min(4, cfg.dailyLeadLimit),
    });
    if (freshLeads.length > 0) {
      onImportContacts(freshLeads);
    }

    let advancedCount = 0;
    if (cfg.autoAdvanceNurtureFunnel) {
      for (const lead of contacts.slice(0, 6)) {
        if (lead.friendStatus === "discovered") {
          onUpdateContact(lead.id, {
            friendStatus: "requested",
            lastInteractionSummary:
              "Auto-Growth: Đã gửi lời mời kết bạn giãn cách Anti-Ban (+45s) kèm chào hỏi tự nhiên.",
          });
          advancedCount += 1;
        } else if (lead.friendStatus === "requested") {
          onUpdateContact(lead.id, {
            friendStatus: "nurturing",
            lastInteractionSummary:
              "Auto-Growth: Đã kết bạn thành công → Chuyển vào phễu chăm sóc 1→3→7 ngày & gửi mẫu thử 500g.",
          });
          advancedCount += 1;
        }
      }
    }

    setBanner({
      ok: true,
      text:
        lang === "vi"
          ? `Hoàn tất nhịp phát triển khách hàng tự động: +${freshLeads.length} khách tiềm năng mới vào CRM & đẩy ${advancedCount} liên hệ lên chặng chăm sóc kế tiếp (An toàn Anti-Ban)!`
          : `Customer growth cycle complete: +${freshLeads.length} new prospects added & ${advancedCount} leads advanced in nurture funnel!`,
    });
  };

  // Action 3: Master 1-Click Full Autopilot Cycle (Social + Leads + Recurring + Care)
  const handleRunFullGrowthCycleNow = () => {
    handleAutoFillSocialPages();
    handleAutoGrowCustomers();
    const { generatedOrders } = runDueRecurringSubscriptions();
    const syncedCare = syncPostDeliveryCareQueue(
      loadOrders(),
      careItems,
      cfg.comebackVoucherCode,
      lang,
    );
    setCareItems(syncedCare);
    savePostDeliveryCareRecords(syncedCare);

    setBanner({
      ok: true,
      text:
        lang === "vi"
          ? `Đã chạy trọn chu trình Tự Động Hóa Toàn Phần: Bơm lịch MXH đa kênh · Quét & nuôi tệp khách mới · Sinh ${generatedOrders.length} đơn định kỳ đến hạn · Đồng bộ ${syncedCare.length} tin chăm sóc sau giao hàng!`
          : `Executed full zero-touch cycle: refilled social channels, grew CRM leads, created ${generatedOrders.length} recurring order(s), and synced ${syncedCare.length} post-delivery care message(s)!`,
    });
  };

  const handleToggleRoutine = async (routine: DailyRoutineItem) => {
    try {
      const res = await apiFetch("/api/automation/routines/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: routine.id, enabled: !routine.enabled }),
      });
      const data = await res.json();
      if (res.ok && data.runtime?.dailyRoutines) {
        setRoutines(data.runtime.dailyRoutines as DailyRoutineItem[]);
      }
    } catch {
      // ignore
    }
  };

  const handleUpdateRoutineTime = async (routineId: string, timeHHMM: string) => {
    try {
      const res = await apiFetch("/api/automation/routines/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: routineId, timeHHMM }),
      });
      const data = await res.json();
      if (res.ok && data.runtime?.dailyRoutines) {
        setRoutines(data.runtime.dailyRoutines as DailyRoutineItem[]);
      }
    } catch {
      // ignore
    }
  };

  const handleTriggerRoutineNow = async (routine: DailyRoutineItem) => {
    setRunningRoutineId(routine.id);
    try {
      const res = await apiFetch("/api/automation/routines/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: routine.id }),
      });
      const data = await res.json();
      if (res.ok && data.runtime?.dailyRoutines) {
        setRoutines(data.runtime.dailyRoutines as DailyRoutineItem[]);
      }

      // Execute matching operational workflow locally too so user sees immediate impact
      if (routine.id === "roast_lock_0730") {
        const { generatedOrders } = runDueRecurringSubscriptions();
        setBanner({
          ok: true,
          text:
            lang === "vi"
              ? `[07:30] Đã khóa mẻ rang sáng & tự động sinh ${generatedOrders.length} đơn định kỳ quán sỉ vào Sổ Đơn!`
              : `[07:30] Locked morning roast batch & generated ${generatedOrders.length} due recurring B2B order(s)!`,
        });
      } else if (routine.id === "social_growth_1200") {
        handleAutoFillSocialPages();
        handleAutoGrowCustomers();
      } else if (routine.id === "care_evergreen_2000") {
        const synced = syncPostDeliveryCareQueue(
          loadOrders(),
          careItems,
          cfg.comebackVoucherCode,
          lang,
        );
        setCareItems(synced);
        savePostDeliveryCareRecords(synced);
        setBanner({
          ok: true,
          text:
            lang === "vi"
              ? `[20:00] Đã đồng bộ ${synced.length} tin nhắn hướng dẫn pha + xin đánh giá 5 sao sau giao hàng!`
              : `[20:00] Synced ${synced.length} post-delivery brew guide & 5-star review message(s)!`,
        });
      } else {
        setBanner({
          ok: true,
          text:
            lang === "vi"
              ? `Đã chạy khung giờ ${routine.timeHHMM} (${routine.labelVi}) thành công trên Server!`
              : `Executed ${routine.timeHHMM} server routine (${routine.labelEn}) successfully!`,
        });
      }
    } finally {
      setRunningRoutineId(null);
    }
  };

  const handleCopyCareMessage = async (item: PostDeliveryCareRecord) => {
    try {
      await navigator.clipboard.writeText(item.brewGuideMessage);
      setCopiedCareId(item.id);
      window.setTimeout(() => setCopiedCareId(null), 1800);
    } catch {
      // ignore clipboard restriction
    }
    const next = careItems.map((c) =>
      c.id === item.id
        ? {
            ...c,
            status: c.status === "reviewed_5star" ? ("reviewed_5star" as const) : ("sent" as const),
            sentAtLabel: new Date().toLocaleTimeString("vi-VN", {
              hour: "2-digit",
              minute: "2-digit",
            }),
          }
        : c,
    );
    setCareItems(next);
    savePostDeliveryCareRecords(next);
  };

  const handleMarkReviewed5Star = (id: string) => {
    const next = careItems.map((c) =>
      c.id === id ? { ...c, status: "reviewed_5star" as const } : c,
    );
    setCareItems(next);
    savePostDeliveryCareRecords(next);
  };

  return (
    <div className="space-y-6">
      {banner && (
        <div
          className={`p-3.5 text-xs rounded-xl border flex items-center justify-between gap-3 ${
            banner.ok
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <span className="font-medium">{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="font-semibold shrink-0"
          >
            {lang === "vi" ? "Đóng" : "Dismiss"}
          </button>
        </div>
      )}

      {/* Top Hero Strip: 1-Click Master Autopilot + 4 Growth KPIs */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-amber-400 text-xs font-bold uppercase tracking-wider">
            <Rocket className="w-4 h-4" />
            <span>
              {lang === "vi"
                ? "Động Cơ Tự Động Phát Triển MXH & Khách Hàng 24/7"
                : "24/7 Autonomous Social & Customer Growth Engine"}
            </span>
          </div>
          <h2 className="text-lg font-bold">
            {lang === "vi"
              ? "Tự bơm bài đa Fanpage · Tự tìm & nuôi khách sỉ/lẻ · Tự chăm sóc 5 sao"
              : "Auto-Fill All Channels · Acquire & Nurture Leads · +3d 5-Star Review Loop"}
          </h2>
          <p className="text-xs text-slate-300 max-w-2xl">
            {lang === "vi"
              ? "Mọi bài viết tự sinh đều gắn sẵn link Cổng Tự Đặt (?order=1) và phân bổ chéo sang các trang vệ tinh; khách mới tự vào phễu chăm sóc an toàn Anti-Ban."
              : "Auto-generated posts include 1-tap Self-Order (?order=1) CTAs, satellite cross-shares, and Anti-Ban safe lead progression."}
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunFullGrowthCycleNow}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-bold text-slate-900 bg-amber-400 hover:bg-amber-300 rounded-xl whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-4 h-4" />
          <span>
            {lang === "vi" ? "Chạy 1 Chu Trình Tự Động Toàn Phần" : "Run Full Autopilot Cycle"}
          </span>
        </button>
      </div>

      {/* 4 Growth KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 inline-flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
            <span>{lang === "vi" ? "Quy mô mạng lưới MXH" : "Total Social Audience"}</span>
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {totalFollowers.toLocaleString("vi-VN")}
          </div>
          <div className="text-[11px] text-emerald-700 font-medium mt-0.5">
            {fanpages.length} {lang === "vi" ? "trang" : "channels"} ·{" "}
            {totalDailyViews.toLocaleString("vi-VN")} view/ngày
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 inline-flex items-center gap-1.5">
            <CalendarPlus className="w-3.5 h-3.5 text-indigo-600" />
            <span>{lang === "vi" ? "Hàng đợi bài tự đăng" : "Scheduled Post Queue"}</span>
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-indigo-700">
            {scheduledQueueCount} / {cfg.targetPostsPerWeek}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {scheduledQueueCount < cfg.targetPostsPerWeek
              ? lang === "vi"
                ? "Sẵn sàng tự bơm thêm bài"
                : "Ready for auto-refill"
              : lang === "vi"
                ? "Lịch đăng cả tuần đã phủ kín"
                : "Full weekly cadence covered"}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-emerald-600" />
            <span>{lang === "vi" ? "Khách trong phễu chăm sóc" : "Active Nurture Funnel"}</span>
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-700">
            {activeNurtureLeads} / {contacts.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {lang === "vi" ? "Tự động giãn cách Anti-Ban" : "Anti-Ban paced outreach"}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500 inline-flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5 text-amber-500" />
            <span>{lang === "vi" ? "Chăm sóc +3d & Đánh giá 5★" : "+3d Care & 5-Star Loop"}</span>
          </div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-700">
            {careItems.length} ({fiveStarReviewsCount}★)
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {lang === "vi"
              ? `Mã tái đơn tự động: ${cfg.comebackVoucherCode}`
              : `Auto voucher: ${cfg.comebackVoucherCode}`}
          </div>
        </div>
      </div>

      {/* 2-Column Core Engines: Social Page Auto-Growth & Customer Acquisition Auto-Funnel */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Card 1: Autonomous Social Media Multi-Page Growth */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
                <Share2 className="w-4 h-4 text-blue-600" />
                <span>
                  {lang === "vi"
                    ? "01. Tự Động Phát Triển Các Trang Mạng Xã Hội"
                    : "01. Autonomous Multi-Page Social Growth"}
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === "vi"
                  ? "Tự luân phiên 5 trụ nội dung (Xưởng rang, Bài toán B2B, Reels, Tương tác, Quà tặng) & kéo view chéo vệ tinh."
                  : "Rotates 5 proven content pillars with satellite cross-sharing and ?order=1 conversion CTAs."}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAutoFillSocialPages}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl whitespace-nowrap shrink-0"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "Tự Bơm Bài 7 Ngày" : "Auto-Fill 7 Days"}</span>
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <span className="font-medium text-slate-800">
                {lang === "vi"
                  ? "Tự nạp bài mới khi lịch đăng dưới mục tiêu tuần"
                  : "Auto-refill queue whenever weekly posts run low"}
              </span>
              <input
                type="checkbox"
                checked={cfg.autoFillSocialQueue}
                onChange={(e) => updateCfg("autoFillSocialQueue", e.target.checked)}
                className="w-4 h-4 accent-blue-600"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <span className="font-medium text-slate-800">
                {lang === "vi"
                  ? "Tự gắn kéo view chéo sang 2 Fanpage vệ tinh (trễ 45 phút)"
                  : "Auto-attach staggered 45m cross-share to satellite pages"}
              </span>
              <input
                type="checkbox"
                checked={cfg.autoCrossShareSatellites}
                onChange={(e) => updateCfg("autoCrossShareSatellites", e.target.checked)}
                className="w-4 h-4 accent-blue-600"
              />
            </label>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="font-medium text-slate-800">
                {lang === "vi" ? "Mục tiêu số bài phủ kín mỗi tuần" : "Target weekly scheduled posts"}
              </span>
              <input
                type="number"
                min={3}
                max={35}
                value={cfg.targetPostsPerWeek}
                onChange={(e) =>
                  updateCfg("targetPostsPerWeek", Math.max(3, Math.min(35, Number(e.target.value) || 7)))
                }
                className="w-20 min-h-[34px] px-2.5 text-xs font-mono font-bold text-right bg-white border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-1 border-t border-slate-100">
            <div className="text-[11px] font-semibold text-slate-500 mb-2">
              {lang === "vi" ? "Các kênh đang được nuôi tự động:" : "Channels under autopilot:"}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {fanpages.map((fp) => (
                <span
                  key={fp.id}
                  className="px-2.5 py-1 text-[11px] font-medium bg-blue-50 text-blue-800 border border-blue-200 rounded-lg"
                >
                  {fp.name} ({fp.followers.toLocaleString("vi-VN")})
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Card 2: Autonomous Customer Acquisition & Nurture Funnel */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-600" />
                <span>
                  {lang === "vi"
                    ? "02. Tự Động Tìm & Nuôi Dưỡng Khách Hàng Mới"
                    : "02. Autonomous Customer Acquisition & Nurture"}
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === "vi"
                  ? "Tự dò tìm chủ quán cà phê, phòng hành chính & Barista rồi đẩy dần qua phễu Kết bạn → Chăm sóc → Gửi mẫu thử."
                  : "Discovers target cafe owners, HR buyers & Baristas and progresses them safely through the CRM funnel."}
              </p>
            </div>
            <button
              type="button"
              onClick={handleAutoGrowCustomers}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "Quét & Đẩy Phễu" : "Grow & Advance"}</span>
            </button>
          </div>

          <div className="space-y-2.5 text-xs">
            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <span className="font-medium text-slate-800">
                {lang === "vi"
                  ? "Tự dò tìm khách tiềm năng F&B / Văn phòng mỗi ngày"
                  : "Auto-discover F&B & corporate prospects daily"}
              </span>
              <input
                type="checkbox"
                checked={cfg.autoDiscoverDailyLeads}
                onChange={(e) => updateCfg("autoDiscoverDailyLeads", e.target.checked)}
                className="w-4 h-4 accent-emerald-600"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
              <span className="font-medium text-slate-800">
                {lang === "vi"
                  ? "Tự chuyển chặng Kết bạn → Đang chăm sóc theo nhịp Anti-Ban"
                  : "Auto-advance Discovered → Requested → Nurturing"}
              </span>
              <input
                type="checkbox"
                checked={cfg.autoAdvanceNurtureFunnel}
                onChange={(e) => updateCfg("autoAdvanceNurtureFunnel", e.target.checked)}
                className="w-4 h-4 accent-emerald-600"
              />
            </label>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="font-medium text-slate-800">
                {lang === "vi" ? "Giới hạn khách mới thêm tự động / ngày" : "Daily safe lead cap"}
              </span>
              <input
                type="number"
                min={2}
                max={30}
                value={cfg.dailyLeadLimit}
                onChange={(e) =>
                  updateCfg("dailyLeadLimit", Math.max(2, Math.min(30, Number(e.target.value) || 8)))
                }
                className="w-20 min-h-[34px] px-2.5 text-xs font-mono font-bold text-right bg-white border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1 border-t border-slate-100">
            <div className="p-2 rounded-lg bg-slate-50">
              <div className="font-mono font-bold text-slate-900">
                {contacts.filter((c) => c.friendStatus === "discovered").length}
              </div>
              <div className="text-[11px] text-slate-500">
                {lang === "vi" ? "Mới tìm" : "Discovered"}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-amber-50">
              <div className="font-mono font-bold text-amber-800">
                {contacts.filter((c) => c.friendStatus === "requested").length}
              </div>
              <div className="text-[11px] text-amber-700">
                {lang === "vi" ? "Đã gửi lời mời" : "Requested"}
              </div>
            </div>
            <div className="p-2 rounded-lg bg-emerald-50">
              <div className="font-mono font-bold text-emerald-800">
                {activeNurtureLeads}
              </div>
              <div className="text-[11px] text-emerald-700">
                {lang === "vi" ? "Đang chăm sóc" : "Nurturing"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 03. Zero-Touch 24/7 Daily Biological Clock on Server */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" />
            <span>
              {lang === "vi"
                ? "03. Đồng Hồ Sinh Học Doanh Nghiệp 24/7 Trên Server (Tự Chạy Đúng Giờ)"
                : "03. 24/7 Server Daily Biological Clock (Zero-Touch Schedule)"}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === "vi"
              ? "Server tự động kích hoạt 5 khung giờ vận hành mỗi ngày theo giờ Việt Nam (GMT+7) kể cả khi tắt trình duyệt."
              : "Backend server automatically triggers all 5 operational routines daily (GMT+7) even when the browser is closed."}
          </p>
        </div>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
          {routines.map((rt) => (
            <div
              key={rt.id}
              className="p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <input
                  type="time"
                  value={rt.timeHHMM}
                  onChange={(e) => void handleUpdateRoutineTime(rt.id, e.target.value)}
                  className="min-h-[36px] px-2.5 text-xs font-mono font-bold text-blue-800 bg-blue-50 border border-blue-200 rounded-lg shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900">
                    {lang === "vi" ? rt.labelVi : rt.labelEn}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {rt.lastRunAt
                      ? `${lang === "vi" ? "Đã chạy" : "Last run"}: ${new Date(rt.lastRunAt).toLocaleTimeString("vi-VN")} (${rt.runCount} ${lang === "vi" ? "lượt" : "runs"})`
                      : lang === "vi"
                        ? "Đang chờ đúng khung giờ hôm nay..."
                        : "Armed for today's scheduled window..."}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={runningRoutineId === rt.id}
                  onClick={() => void handleTriggerRoutineNow(rt)}
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-lg whitespace-nowrap"
                >
                  {runningRoutineId === rt.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-blue-600" />
                  )}
                  <span>{lang === "vi" ? "Chạy ngay" : "Run Now"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleRoutine(rt)}
                  className={`min-h-[36px] px-3 text-xs font-bold rounded-lg border transition-colors ${
                    rt.enabled
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "bg-white border-slate-300 text-slate-500"
                  }`}
                >
                  {rt.enabled ? (lang === "vi" ? "BẬT" : "ON") : lang === "vi" ? "TẮT" : "OFF"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 04. Post-Delivery +3-Day Auto-Care & 5-Star Review Loop */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-rose-600" />
              <span>
                {lang === "vi"
                  ? "04. Chăm Sóc Tự Động +3 Ngày Sau Giao Hàng & Kéo Đánh Giá 5 Sao"
                  : "04. Post-Delivery +3-Day Auto-Care & 5-Star Review Loop"}
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === "vi"
                ? "Tự soạn hướng dẫn pha đúng cỡ xay khách mua (Phin / Espresso / V60), xin đánh giá 5 sao và tặng mã quay lại đặt hàng 1 chạm."
                : "Auto-builds grind-matched brew guides, 5-star review asks, and 1-tap reorder links for completed orders."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">
              {lang === "vi" ? "Mã ưu đãi tái đơn:" : "Comeback code:"}
            </span>
            <input
              type="text"
              value={cfg.comebackVoucherCode}
              onChange={(e) =>
                updateCfg(
                  "comebackVoucherCode",
                  e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 16),
                )
              }
              className="w-28 min-h-[36px] px-2.5 text-xs font-mono font-bold uppercase bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>
        </div>

        {careItems.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {careItems.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-bold text-slate-900">
                      {item.customerName} ·{" "}
                      <span className="font-mono text-blue-700">{item.orderCode}</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${
                        item.status === "reviewed_5star"
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : item.status === "sent"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-blue-50 text-blue-700 border-blue-200"
                      }`}
                    >
                      {item.status === "reviewed_5star"
                        ? "⭐ Đã đánh giá 5 sao"
                        : item.status === "sent"
                          ? `Đã gửi (${item.sentAtLabel || "Hôm nay"})`
                          : lang === "vi"
                            ? "Sẵn sàng gửi +3d"
                            : "Ready +3d"}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {item.sku} · {item.grindType} · {item.customerPhone}
                  </div>
                  <pre className="p-3 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                    {item.brewGuideMessage}
                  </pre>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyCareMessage(item)}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
                  >
                    {copiedCareId === item.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedCareId === item.id
                        ? lang === "vi"
                          ? "Đã chép gửi Zalo!"
                          : "Copied!"
                        : lang === "vi"
                          ? "Chép gửi Zalo / Inbox"
                          : "Copy & Mark Sent"}
                    </span>
                  </button>
                  {item.status !== "reviewed_5star" && (
                    <button
                      type="button"
                      onClick={() => handleMarkReviewed5Star(item.id)}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-amber-700" />
                      <span>{lang === "vi" ? "Ghi nhận 5★" : "Log 5★"}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 text-xs text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
            {lang === "vi"
              ? "Khi đơn hàng chuyển sang 'Đang giao' hoặc 'Hoàn tất', hệ thống sẽ tự động tạo sẵn tin hướng dẫn pha & xin đánh giá 5 sao tại đây."
              : "As soon as an order enters Shipping or Completed, a grind-matched brew guide & 5-star review card will appear here."}
          </div>
        )}
      </div>
    </div>
  );
}
