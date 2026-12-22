import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Banknote,
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Flame,
  Loader2,
  Play,
  RefreshCw,
  Repeat,
  Send,
  Server,
  ShieldCheck,
  Sliders,
  Sun,
  Truck,
  Webhook,
  Zap,
} from "lucide-react";
import type {
  ContactLead,
  FanpageAccount,
  Language,
  PersonaProfile,
  ScheduledPost,
} from "../types/app";
import {
  buildMorningCeoDigest,
  evaluateAutonomousRules,
  loadAutonomousRules,
  saveAutonomousRules,
  sendCeoDigestNotification,
  type AutonomousRulesConfig,
} from "../utils/autonomousRules";
import { buildRecycledPost, findEvergreenWinners } from "../utils/evergreenRecycle";
import { sendHotLeadAlert } from "../utils/hotLeadAlerts";
import { apiFetch } from "../utils/localApiRouter";
import {
  loadOrders,
  saveOrders,
  type GrindType,
  type RoarOrderRecord,
} from "../utils/orderLabelsPdf";
import {
  estimateUnitCostVnd,
  formatVnd,
  loadProductCatalog,
  saveProductCatalog,
} from "../utils/productCatalog";

import { SystemHealthPanel } from "./SystemHealthPanel";

interface ServerCronJob {
  id: string;
  title: string;
  targetPage: string;
  platform: string;
  scheduledAt: string;
  status:
    | "queued"
    | "processing"
    | "dispatched"
    | "confirmation_pending"
    | "published"
    | "simulated"
    | "configuration_required"
    | "retry_wait"
    | "failed"
    | "cancelled";
  attempts: number;
  maxAttempts: number;
  lastOutcome?: string;
}

interface ServerCronLog {
  id: string;
  timestamp: string;
  level: "info" | "success" | "warn" | "error";
  message: string;
}

interface InboundWebhookEvent {
  id: string;
  receivedAt: string;
  source: string;
  customerName: string;
  phone: string;
  city: string;
  shippingAddress: string;
  sku: string;
  qty: number;
  grindType: string;
  notes: string;
  refCode?: string;
  ingested: boolean;
}

interface BankPaymentEvent {
  id: string;
  receivedAt: string;
  provider: string;
  amountVnd: number;
  description: string;
  matchedOrderCode: string | null;
  bankRef: string;
  reconciled: boolean;
}

interface ShippingStatusEvent {
  id: string;
  receivedAt: string;
  carrier: "GHTK" | "GHN" | "ViettelPost";
  orderCode: string;
  trackingCode: string;
  carrierStatus: string;
  nextStatus: "packing" | "shipping" | "completed";
  note: string;
  ingested: boolean;
}

interface CronRuntimeStatus {
  cronEnabled: boolean;
  outboundWebhookUrl: string;
  shippingWebhookUrl?: string;
  lastSweepAt: string | null;
  totalDispatched: number;
  totalRetries: number;
  webhookSecretRequired?: boolean;
  jobs: ServerCronJob[];
  logs: ServerCronLog[];
  inboundEvents: InboundWebhookEvent[];
  bankPayments?: BankPaymentEvent[];
  shippingEvents?: ShippingStatusEvent[];
}

interface AutonomousOpsTabProps {
  lang: Language;
  posts: ScheduledPost[];
  fanpages: FanpageAccount[];
  contacts: ContactLead[];
  persona: PersonaProfile;
  ownerId: string;
  onScheduleSinglePost: (post: Omit<ScheduledPost, "id" | "ownerId">) => void;
  onUpdatePostStatus: (id: string, status: ScheduledPost["status"]) => void;
  onImportContacts: (newContacts: ContactLead[]) => void;
}

function normalizeGrindType(raw: string): GrindType {
  const lower = raw.toLowerCase();
  if (lower.includes("phin")) return "Xay Pha Phin";
  if (lower.includes("máy") || lower.includes("espresso")) return "Xay Pha Máy (Espresso)";
  if (lower.includes("pour") || lower.includes("v60")) return "Xay Pour-Over V60";
  return "Nguyên hạt (Whole Bean)";
}

export function AutonomousOpsTab({
  lang,
  posts,
  contacts,
  persona,
  ownerId,
  onScheduleSinglePost,
  onUpdatePostStatus,
  onImportContacts,
}: AutonomousOpsTabProps) {
  const [runtime, setRuntime] = useState<CronRuntimeStatus | null>(null);
  const [webhookUrlInput, setWebhookUrlInput] = useState("");
  const [shippingWebhookInput, setShippingWebhookInput] = useState("");
  const [syncingCron, setSyncingCron] = useState(false);
  const [tickingCron, setTickingCron] = useState(false);
  const [simulatingInbound, setSimulatingInbound] = useState(false);
  const [simulatingBank, setSimulatingBank] = useState(false);
  const [simulatingShipping, setSimulatingShipping] = useState(false);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // Rules Engine & Morning CEO Digest state
  const [rules, setRules] = useState<AutonomousRulesConfig>(() => loadAutonomousRules());
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [copiedBankWebhook, setCopiedBankWebhook] = useState(false);
  const [copiedShipWebhook, setCopiedShipWebhook] = useState(false);
  const [copiedDigest, setCopiedDigest] = useState(false);
  const [sendingDigest, setSendingDigest] = useState(false);
  const [digestStatus, setDigestStatus] = useState<string | null>(null);
  const [rulesVersion, setRulesVersion] = useState(0);

  const inboundEndpoint =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhooks/inbound-lead`
      : "/api/webhooks/inbound-lead";
  const bankWebhookEndpoint =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhooks/bank-payment`
      : "/api/webhooks/bank-payment";
  const shipWebhookEndpoint =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhooks/shipping-status`
      : "/api/webhooks/shipping-status";

  const evalSnapshot = useMemo(
    () => evaluateAutonomousRules(rules, posts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rules, posts, rulesVersion],
  );

  const digestText = useMemo(
    () =>
      buildMorningCeoDigest({
        lang,
        brandName: persona.name || "ROAR COFFEE®",
        posts,
        contacts,
        rules,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang, persona.name, posts, contacts, rules, rulesVersion],
  );

  const ingestPendingInboundEvents = useCallback(
    async (events: InboundWebhookEvent[]) => {
      const pending = events.filter((ev) => !ev.ingested);
      if (pending.length === 0) return 0;

      const catalog = loadProductCatalog();
      const currentOrders = loadOrders();
      const newContacts: ContactLead[] = [];
      const newOrders: RoarOrderRecord[] = [];
      const ackIds: string[] = [];

      const todayIso = new Date().toISOString().slice(0, 10);
      const mmdd = `${todayIso.slice(5, 7)}${todayIso.slice(8, 10)}`;

      for (const ev of pending) {
        ackIds.push(ev.id);

        // 1. Match SKU & deduct stock automatically
        const matchedIdx = catalog.findIndex((p) => p.sku.toUpperCase() === ev.sku.toUpperCase());
        const matchedSku = matchedIdx >= 0 ? catalog[matchedIdx] : catalog[0];
        if (matchedIdx >= 0) {
          const nextStock = Math.max(0, catalog[matchedIdx].stockQty - ev.qty);
          catalog[matchedIdx] = {
            ...catalog[matchedIdx],
            stockQty: nextStock,
            inStock: nextStock > 0,
          };
        }

        const unitPrice = matchedSku
          ? ev.qty >= 10
            ? matchedSku.wholesalePriceVnd
            : matchedSku.retailPriceVnd
          : 175000;
        const discount = ev.qty >= 50 ? 0.1 : ev.qty >= 20 ? 0.05 : 0;
        const totalVnd = Math.round(unitPrice * ev.qty * (1 - discount));
        const orderCode = `DH-WEB-${mmdd}-${String(Math.floor(100 + Math.random() * 900))}`;
        const shortSku = (matchedSku?.sku || ev.sku).replace(/^ROAR-/, "").split("-")[0] || "ROAR";

        newOrders.push({
          id: `ord-web-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          orderCode,
          customerName: ev.customerName,
          customerPhone: ev.phone,
          shippingAddress: `${ev.shippingAddress} (${ev.city})`,
          sku: matchedSku?.sku || ev.sku,
          productName: matchedSku?.name || ev.sku,
          unit: matchedSku?.unit || "Gói 500g",
          qty: ev.qty,
          unitPriceVnd: unitPrice,
          unitCostVnd: matchedSku ? estimateUnitCostVnd(matchedSku) : 105000,
          shippingFeeVnd: ev.qty >= 10 ? 0 : 35000,
          totalVnd,
          paymentStatus: "unpaid",
          refCode: ev.refCode || undefined,
          grindType: normalizeGrindType(ev.grindType),
          roastDate: todayIso,
          batchCode: `LOT-${shortSku}-${todayIso.replace(/-/g, "").slice(2)}W`,
          status: "pending_roast",
          createdAtLabel: `Webhook (${ev.source}) · ${new Date().toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
          })}`,
        });

        newContacts.push({
          id: `lead-web-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          ownerId,
          fullName: ev.customerName,
          phone: ev.phone,
          city: ev.city,
          interest: `${matchedSku?.sku || ev.sku} (${ev.qty} ${matchedSku?.unit || "gói"})`,
          sourceGroup: `Auto Webhook (${ev.source})`,
          friendStatus: "nurturing",
          lastInteractionSummary: `Tự động chốt từ Webhook ${ev.source}: Đơn ${orderCode} (${formatVnd(totalVnd)}) · Cài mốc nhắc tái đặt sau ${rules.b2bReorderDays} ngày.`,
        });

        // Fire Telegram/Zalo Hot-Lead alert in background (no-op if unconfigured)
        void sendHotLeadAlert({
          authorName: ev.customerName,
          phone: ev.phone,
          intentSummary: `[ĐƠN TỰ ĐỘNG ${orderCode}] ${ev.qty}× ${matchedSku?.sku || ev.sku} (${formatVnd(totalVnd)}) từ ${ev.source}`,
          postTitle: `Inbound Webhook · ${ev.source}`,
        });
      }

      saveProductCatalog(catalog);
      saveOrders([...newOrders, ...currentOrders]);
      onImportContacts(newContacts);
      setRulesVersion((v) => v + 1);

      try {
        const res = await apiFetch("/api/automation/cron/ack-inbound", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-workspace-id": ownerId },
          body: JSON.stringify({ workspaceId: ownerId, ids: ackIds }),
        });
        const data = await res.json();
        if (res.ok && data.runtime) {
          setRuntime(data.runtime as CronRuntimeStatus);
        }
      } catch {
        // ignore ack network glitch
      }

      return pending.length;
    },
    [onImportContacts, ownerId, rules.b2bReorderDays],
  );

  const reconcilePendingBankPayments = useCallback(async (events: BankPaymentEvent[]) => {
    const pending = events.filter((ev) => !ev.reconciled && ev.matchedOrderCode);
    if (pending.length === 0) return 0;

    const currentOrders = loadOrders();
    const ackIds: string[] = [];
    let matchedCount = 0;

    const updatedOrders = currentOrders.map((ord) => {
      const hit = pending.find(
        (ev) => ev.matchedOrderCode?.toUpperCase() === ord.orderCode.toUpperCase(),
      );
      if (!hit) return ord;
      ackIds.push(hit.id);
      matchedCount += 1;
      return {
        ...ord,
        paymentStatus: "paid" as const,
        bankTxRef: hit.bankRef,
        paidAtLabel: `${hit.provider} Auto · ${new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
        })}`,
      };
    });

    if (matchedCount > 0) {
      saveOrders(updatedOrders);
      setRulesVersion((v) => v + 1);
    }

    if (ackIds.length > 0) {
      try {
        const res = await apiFetch("/api/automation/cron/ack-bank", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-workspace-id": ownerId },
          body: JSON.stringify({ workspaceId: ownerId, ids: ackIds }),
        });
        const data = await res.json();
        if (res.ok && data.runtime) setRuntime(data.runtime as CronRuntimeStatus);
      } catch {
        // ignore transient error
      }
    }
    return matchedCount;
  }, [ownerId]);

  const ingestPendingShippingEvents = useCallback(async (events: ShippingStatusEvent[]) => {
    const pending = events.filter((ev) => !ev.ingested);
    if (pending.length === 0) return 0;

    const currentOrders = loadOrders();
    const ackIds: string[] = [];
    let matchedCount = 0;

    const updatedOrders = currentOrders.map((ord) => {
      const hit = pending.find(
        (ev) =>
          (ev.orderCode && ev.orderCode.toUpperCase() === ord.orderCode.toUpperCase()) ||
          (ev.trackingCode &&
            ord.trackingCode &&
            ev.trackingCode.toUpperCase() === ord.trackingCode.toUpperCase()),
      );
      if (!hit) return ord;
      ackIds.push(hit.id);
      matchedCount += 1;
      return {
        ...ord,
        status: hit.nextStatus,
        carrier: hit.carrier,
        trackingCode: hit.trackingCode || ord.trackingCode,
      };
    });

    if (matchedCount > 0) {
      saveOrders(updatedOrders);
      setRulesVersion((v) => v + 1);
    }

    if (ackIds.length > 0) {
      try {
        const res = await apiFetch("/api/automation/cron/ack-shipping", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-workspace-id": ownerId },
          body: JSON.stringify({ workspaceId: ownerId, ids: ackIds }),
        });
        const data = await res.json();
        if (res.ok && data.runtime) setRuntime(data.runtime as CronRuntimeStatus);
      } catch {
        // ignore transient error
      }
    }
    return matchedCount;
  }, [ownerId]);

  const fetchRuntimeStatus = useCallback(async () => {
    try {
      const res = await apiFetch("/api/automation/cron/status", {
        headers: { "x-workspace-id": ownerId },
      });
      if (!res.ok) return;
      const data = (await res.json()) as CronRuntimeStatus;
      setRuntime(data);
      setWebhookUrlInput((prev) => (prev ? prev : data.outboundWebhookUrl || ""));
      setShippingWebhookInput((prev) => (prev ? prev : data.shippingWebhookUrl || ""));

      // Only mark posts as published when the backend has explicit platform confirmation.
      data.jobs
        .filter((j) => j.status === "published")
        .forEach((j) => {
          const match = posts.find((p) => p.id === j.id && p.status !== "published");
          if (match) onUpdatePostStatus(match.id, "published");
        });

      // Auto-ingest inbound webhook orders if rule enabled
      if (rules.inboundAutoFulfillEnabled) {
        const count = await ingestPendingInboundEvents(data.inboundEvents || []);
        if (count > 0) {
          setBanner({
            ok: true,
            text:
              lang === "vi"
                ? `Tự động nạp ${count} đơn từ Webhook Website → Đã thêm CRM + Trừ tồn kho + Lên Sổ Đơn chờ rang!`
                : `Auto-ingested ${count} inbound webhook order(s) → Added to CRM, deducted stock, and queued for roasting!`,
          });
        }
      }

      // Auto-reconcile bank transfer payments (VietQR / SePay / Casso)
      const bankCount = await reconcilePendingBankPayments(data.bankPayments || []);
      if (bankCount > 0) {
        setBanner({
          ok: true,
          text:
            lang === "vi"
              ? `Auto-Bank vừa đối soát tự động ${bankCount} giao dịch chuyển khoản → Chuyển trạng thái "Đã thu đủ tiền"!`
              : `Auto-Bank reconciled ${bankCount} transfer(s) → Marked Paid in Full!`,
        });
      }

      // Auto-sync shipping carrier delivery statuses (GHTK / GHN / ViettelPost)
      const shipCount = await ingestPendingShippingEvents(data.shippingEvents || []);
      if (shipCount > 0) {
        setBanner({
          ok: true,
          text:
            lang === "vi"
              ? `Vận chuyển vừa đồng bộ tự động ${shipCount} trạng thái đơn hàng từ hãng giao vận!`
              : `Shipping sync updated ${shipCount} order status(es) from carrier webhook!`,
        });
      }
    } catch {
      // ignore transient network errors
    }
  }, [
    ingestPendingInboundEvents,
    ingestPendingShippingEvents,
    lang,
    onUpdatePostStatus,
    ownerId,
    posts,
    reconcilePendingBankPayments,
    rules.inboundAutoFulfillEnabled,
  ]);

  useEffect(() => {
    void fetchRuntimeStatus();
    const timer = window.setInterval(() => {
      void fetchRuntimeStatus();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [fetchRuntimeStatus]);

  const handleSyncQueueToServer = async (overrideCronEnabled?: boolean) => {
    setSyncingCron(true);
    setBanner(null);
    try {
      const res = await apiFetch("/api/automation/cron/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": ownerId },
        body: JSON.stringify({
          workspaceId: ownerId,
          cronEnabled:
            typeof overrideCronEnabled === "boolean"
              ? overrideCronEnabled
              : (runtime?.cronEnabled ?? true),
          outboundWebhookUrl: webhookUrlInput.trim(),
          shippingWebhookUrl: shippingWebhookInput.trim(),
          posts: posts.map((p) => ({
            id: p.id,
            title: p.title,
            content: p.content,
            targetPage: p.targetPage,
            platform: p.platform,
            scheduledAt: p.scheduledAt,
            status: p.status,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ ok: false, text: data.error || "Không thể đồng bộ Cron Server." });
        return;
      }
      setRuntime(data as CronRuntimeStatus);
      setBanner({
        ok: true,
        text:
          lang === "vi"
            ? `Đã đồng bộ ${(data as CronRuntimeStatus).jobs.length} bài lên Backend Cron 24/7 thành công!`
            : `Synced ${(data as CronRuntimeStatus).jobs.length} scheduled posts to the 24/7 Backend Cron Worker!`,
      });
    } catch {
      setBanner({ ok: false, text: "Lỗi kết nối máy chủ Cron." });
    } finally {
      setSyncingCron(false);
    }
  };

  const handleRunCronSweepNow = async () => {
    setTickingCron(true);
    setBanner(null);
    try {
      // Sync latest queue first so server always has current scheduled posts
      await apiFetch("/api/automation/cron/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": ownerId },
        body: JSON.stringify({
          workspaceId: ownerId,
          cronEnabled: runtime?.cronEnabled ?? true,
          outboundWebhookUrl: webhookUrlInput.trim(),
          posts: posts.map((p) => ({
            id: p.id,
            title: p.title,
            content: p.content,
            targetPage: p.targetPage,
            platform: p.platform,
            scheduledAt: p.scheduledAt,
            status: p.status,
          })),
        }),
      });

      const res = await apiFetch("/api/automation/cron/tick", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": ownerId },
        body: JSON.stringify({ workspaceId: ownerId, forceNextOne: true }),
      });
      const data = await res.json();
      if (res.ok && data.runtime) {
        const nextRuntime = data.runtime as CronRuntimeStatus;
        setRuntime(nextRuntime);
        const confirmedPublishedIds = nextRuntime.jobs
          .filter((j) => j.status === "published")
          .map((j) => j.id);
        confirmedPublishedIds.forEach((id) => {
          const match = posts.find((p) => p.id === id && p.status !== "published");
          if (match) onUpdatePostStatus(id, "published");
        });
        const simulatedIds = (data.simulatedIds || []) as string[];
        const configIds = (data.configRequiredIds || []) as string[];
        const dispatchedIds = (data.dispatchedIds || []) as string[];
        setBanner({
          ok: configIds.length === 0,
          text:
            confirmedPublishedIds.length > 0 && dispatchedIds.length > 0
              ? lang === "vi"
                ? `Cron 24/7 vừa xác nhận xuất bản thật ${confirmedPublishedIds.length} bài!`
                : `Cron worker confirmed ${confirmedPublishedIds.length} published post(s)!`
              : dispatchedIds.length > 0
                ? lang === "vi"
                  ? `Đã gửi ${dispatchedIds.length} yêu cầu tới Webhook — đang chờ nền tảng xác nhận published.`
                  : `Dispatched ${dispatchedIds.length} request(s) to webhook — awaiting platform confirmation.`
                : simulatedIds.length > 0
                  ? lang === "vi"
                    ? `[DEMO MODE] Đã chạy mô phỏng ${simulatedIds.length} tác vụ (không đánh dấu xuất bản thật).`
                    : `[DEMO MODE] Simulated ${simulatedIds.length} job(s) safely (not marked published).`
                  : configIds.length > 0
                    ? lang === "vi"
                      ? `Có ${configIds.length} tác vụ dừng ở configuration_required (chưa cấu hình Webhook/API thật).`
                      : `${configIds.length} job(s) stopped at configuration_required (missing live webhook/API).`
                    : lang === "vi"
                      ? "Cron 24/7 đã quét xong — hiện không còn bài nào ở trạng thái chờ đăng."
                      : "Cron sweep completed — no pending queued posts left.",
        });
      }
    } finally {
      setTickingCron(false);
    }
  };

  const handleSimulateInboundOrder = async () => {
    setSimulatingInbound(true);
    setBanner(null);
    try {
      const sampleBuyers = [
        {
          customerName: "Quán Cà Phê Mây Sài Gòn",
          phone: "0909334812",
          city: "TP. Hồ Chí Minh",
          shippingAddress: "128 Nguyễn Gia Trí, Bình Thạnh",
          sku: "ROAR-ESP-G500",
          qty: 12,
          grindType: "Nguyên hạt (Whole Bean)",
          source: "roarcoffee.vn/checkout",
        },
        {
          customerName: "Công ty Phần Mềm Horizon",
          phone: "0917228540",
          city: "Hà Nội",
          shippingAddress: "Tầng 9, Tòa nhà Keangnam, Nam Từ Liêm",
          sku: "ROAR-GIFT-RES",
          qty: 20,
          grindType: "Xay Pha Phin",
          source: "Facebook Lead Ads",
        },
        {
          customerName: "Chị Thảo Nguyên",
          phone: "0938661209",
          city: "Đà Nẵng",
          shippingAddress: "24 Bạch Đằng, Hải Châu",
          sku: "ROAR-ARABICA-CD",
          qty: 4,
          grindType: "Xay Pour-Over V60",
          source: "roarcoffee.vn/landing-arabica",
        },
      ];
      const pick = sampleBuyers[Math.floor(Math.random() * sampleBuyers.length)];

      const res = await apiFetch("/api/webhooks/inbound-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pick),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ ok: false, text: data.error || "Webhook bị từ chối." });
        return;
      }
      const ev = data.event as InboundWebhookEvent;
      if (ev) {
        await ingestPendingInboundEvents([ev]);
        setBanner({
          ok: true,
          text:
            lang === "vi"
              ? `Khép kín thành công! Đơn "${pick.customerName}" (${pick.qty}× ${pick.sku}) đã tự vào CRM → Trừ tồn kho → Tạo Đơn Chờ Rang (mở tab CRM → Đơn & Tem Rang để in Lệnh Rang & Tem QR).`
              : `Closed-loop success! "${pick.customerName}" (${pick.qty}× ${pick.sku}) added to CRM, stock deducted, and queued for roasting.`,
        });
      }
    } catch {
      setBanner({ ok: false, text: "Không thể gọi Webhook giả lập." });
    } finally {
      setSimulatingInbound(false);
    }
  };

  const handleUpdateRule = <K extends keyof AutonomousRulesConfig>(
    key: K,
    value: AutonomousRulesConfig[K],
  ) => {
    const next = { ...rules, [key]: value };
    setRules(next);
    saveAutonomousRules(next);
  };

  const handleRunAllRulesNow = () => {
    const actions: string[] = [];

    if (rules.evergreenAutoRefillEnabled && evalSnapshot.needsEvergreenRefill) {
      const winners = findEvergreenWinners(posts).slice(0, 2);
      winners.forEach((cand, idx) => {
        const recycled = buildRecycledPost({
          source: cand.post,
          angle: cand.recommendedAngle,
          offsetDays: idx + 1,
          lang,
        });
        onScheduleSinglePost(recycled);
      });
      if (winners.length > 0) {
        actions.push(
          lang === "vi"
            ? `Tự nạp ${winners.length} bài Evergreen thắng cuộc vào Lịch đăng`
            : `Auto-refilled ${winners.length} winning Evergreen posts`,
        );
      }
    }

    if (rules.viralAutoRecycleEnabled && evalSnapshot.viralWinners.length > 0) {
      const topPost = evalSnapshot.viralWinners[0];
      const recycled = buildRecycledPost({
        source: topPost,
        angle: "behind_scenes",
        offsetDays: 21,
        lang,
      });
      onScheduleSinglePost(recycled);
      actions.push(
        lang === "vi"
          ? `Tự tái chế bài Viral "${topPost.title.slice(0, 36)}..." (+21 ngày)`
          : `Recycled top viral post (+21 days)`,
      );
    }

    if (rules.lowStockEnabled && evalSnapshot.lowStockSkus.length > 0) {
      actions.push(
        lang === "vi"
          ? `Cảnh báo ${evalSnapshot.lowStockSkus.length} mã SKU sắp hết hàng`
          : `Flagged ${evalSnapshot.lowStockSkus.length} low-stock SKU(s)`,
      );
    }

    if (rules.b2bReorderEnabled && evalSnapshot.overdueB2BDeals.length > 0) {
      actions.push(
        lang === "vi"
          ? `Đánh dấu ${evalSnapshot.overdueB2BDeals.length} khách sỉ đến hạn tái đặt`
          : `Flagged ${evalSnapshot.overdueB2BDeals.length} overdue B2B reorder(s)`,
      );
    }

    setRulesVersion((v) => v + 1);
    setBanner({
      ok: true,
      text:
        actions.length > 0
          ? `${lang === "vi" ? "Đã thực thi tự động:" : "Rules executed:"} ${actions.join(" · ")}.`
          : lang === "vi"
            ? "Toàn bộ hệ thống đang ở ngưỡng khỏe mạnh — không có cảnh báo tồn kho hay cạn lịch!"
            : "All automation checks healthy — no low-stock or empty-queue triggers.",
    });
  };

  const handleCopyWebhook = async () => {
    try {
      await navigator.clipboard.writeText(inboundEndpoint);
      setCopiedWebhook(true);
      window.setTimeout(() => setCopiedWebhook(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyDigest = async () => {
    try {
      await navigator.clipboard.writeText(digestText);
      setCopiedDigest(true);
      window.setTimeout(() => setCopiedDigest(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSimulateBankTransfer = async () => {
    setSimulatingBank(true);
    setBanner(null);
    try {
      const currentOrders = loadOrders();
      const targetOrder =
        currentOrders.find((o) => (o.paymentStatus ?? "unpaid") !== "paid") ?? currentOrders[0];
      if (!targetOrder) {
        setBanner({ ok: false, text: "Chưa có đơn hàng nào trong Sổ Đơn để đối soát." });
        return;
      }

      const res = await apiFetch("/api/webhooks/bank-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "SePay · VietQR",
          amountVnd: targetOrder.totalVnd,
          description: `CHUYEN KHOAN ROAR ${targetOrder.orderCode} ${targetOrder.customerPhone}`,
          bankRef: `FT${Date.now().toString().slice(-8)}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ ok: false, text: data.error || "Webhook ngân hàng bị từ chối." });
        return;
      }
      if (data.event) {
        await reconcilePendingBankPayments([data.event as BankPaymentEvent]);
        setBanner({
          ok: true,
          text:
            lang === "vi"
              ? `Auto-Bank khớp thành công đơn ${targetOrder.orderCode} (${formatVnd(targetOrder.totalVnd)}) → Đã tự chuyển sang "Đã thu đủ tiền" + ghi mã giao dịch ${data.event.bankRef}!`
              : `Auto-Bank matched ${targetOrder.orderCode} (${formatVnd(targetOrder.totalVnd)}) → Marked Paid in Full!`,
        });
      }
    } catch {
      setBanner({ ok: false, text: "Không thể gọi Webhook ngân hàng giả lập." });
    } finally {
      setSimulatingBank(false);
    }
  };

  const handleSimulateShippingDelivered = async () => {
    setSimulatingShipping(true);
    setBanner(null);
    try {
      const currentOrders = loadOrders();
      const targetOrder =
        currentOrders.find((o) => o.status !== "completed") ?? currentOrders[0];
      if (!targetOrder) {
        setBanner({ ok: false, text: "Chưa có đơn hàng nào để cập nhật giao vận." });
        return;
      }

      const res = await apiFetch("/api/webhooks/shipping-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          carrier: targetOrder.carrier || "GHTK",
          orderCode: targetOrder.orderCode,
          trackingCode: targetOrder.trackingCode || `GHTK-${targetOrder.orderCode.slice(-6)}`,
          carrierStatus: "Giao hàng thành công (POD)",
          nextStatus: "completed",
          note: "Khách đã nhận hàng & ký xác nhận. Kích hoạt vòng chăm sóc +3 ngày.",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ ok: false, text: data.error || "Webhook giao vận bị từ chối." });
        return;
      }
      if (data.event) {
        await ingestPendingShippingEvents([data.event as ShippingStatusEvent]);
        setBanner({
          ok: true,
          text:
            lang === "vi"
              ? `GHTK vừa báo giao thành công đơn ${targetOrder.orderCode} → Đã tự chuyển "Hoàn tất" & đưa vào hàng đợi chăm sóc +3 ngày xin đánh giá 5 sao!`
              : `Carrier delivered ${targetOrder.orderCode} → Marked Completed & queued for +3d review care!`,
        });
      }
    } catch {
      setBanner({ ok: false, text: "Không thể gọi Webhook giao vận giả lập." });
    } finally {
      setSimulatingShipping(false);
    }
  };

  const handleSendDigest = async () => {
    setSendingDigest(true);
    setDigestStatus(null);
    try {
      const res = await sendCeoDigestNotification(digestText);
      setDigestStatus(res.detail);
    } finally {
      setSendingDigest(false);
    }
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

      {/* PILLAR 1: Backend 24/7 Cron Worker & Retry Queue */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Server className="w-5 h-5 text-blue-600" />
              <span>
                {lang === "vi"
                  ? "01. Bộ Máy Tự Đăng 24/7 Trên Server & Hàng Đợi Thử Lại (Cron Worker)"
                  : "01. 24/7 Server Cron Publisher & Automatic Retry Queue"}
              </span>
            </h2>
            <p className="text-xs text-slate-600">
              {lang === "vi"
                ? "Quét hàng đợi bài đến giờ mỗi 30 giây ngay trên server, tự đẩy sang Webhook (Make / n8n / Zalo) và tự thử lại tối đa 3 lần nếu lỗi mạng."
                : "Sweeps due posts every 30 seconds on the backend server, dispatches to HTTPS webhooks with 3x exponential retry."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSyncQueueToServer(!(runtime?.cronEnabled ?? true))}
              className={`min-h-[40px] px-3.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                runtime?.cronEnabled
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-slate-100 border-slate-200 text-slate-600"
              }`}
            >
              {runtime?.cronEnabled
                ? lang === "vi"
                  ? "Cron 24/7: ĐANG CHẠY"
                  : "24/7 Cron: RUNNING"
                : lang === "vi"
                  ? "Cron 24/7: TẠM DỪNG"
                  : "24/7 Cron: PAUSED"}
            </button>
            <button
              type="button"
              disabled={tickingCron}
              onClick={() => void handleRunCronSweepNow()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl whitespace-nowrap"
            >
              {tickingCron ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{lang === "vi" ? "Chạy 1 nhịp Cron ngay" : "Dispatch Next Now"}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <input
            type="url"
            value={webhookUrlInput}
            onChange={(e) => setWebhookUrlInput(e.target.value)}
            placeholder={
              lang === "vi"
                ? "Tùy chọn: HTTPS Webhook đích (Make.com / n8n / Zapier) để tự đăng bài thật..."
                : "Optional: HTTPS Webhook (Make / n8n / Zapier) for live auto-dispatch..."
            }
            className="md:col-span-9 min-h-[42px] px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="button"
            disabled={syncingCron}
            onClick={() => void handleSyncQueueToServer()}
            className="md:col-span-3 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-xl whitespace-nowrap"
          >
            {syncingCron ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>
              {lang === "vi"
                ? `Đồng bộ ${posts.filter((p) => p.status !== "published").length} bài lên Server`
                : `Sync ${posts.filter((p) => p.status !== "published").length} Queued Posts`}
            </span>
          </button>
        </div>

        {/* Live KPIs + Server Logs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-500">
              {lang === "vi" ? "Đang chờ trên Server" : "Queued on Server"}
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {runtime?.jobs.filter((j) => j.status === "queued" || j.status === "retry_wait")
                .length ?? 0}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-500">
              {lang === "vi" ? "Đã tự xuất bản" : "Auto-Dispatched"}
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
              {runtime?.totalDispatched ?? 0}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-500">
              {lang === "vi" ? "Lượt tự thử lại (Retry)" : "Auto-Retries"}
            </div>
            <div className="text-base font-bold font-mono tabular-nums text-amber-700 mt-0.5">
              {runtime?.totalRetries ?? 0}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-500">
              {lang === "vi" ? "Quét gần nhất" : "Last Sweep"}
            </div>
            <div className="text-xs font-mono font-semibold text-slate-800 mt-1">
              {runtime?.lastSweepAt
                ? new Date(runtime.lastSweepAt).toLocaleTimeString("vi-VN")
                : lang === "vi"
                  ? "Đang chờ..."
                  : "Waiting..."}
            </div>
          </div>
        </div>

        {runtime && runtime.logs.length > 0 && (
          <div className="p-3.5 rounded-xl bg-slate-950 text-slate-200 font-mono text-[11px] space-y-1 max-h-36 overflow-y-auto">
            {runtime.logs.slice(0, 6).map((l) => (
              <div key={l.id} className="flex items-start gap-2">
                <span className="text-slate-500 shrink-0">[{l.timestamp}]</span>
                <span
                  className={
                    l.level === "success"
                      ? "text-emerald-400"
                      : l.level === "warn"
                        ? "text-amber-400"
                        : l.level === "error"
                          ? "text-red-400"
                          : "text-slate-300"
                  }
                >
                  {l.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* PILLAR 2: Inbound Closed-Loop Webhook (roarcoffee.vn -> CRM -> Stock -> Order) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
              <Webhook className="w-5 h-5 text-emerald-600" />
              <span>
                {lang === "vi"
                  ? "02. Cổng Webhook Thu Đơn Khép Kín (roarcoffee.vn → CRM → Trừ Kho → Lên Đơn)"
                  : "02. Closed-Loop Inbound Webhook (Website / Forms → CRM → Stock → Order)"}
              </span>
            </h2>
            <p className="text-xs text-slate-600">
              {lang === "vi"
                ? "Gắn URL này vào form đặt hàng roarcoffee.vn, Facebook Lead Ads hoặc Zalo OA: đơn vừa về là hệ thống tự lưu CRM, trừ tồn kho SKU và tạo đơn chờ rang."
                : "Connect roarcoffee.vn checkout, Facebook Lead Ads, or Make/n8n to auto-create CRM leads, deduct SKU inventory, and queue roast orders."}
            </p>
          </div>

          <button
            type="button"
            disabled={simulatingInbound}
            onClick={() => void handleSimulateInboundOrder()}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-xl whitespace-nowrap shrink-0"
          >
            {simulatingInbound ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Zap className="w-3.5 h-3.5" />
            )}
            <span>
              {lang === "vi"
                ? "Giả lập 1 đơn từ roarcoffee.vn"
                : "Simulate Website Order"}
            </span>
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-800 bg-emerald-100 rounded">
                POST
              </span>
              <code className="text-xs font-mono text-slate-800 truncate">{inboundEndpoint}</code>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyWebhook()}
              className="min-h-[34px] inline-flex items-center gap-1 px-2.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg shrink-0"
            >
              {copiedWebhook ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedWebhook ? (lang === "vi" ? "Đã chép URL" : "Copied") : "Copy URL"}</span>
            </button>
          </div>
          <div className="text-[11px] font-mono text-slate-500 overflow-x-auto">
            {`JSON Body: { "customerName": "Quán Mây", "phone": "0909334812", "city": "TP.HCM", "sku": "ROAR-ESP-G500", "qty": 12, "grindType": "Nguyên hạt" }`}
          </div>
          <div className="text-[11px] text-slate-500 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              {runtime?.webhookSecretRequired
                ? lang === "vi"
                  ? "Đang bật xác thực header x-webhook-secret bằng biến môi trường INBOUND_WEBHOOK_SECRET."
                  : "Protected by INBOUND_WEBHOOK_SECRET via x-webhook-secret header."
                : lang === "vi"
                  ? "Mẹo bảo mật khi chạy thật: Thêm biến INBOUND_WEBHOOK_SECRET trong Settings → Secrets để khóa xác thực header x-webhook-secret."
                  : "Production tip: Set INBOUND_WEBHOOK_SECRET in Settings → Secrets to require x-webhook-secret header authentication."}
            </span>
          </div>
        </div>

        {runtime && runtime.inboundEvents.length > 0 && (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {runtime.inboundEvents.slice(0, 4).map((ev) => (
              <div
                key={ev.id}
                className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-slate-900">{ev.customerName}</span>{" "}
                  <span className="font-mono text-slate-500">({ev.phone})</span> ·{" "}
                  <span className="font-mono font-semibold text-blue-700">
                    {ev.qty}× {ev.sku}
                  </span>{" "}
                  {ev.refCode && (
                    <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded mr-1">
                      CTV: {ev.refCode}
                    </span>
                  )}
                  <span className="text-slate-400">· {ev.source}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {ev.ingested
                      ? lang === "vi"
                        ? "Đã vào CRM + Trừ kho + Lên đơn"
                        : "Ingested to CRM & Orders"
                      : lang === "vi"
                        ? "Đang đồng bộ..."
                        : "Pending..."}
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* PILLAR 3: IF -> THEN Autonomous Rules + Morning CEO Digest (2-Column Grid) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: IF -> THEN Rules Engine */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
                <Sliders className="w-4 h-4 text-blue-600" />
                <span>
                  {lang === "vi"
                    ? "03. Bảng Luật Tự Vận Hành (NẾU → THÌ)"
                    : "03. Autonomous IF → THEN Rules Engine"}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === "vi"
                  ? "Bật/tắt các kịch bản phản xạ tự động cho kho hàng, khách sỉ và lịch đăng."
                  : "Toggle automated operational triggers across stock, B2B reorders, and content queue."}
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunAllRulesNow}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl whitespace-nowrap"
            >
              <Cpu className="w-3.5 h-3.5 text-amber-400" />
              <span>{lang === "vi" ? "Chạy quét luật ngay" : "Run All Rules Now"}</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {[
              {
                key: "lowStockEnabled" as const,
                titleVi: `NẾU tồn kho SKU < ${rules.lowStockThreshold} gói → Cảnh báo rang bù`,
                titleEn: `IF SKU stock < ${rules.lowStockThreshold} units → Flag restock`,
                statusText:
                  evalSnapshot.lowStockSkus.length > 0
                    ? lang === "vi"
                      ? `Đang chạm ngưỡng: ${evalSnapshot.lowStockSkus.map((s) => `${s.sku} (${s.stockQty})`).join(", ")}`
                      : `Triggered: ${evalSnapshot.lowStockSkus.map((s) => `${s.sku} (${s.stockQty})`).join(", ")}`
                    : lang === "vi"
                      ? "Tất cả mã SKU đang đủ hàng an toàn"
                      : "All SKUs safely stocked",
                alert: evalSnapshot.lowStockSkus.length > 0,
              },
              {
                key: "b2bReorderEnabled" as const,
                titleVi: `NẾU khách sỉ quá ${rules.b2bReorderDays} ngày chưa tái đặt → Đưa lên ưu tiên`,
                titleEn: `IF recurring cafe overdue > ${rules.b2bReorderDays}d → Prioritize outreach`,
                statusText:
                  evalSnapshot.overdueB2BDeals.length > 0
                    ? lang === "vi"
                      ? `${evalSnapshot.overdueB2BDeals.length} quán cần nhắn tái đơn: ${evalSnapshot.overdueB2BDeals.map((d) => d.shopName).join(", ")}`
                      : `${evalSnapshot.overdueB2BDeals.length} cafe(s) due for reorder`
                    : lang === "vi"
                      ? "Chưa có khách sỉ quá hạn chu kỳ"
                      : "No overdue B2B accounts",
                alert: evalSnapshot.overdueB2BDeals.length > 0,
              },
              {
                key: "evergreenAutoRefillEnabled" as const,
                titleVi: `NẾU hàng đợi còn dưới ${rules.minScheduledQueue} bài → Tự nạp bài Evergreen`,
                titleEn: `IF scheduled queue < ${rules.minScheduledQueue} posts → Auto-Refill Evergreen`,
                statusText: lang === "vi"
                  ? `Hiện có ${evalSnapshot.scheduledQueueCount} bài chờ đăng ${evalSnapshot.needsEvergreenRefill ? "(Sẵn sàng tự nạp)" : "(Đủ lịch)"}`
                  : `${evalSnapshot.scheduledQueueCount} scheduled posts ready`,
                alert: evalSnapshot.needsEvergreenRefill,
              },
              {
                key: "viralAutoRecycleEnabled" as const,
                titleVi: `NẾU bài vượt ${(rules.viralReachThreshold / 1000).toFixed(0)}k reach → Tự xếp tái chế sau 21 ngày`,
                titleEn: `IF post exceeds ${(rules.viralReachThreshold / 1000).toFixed(0)}k reach → Auto-recycle in 21d`,
                statusText: lang === "vi"
                  ? `Phát hiện ${evalSnapshot.viralWinners.length} bài thắng cuộc đủ điều kiện tái chế`
                  : `${evalSnapshot.viralWinners.length} viral post(s) ready for 21-day recycle`,
                alert: false,
              },
              {
                key: "inboundAutoFulfillEnabled" as const,
                titleVi: "NẾU có đơn Webhook từ roarcoffee.vn → Tự lưu CRM + Trừ kho + Tạo đơn",
                titleEn: "IF website webhook arrives → Auto-create CRM + Deduct stock + Create order",
                statusText: lang === "vi"
                  ? "Khép kín 100% không cần nhập tay lại đơn hàng"
                  : "Fully closed-loop order & inventory ingestion",
                alert: false,
              },
            ].map((rule) => {
              const active = Boolean(rules[rule.key]);
              return (
                <div
                  key={rule.key}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 flex items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
                      {rule.alert ? (
                        <Flame className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      ) : (
                        <Repeat className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      )}
                      <span>{lang === "vi" ? rule.titleVi : rule.titleEn}</span>
                    </div>
                    <div
                      className={`text-[11px] ${
                        rule.alert ? "text-amber-800 font-medium" : "text-slate-500"
                      }`}
                    >
                      {rule.statusText}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUpdateRule(rule.key, !active)}
                    className={`min-h-[36px] px-3 text-xs font-semibold rounded-lg border shrink-0 transition-colors ${
                      active
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-white border-slate-300 text-slate-600"
                    }`}
                  >
                    {active ? (lang === "vi" ? "BẬT" : "ON") : lang === "vi" ? "TẮT" : "OFF"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Morning CEO Briefing 08:00 */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
                <Sun className="w-4 h-4 text-amber-500" />
                <span>
                  {lang === "vi"
                    ? "04. Bản Tin Điều Hành CEO 08:00 Sáng"
                    : "04. 08:00 AM Morning CEO Briefing"}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === "vi"
                  ? "Tóm gọn 1 màn hình toàn bộ mẻ rang hôm nay, tồn kho, khách sỉ đến hạn và lịch đăng."
                  : "Single-screen executive snapshot of today's roast kg, low stock, overdue cafes, and posts."}
              </p>
            </div>

            <pre className="p-3.5 rounded-xl bg-slate-900 text-slate-100 text-[11px] leading-relaxed whitespace-pre-wrap font-mono overflow-x-auto">
              {digestText}
            </pre>

            {digestStatus && (
              <div className="p-2.5 text-[11px] rounded-lg bg-blue-50 border border-blue-200 text-blue-900">
                {digestStatus}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyDigest()}
              className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl whitespace-nowrap"
            >
              {copiedDigest ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>
                {copiedDigest
                  ? lang === "vi"
                    ? "Đã sao chép!"
                    : "Copied!"
                  : lang === "vi"
                    ? "Sao chép Bản tin"
                    : "Copy Briefing"}
              </span>
            </button>
            <button
              type="button"
              disabled={sendingDigest}
              onClick={() => void handleSendDigest()}
              className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl whitespace-nowrap"
            >
              {sendingDigest ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <BellRing className="w-3.5 h-3.5" />
              )}
              <Send className="w-3 h-3 hidden sm:inline" />
              <span>
                {lang === "vi" ? "Gửi về Telegram / Zalo" : "Send to Telegram / Zalo"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* PILLAR 5: Auto Bank-Transfer Reconciliation (SePay/Casso) & Shipping Carrier Webhook (GHTK/GHN) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Bank Reconciliation Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
                <Banknote className="w-5 h-5 text-emerald-600" />
                <span>
                  {lang === "vi"
                    ? "05. Đối Soát Tiền Về Tự Động (SePay / Casso / VietQR)"
                    : "05. Auto Bank-Transfer Reconciliation Webhook"}
                </span>
              </h2>
              <p className="text-xs text-slate-600">
                {lang === "vi"
                  ? "Khách quét mã VietQR chuyển khoản đúng mã đơn DH-... → Webhook tự nhận biến động số dư và bật 'Đã thu đủ tiền' + duyệt hoa hồng CTV."
                  : "Matches VietQR bank notification descriptions containing DH-... order codes and auto-marks orders Paid in Full."}
              </p>
            </div>
            <button
              type="button"
              disabled={simulatingBank}
              onClick={() => void handleSimulateBankTransfer()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-xl whitespace-nowrap shrink-0"
            >
              {simulatingBank ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Banknote className="w-3.5 h-3.5" />
              )}
              <span>
                {lang === "vi" ? "Giả lập Tiền Về Ngân Hàng" : "Simulate Bank Transfer"}
              </span>
            </button>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-800 bg-emerald-100 rounded">
                  POST
                </span>
                <code className="text-xs font-mono text-slate-800 truncate">
                  {bankWebhookEndpoint}
                </code>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(bankWebhookEndpoint);
                    setCopiedBankWebhook(true);
                    window.setTimeout(() => setCopiedBankWebhook(false), 1800);
                  } catch {
                    // ignore
                  }
                }}
                className="min-h-[32px] inline-flex items-center gap-1 px-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg shrink-0"
              >
                {copiedBankWebhook ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedBankWebhook ? "Đã chép" : "Copy"}</span>
              </button>
            </div>
            <div className="text-[11px] font-mono text-slate-500 overflow-x-auto">
              {`{ "provider": "SePay", "amountVnd": 1450000, "description": "ROAR DH-ROAR-...", "bankRef": "FT2612..." }`}
            </div>
          </div>

          {runtime?.bankPayments && runtime.bankPayments.length > 0 && (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {runtime.bankPayments.slice(0, 4).map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-emerald-700">
                      +{formatVnd(ev.amountVnd)}
                    </span>{" "}
                    ·{" "}
                    <span className="font-mono font-semibold text-slate-900">
                      {ev.matchedOrderCode || "Chưa khớp mã đơn"}
                    </span>{" "}
                    <span className="text-slate-400">({ev.bankRef})</span>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700">
                    {ev.reconciled
                      ? lang === "vi"
                        ? "Đã tự gạch nợ"
                        : "Reconciled"
                      : lang === "vi"
                        ? "Chờ khớp"
                        : "Pending"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Shipping Carrier Dispatch & Status Sync Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
                <Truck className="w-5 h-5 text-indigo-600" />
                <span>
                  {lang === "vi"
                    ? "06. Cổng Đẩy Vận Đơn & Đồng Bộ GHTK / GHN / ViettelPost"
                    : "06. Carrier Dispatch & Delivery Status Sync"}
                </span>
              </h2>
              <p className="text-xs text-slate-600">
                {lang === "vi"
                  ? "Đẩy đơn 1 chạm từ Sổ Đơn sang hãng ship và nhận callback khi shipper giao xong để tự kích hoạt vòng chăm sóc +3 ngày."
                  : "1-click dispatch to GHTK/GHN/ViettelPost and receive live delivery callbacks to trigger +3d review care."}
              </p>
            </div>
            <button
              type="button"
              disabled={simulatingShipping}
              onClick={() => void handleSimulateShippingDelivered()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-xl whitespace-nowrap shrink-0"
            >
              {simulatingShipping ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Truck className="w-3.5 h-3.5" />
              )}
              <span>
                {lang === "vi" ? "Giả lập Shipper Giao Xong" : "Simulate Carrier Delivered"}
              </span>
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={shippingWebhookInput}
                onChange={(e) => setShippingWebhookInput(e.target.value)}
                placeholder={
                  lang === "vi"
                    ? "Tùy chọn: HTTPS Webhook GHTK / GHN / Make.com để tạo vận đơn thật..."
                    : "Optional: HTTPS carrier relay webhook URL..."
                }
                className="flex-1 min-h-[38px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
              <button
                type="button"
                disabled={syncingCron}
                onClick={() => void handleSyncQueueToServer()}
                className="min-h-[38px] px-3 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl whitespace-nowrap"
              >
                {lang === "vi" ? "Lưu URL" : "Save"}
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 text-[10px] font-mono font-bold text-indigo-800 bg-indigo-100 rounded">
                  POST
                </span>
                <code className="text-xs font-mono text-slate-800 truncate">
                  {shipWebhookEndpoint}
                </code>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shipWebhookEndpoint);
                    setCopiedShipWebhook(true);
                    window.setTimeout(() => setCopiedShipWebhook(false), 1800);
                  } catch {
                    // ignore
                  }
                }}
                className="min-h-[32px] inline-flex items-center gap-1 px-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg shrink-0"
              >
                {copiedShipWebhook ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedShipWebhook ? "Đã chép" : "Copy"}</span>
              </button>
            </div>
          </div>

          {runtime?.shippingEvents && runtime.shippingEvents.length > 0 && (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {runtime.shippingEvents.slice(0, 4).map((ev) => (
                <div
                  key={ev.id}
                  className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs bg-white"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-indigo-700">{ev.carrier}</span> ·{" "}
                    <span className="font-mono font-semibold text-slate-900">{ev.orderCode}</span>{" "}
                    <span className="text-slate-500">({ev.trackingCode})</span>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700">
                    {ev.carrierStatus}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <SystemHealthPanel lang={lang} />
    </div>
  );
}
