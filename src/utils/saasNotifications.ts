// Real-Time Admin & User SaaS Lifecycle Notification Engine
// Delivers live alerts from registration -> 7-day trial request -> approval -> VietQR payment -> package activation/renewal -> expiring/cutoff.
// Strictly conforms to Firestore `/saasNotifications/{notifId}` security rules + zero-loss localStorage fallback.

import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "../firebase";

export type SaaSNotificationEventType =
  | "user_registered"
  | "trial_requested"
  | "trial_approved"
  | "payment_submitted"
  | "package_activated"
  | "package_renewed"
  | "expiring_soon"
  | "access_cutoff";

export type SaaSNotificationSeverity = "info" | "success" | "warning";

export interface SaaSNotificationItem {
  id: string;
  recipientType: "admin" | "user";
  recipientUid: string;
  actorUid: string;
  actorEmail: string;
  eventType: SaaSNotificationEventType;
  title: string;
  message: string;
  severity: SaaSNotificationSeverity;
  read: boolean;
  createdAtMs: number;
}

export const SAAS_NOTIFICATIONS_STORAGE_KEY = "socialflow_saas_notifications_v1";

function sanitizeValidId(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeEmail(raw?: string | null): string {
  const clean = (raw || "system@socialflow.vn").trim().toLowerCase().slice(0, 200);
  return clean.length >= 3 ? clean : "system@socialflow.vn";
}

export function formatRelativeTimeVi(createdAtMs: number, lang: "vi" | "en" = "vi"): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - createdAtMs) / 1000));
  if (diffSec < 45) return lang === "vi" ? "Vừa xong" : "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return lang === "vi" ? `${diffMin} phút trước` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return lang === "vi" ? `${diffHr} giờ trước` : `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return lang === "vi" ? `${diffDay} ngày trước` : `${diffDay}d ago`;
  return new Date(createdAtMs).toLocaleDateString(lang === "vi" ? "vi-VN" : "en-US");
}

export function loadLocalSaaSNotifications(): SaaSNotificationItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAAS_NOTIFICATIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SaaSNotificationItem[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalSaaSNotifications(items: SaaSNotificationItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      SAAS_NOTIFICATIONS_STORAGE_KEY,
      JSON.stringify(items.slice(0, 120)),
    );
  } catch {
    // ignore storage quota errors
  }
}

function upsertLocalNotification(item: SaaSNotificationItem): void {
  const list = loadLocalSaaSNotifications();
  const next = [item, ...list.filter((n) => n.id !== item.id)].sort(
    (a, b) => b.createdAtMs - a.createdAtMs,
  );
  saveLocalSaaSNotifications(next);
}

export interface CreateSaaSNotificationInput {
  recipientType: "admin" | "user";
  recipientUid: string;
  actorUid: string;
  actorEmail: string;
  eventType: SaaSNotificationEventType;
  title: string;
  message: string;
  severity?: SaaSNotificationSeverity;
  offlineMode?: boolean;
}

export async function createSaaSNotification(
  input: CreateSaaSNotificationInput,
): Promise<SaaSNotificationItem> {
  const nowMs = Date.now();
  const rand = Math.random().toString(36).slice(2, 7);
  const id = sanitizeValidId(`ntf_${input.eventType}_${nowMs}_${rand}`, `ntf_${nowMs}`);

  const item: SaaSNotificationItem = {
    id,
    recipientType: input.recipientType,
    recipientUid:
      input.recipientType === "admin"
        ? "admin"
        : sanitizeValidId(input.recipientUid, "user"),
    actorUid: sanitizeValidId(input.actorUid, "system"),
    actorEmail: sanitizeEmail(input.actorEmail),
    eventType: input.eventType,
    title: input.title.trim().slice(0, 160) || "Thông báo SocialFlow",
    message: input.message.trim().slice(0, 500) || "Cập nhật trạng thái tài khoản.",
    severity: input.severity || "info",
    read: false,
    createdAtMs: nowMs,
  };

  upsertLocalNotification(item);

  if (!input.offlineMode) {
    try {
      await setDoc(
        doc(db, "saasNotifications", id),
        {
          recipientType: item.recipientType,
          recipientUid: item.recipientUid,
          actorUid: item.actorUid,
          actorEmail: item.actorEmail,
          eventType: item.eventType,
          title: item.title,
          message: item.message,
          severity: item.severity,
          read: false,
          createdAtMs: item.createdAtMs,
          createdAt: serverTimestamp(),
        },
        { merge: false },
      );
    } catch (err) {
      console.warn("Notification Firestore write note:", err);
    }
  }

  return item;
}

export async function emitDualSaaSNotification(params: {
  userUid: string;
  userEmail: string;
  actorUid: string;
  actorEmail: string;
  eventType: SaaSNotificationEventType;
  adminTitle: string;
  adminMessage: string;
  userTitle: string;
  userMessage: string;
  severity?: SaaSNotificationSeverity;
  offlineMode?: boolean;
}): Promise<void> {
  const tasks: Promise<unknown>[] = [
    createSaaSNotification({
      recipientType: "admin",
      recipientUid: "admin",
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      eventType: params.eventType,
      title: params.adminTitle,
      message: params.adminMessage,
      severity: params.severity || "info",
      offlineMode: params.offlineMode,
    }),
  ];

  if (params.userUid) {
    tasks.push(
      createSaaSNotification({
        recipientType: "user",
        recipientUid: params.userUid,
        actorUid: params.actorUid,
        actorEmail: params.actorEmail,
        eventType: params.eventType,
        title: params.userTitle,
        message: params.userMessage,
        severity: params.severity || "info",
        offlineMode: params.offlineMode,
      }),
    );
  }

  await Promise.allSettled(tasks);
}

export function filterLocalNotificationsForRecipient(
  uid: string,
  isAdmin: boolean,
): SaaSNotificationItem[] {
  const all = loadLocalSaaSNotifications();
  return all
    .filter((n) =>
      isAdmin
        ? n.recipientType === "admin"
        : n.recipientType === "user" && n.recipientUid === uid,
    )
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 40);
}

export function subscribeSaaSNotifications(params: {
  uid: string;
  isAdmin: boolean;
  offlineMode: boolean;
  onUpdate: (items: SaaSNotificationItem[]) => void;
}): Unsubscribe {
  const { uid, isAdmin, offlineMode, onUpdate } = params;

  // Emit immediate local cache for zero-latency UI
  const initialLocal = filterLocalNotificationsForRecipient(uid, isAdmin);
  onUpdate(initialLocal);

  if (offlineMode || !uid) {
    return () => {};
  }

  const colRef = collection(db, "saasNotifications");
  const q = isAdmin
    ? query(colRef, where("recipientType", "==", "admin"), limit(40))
    : query(
        colRef,
        where("recipientType", "==", "user"),
        where("recipientUid", "==", uid),
        limit(40),
      );

  return onSnapshot(
    q,
    (snapshot) => {
      const cloudItems: SaaSNotificationItem[] = snapshot.docs.map((d) => {
        const data = d.data() as Omit<SaaSNotificationItem, "id">;
        return {
          id: d.id,
          recipientType: data.recipientType || (isAdmin ? "admin" : "user"),
          recipientUid: data.recipientUid || (isAdmin ? "admin" : uid),
          actorUid: data.actorUid || "system",
          actorEmail: data.actorEmail || "system@socialflow.vn",
          eventType: data.eventType || "user_registered",
          title: data.title || "Thông báo SocialFlow",
          message: data.message || "",
          severity: data.severity || "info",
          read: Boolean(data.read),
          createdAtMs: Number(data.createdAtMs || Date.now()),
        };
      });

      // Merge cloud authoritative items with any unsynced local items for this recipient
      const byId = new Map<string, SaaSNotificationItem>();
      for (const item of cloudItems) byId.set(item.id, item);
      for (const loc of filterLocalNotificationsForRecipient(uid, isAdmin)) {
        if (!byId.has(loc.id)) {
          byId.set(loc.id, loc);
        }
      }

      const merged = Array.from(byId.values())
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
        .slice(0, 40);

      // Persist merged items back to local storage safely without dropping other recipients
      const existingAll = loadLocalSaaSNotifications();
      const otherRecipients = existingAll.filter((n) =>
        isAdmin
          ? n.recipientType !== "admin"
          : !(n.recipientType === "user" && n.recipientUid === uid),
      );
      saveLocalSaaSNotifications([...merged, ...otherRecipients]);
      onUpdate(merged);
    },
    (err) => {
      console.warn("SaaS notifications onSnapshot note:", err);
    },
  );
}

export async function markSaaSNotificationRead(
  notifId: string,
  offlineMode = false,
): Promise<void> {
  const list = loadLocalSaaSNotifications();
  const next = list.map((n) => (n.id === notifId ? { ...n, read: true } : n));
  saveLocalSaaSNotifications(next);

  if (!offlineMode && notifId) {
    try {
      await updateDoc(doc(db, "saasNotifications", notifId), { read: true });
    } catch {
      // Ignore if local-only or already read
    }
  }
}

export async function markAllSaaSNotificationsRead(
  items: SaaSNotificationItem[],
  offlineMode = false,
): Promise<void> {
  const unreadIds = new Set(items.filter((i) => !i.read).map((i) => i.id));
  if (unreadIds.size === 0) return;

  const list = loadLocalSaaSNotifications();
  const next = list.map((n) => (unreadIds.has(n.id) ? { ...n, read: true } : n));
  saveLocalSaaSNotifications(next);

  if (!offlineMode) {
    await Promise.allSettled(
      Array.from(unreadIds).map((id) =>
        updateDoc(doc(db, "saasNotifications", id), { read: true }),
      ),
    );
  }
}

/**
 * Fires a daily expiring-soon reminder (at most once per calendar day per user) when <= 2 days left.
 */
export async function maybeNotifyExpiringSoon(params: {
  uid: string;
  email: string;
  displayName: string;
  planLabelVi: string;
  daysLeft: number;
  isTrial: boolean;
  offlineMode: boolean;
}): Promise<void> {
  if (typeof window === "undefined" || params.daysLeft > 2 || params.daysLeft <= 0) return;
  const todayKey = new Date().toISOString().slice(0, 10);
  const sentinelKey = `socialflow_exp_notified_${params.uid}_${todayKey}`;
  try {
    if (window.localStorage.getItem(sentinelKey)) return;
    window.localStorage.setItem(sentinelKey, "1");
  } catch {
    return;
  }

  await emitDualSaaSNotification({
    userUid: params.uid,
    userEmail: params.email,
    actorUid: params.uid,
    actorEmail: params.email,
    eventType: "expiring_soon",
    severity: "warning",
    adminTitle: `Sắp hết hạn: ${params.displayName} (còn ${params.daysLeft} ngày)`,
    adminMessage: `${params.email} (${params.planLabelVi}) chỉ còn ${params.daysLeft} ngày sử dụng. Hãy nhắc gia hạn hoặc kiểm tra thanh toán.`,
    userTitle: params.isTrial
      ? `Dùng thử 7 ngày còn ${params.daysLeft} ngày`
      : `Gói ${params.planLabelVi} sắp hết hạn (còn ${params.daysLeft} ngày)`,
    userMessage: params.isTrial
      ? "Thời gian dùng thử sắp kết thúc. Hãy đăng ký gói chính thức qua VietQR để không gián đoạn dữ liệu & lịch đăng bài."
      : "Vui lòng hoàn tất thanh toán gia hạn để hệ thống tự động gia hạn chu kỳ mới và không bị ngắt quyền truy cập.",
    offlineMode: params.offlineMode,
  });
}
