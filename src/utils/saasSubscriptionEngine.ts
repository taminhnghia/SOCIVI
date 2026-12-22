// Commercial SaaS Subscription, 7-Day Trial Approval, Auto-Renewal & Unpaid Cutoff Engine
// - Super Admin accounts (OWNER_GOOGLE_EMAILS) always bypass subscription gates.
// - New Google users start in `pending_approval` until Admin clicks "Duyệt dùng thử 7 ngày" or activates a paid package.
// - Paid packages (`starter`, `pro`, `agency`) enforce tier module access + `autoRenew` + automatic cutoff when expired & unpaid.
// - Syncs seamlessly with Firestore `/saasSubscriptions/{uid}` + additive localStorage fallback (never alters existing production keys).

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "../firebase";
import type { NavSection } from "../types/app";
import { ALL_NAV_SECTIONS, OWNER_GOOGLE_EMAILS } from "./rbacAuth";
import { emitDualSaaSNotification } from "./saasNotifications";

function getAdminActor(): { uid: string; email: string } {
  return {
    uid: auth.currentUser?.uid || "admin",
    email: auth.currentUser?.email || "taminhnghia.vn@gmail.com",
  };
}

export type SubscriptionStatus =
  | "pending_approval"
  | "trial_7d"
  | "active"
  | "expired"
  | "suspended_unpaid";

export type SubscriptionPlanId = "pending" | "trial_7d" | "starter" | "pro" | "agency";
export type BillingCycle = "trial" | "monthly" | "annual";
export type PaymentStatus = "none" | "pending_payment" | "paid" | "overdue";

export interface SaaSSubscriptionRecord {
  uid: string;
  email: string;
  displayName: string;
  status: SubscriptionStatus;
  plan: SubscriptionPlanId;
  billingCycle: BillingCycle;
  autoRenew: boolean;
  paymentStatus: PaymentStatus;
  licenseKey: string;
  startedAtMs: number;
  expiresAtMs: number;
  lastPaymentAtMs: number;
  notes: string;
}

export interface EvaluatedSubscriptionAccess {
  allowed: boolean;
  isSuperAdmin: boolean;
  effectiveStatus: SubscriptionStatus | "super_admin";
  reason?: "pending_approval" | "trial_expired" | "unpaid_cutoff" | "suspended_unpaid";
  daysLeft: number;
  allowedSections: NavSection[];
  planLabelVi: string;
  planLabelEn: string;
  autoRenewedJustNow?: boolean;
}

export const SAAS_SUBSCRIPTIONS_STORAGE_KEY = "socialflow_saas_subscriptions_v1";

const DAY_MS = 86_400_000;

export const SAAS_PLAN_CATALOG: Record<
  Exclude<SubscriptionPlanId, "pending">,
  {
    nameVi: string;
    nameEn: string;
    monthlyVnd: number;
    annualVnd: number;
    badgeClass: string;
    descVi: string;
    sections: NavSection[];
  }
> = {
  trial_7d: {
    nameVi: "Dùng thử 7 ngày",
    nameEn: "7-Day Free Trial",
    monthlyVnd: 0,
    annualVnd: 0,
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    descVi: "Trải nghiệm 7 ngày các phân hệ vận hành chính trước khi đăng ký gói trả phí.",
    sections: [
      "overview",
      "automation",
      "ai-studio",
      "scheduler",
      "connections",
      "network-crm",
      "analytics",
    ],
  },
  starter: {
    nameVi: "Gói Starter",
    nameEn: "Starter Plan",
    monthlyVnd: 299_000,
    annualVnd: 2_870_400,
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    descVi: "Dành cho chủ shop/quán: Tổng quan, AI Studio, Lịch đăng, Kết nối MXH, CRM & Báo cáo.",
    sections: [
      "overview",
      "ai-studio",
      "scheduler",
      "connections",
      "network-crm",
      "analytics",
    ],
  },
  pro: {
    nameVi: "Gói Pro Growth",
    nameEn: "Pro Growth Plan",
    monthlyVnd: 699_000,
    annualVnd: 6_710_400,
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
    descVi: "Đầy đủ Tự động hóa, Bảo mật Cloud, CRM nâng cao & Xuất báo cáo Word/Excel/PDF.",
    sections: [
      "overview",
      "automation",
      "ai-studio",
      "scheduler",
      "connections",
      "network-crm",
      "analytics",
      "security-cloud",
    ],
  },
  agency: {
    nameVi: "Gói Agency / Enterprise",
    nameEn: "Agency Enterprise",
    monthlyVnd: 1_990_000,
    annualVnd: 19_104_000,
    badgeClass: "bg-violet-50 text-violet-800 border-violet-200",
    descVi: "Toàn quyền 9/9 phân hệ, phân quyền nhân sự RBAC, quản trị đa thương hiệu & White-label.",
    sections: ALL_NAV_SECTIONS.map((s) => s.id),
  },
};

export function isSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return OWNER_GOOGLE_EMAILS.has(email.trim().toLowerCase());
}

export function generateSubscriptionLicenseKey(plan: SubscriptionPlanId): string {
  const prefix =
    plan === "agency" ? "SF-AGY" : plan === "pro" ? "SF-PRO" : plan === "starter" ? "SF-STR" : "SF-TRL";
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const tail = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${rand}-${tail}`;
}

export function loadLocalSubscriptions(): SaaSSubscriptionRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAAS_SUBSCRIPTIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SaaSSubscriptionRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalSubscriptions(list: SaaSSubscriptionRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SAAS_SUBSCRIPTIONS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function upsertLocalSubscription(record: SaaSSubscriptionRecord): SaaSSubscriptionRecord[] {
  const list = loadLocalSubscriptions();
  const cleanEmail = record.email.trim().toLowerCase();
  const idx = list.findIndex(
    (s) => s.uid === record.uid || s.email.trim().toLowerCase() === cleanEmail,
  );
  const next =
    idx >= 0 ? list.map((s, i) => (i === idx ? record : s)) : [record, ...list];
  saveLocalSubscriptions(next);
  return next;
}

export function evaluateSubscriptionAccess(
  sub: SaaSSubscriptionRecord | null,
  email?: string | null,
  nowMs = Date.now(),
): EvaluatedSubscriptionAccess {
  if (isSuperAdminEmail(email || sub?.email)) {
    return {
      allowed: true,
      isSuperAdmin: true,
      effectiveStatus: "super_admin",
      daysLeft: 9999,
      allowedSections: ALL_NAV_SECTIONS.map((s) => s.id),
      planLabelVi: "Super Admin · Vĩnh viễn",
      planLabelEn: "Super Admin · Lifetime",
    };
  }

  if (!sub || sub.status === "pending_approval" || sub.plan === "pending") {
    return {
      allowed: false,
      isSuperAdmin: false,
      effectiveStatus: "pending_approval",
      reason: "pending_approval",
      daysLeft: 0,
      allowedSections: [],
      planLabelVi: "Chờ Admin duyệt dùng thử 7 ngày",
      planLabelEn: "Awaiting 7-Day Trial Approval",
    };
  }

  if (sub.status === "suspended_unpaid") {
    return {
      allowed: false,
      isSuperAdmin: false,
      effectiveStatus: "suspended_unpaid",
      reason: "suspended_unpaid",
      daysLeft: 0,
      allowedSections: [],
      planLabelVi: "Đã cắt quyền (Chưa thanh toán)",
      planLabelEn: "Suspended (Unpaid)",
    };
  }

  const planMeta = SAAS_PLAN_CATALOG[sub.plan] || SAAS_PLAN_CATALOG.trial_7d;
  const remainingMs = sub.expiresAtMs - nowMs;

  if (remainingMs > 0 && (sub.status === "trial_7d" || sub.status === "active")) {
    return {
      allowed: true,
      isSuperAdmin: false,
      effectiveStatus: sub.status,
      daysLeft: Math.max(1, Math.ceil(remainingMs / DAY_MS)),
      allowedSections: planMeta.sections,
      planLabelVi: planMeta.nameVi,
      planLabelEn: planMeta.nameEn,
    };
  }

  // Expired window: check Auto-Renew with confirmed payment vs Automatic Cutoff
  if (sub.status === "active" && sub.autoRenew && sub.paymentStatus === "paid") {
    const cycleDays = sub.billingCycle === "annual" ? 365 : 30;
    return {
      allowed: true,
      isSuperAdmin: false,
      effectiveStatus: "active",
      daysLeft: cycleDays,
      allowedSections: planMeta.sections,
      planLabelVi: planMeta.nameVi,
      planLabelEn: planMeta.nameEn,
      autoRenewedJustNow: true,
    };
  }

  if (sub.status === "trial_7d" || sub.plan === "trial_7d") {
    return {
      allowed: false,
      isSuperAdmin: false,
      effectiveStatus: "expired",
      reason: "trial_expired",
      daysLeft: 0,
      allowedSections: [],
      planLabelVi: "Hết hạn dùng thử 7 ngày",
      planLabelEn: "7-Day Trial Expired",
    };
  }

  return {
    allowed: false,
    isSuperAdmin: false,
    effectiveStatus: "suspended_unpaid",
    reason: "unpaid_cutoff",
    daysLeft: 0,
    allowedSections: [],
    planLabelVi: "Tự động cắt (Hết hạn / Chưa nhận thanh toán)",
    planLabelEn: "Auto-Cutoff (Expired / Unpaid)",
  };
}

/**
 * Called when a Google user signs in. Fetches their live subscription from Firestore
 * (or registers them as `pending_approval` awaiting Admin 7-day trial approval).
 */
export async function ensureGoogleUserSubscription(
  uid: string,
  email: string,
  displayName?: string | null,
  offlineMode = false,
): Promise<SaaSSubscriptionRecord> {
  const cleanEmail = email.trim().toLowerCase();
  const safeName = (displayName || cleanEmail.split("@")[0] || "Khách hàng Google").slice(0, 120);

  if (isSuperAdminEmail(cleanEmail)) {
    const adminRec: SaaSSubscriptionRecord = {
      uid,
      email: cleanEmail,
      displayName: safeName,
      status: "active",
      plan: "agency",
      billingCycle: "annual",
      autoRenew: true,
      paymentStatus: "paid",
      licenseKey: "SF-OWNER-LIFETIME",
      startedAtMs: Date.now(),
      expiresAtMs: Date.now() + 3650 * DAY_MS,
      lastPaymentAtMs: Date.now(),
      notes: "Chủ sở hữu hệ thống (Super Admin)",
    };
    return adminRec;
  }

  // Check Firestore first when online
  if (!offlineMode && uid) {
    try {
      const ref = doc(db, "saasSubscriptions", uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data() as SaaSSubscriptionRecord;
        const normalized: SaaSSubscriptionRecord = {
          uid: data.uid || uid,
          email: (data.email || cleanEmail).toLowerCase(),
          displayName: data.displayName || safeName,
          status: data.status || "pending_approval",
          plan: data.plan || "pending",
          billingCycle: data.billingCycle || "trial",
          autoRenew: Boolean(data.autoRenew),
          paymentStatus: data.paymentStatus || "none",
          licenseKey: data.licenseKey || "",
          startedAtMs: Number(data.startedAtMs || 0),
          expiresAtMs: Number(data.expiresAtMs || 0),
          lastPaymentAtMs: Number(data.lastPaymentAtMs || 0),
          notes: data.notes || "",
        };
        upsertLocalSubscription(normalized);
        return normalized;
      }

      // Check if Admin pre-approved this email locally (fallback) or create pending_approval in Firestore
      const pendingRec: SaaSSubscriptionRecord = {
        uid,
        email: cleanEmail,
        displayName: safeName,
        status: "pending_approval",
        plan: "pending",
        billingCycle: "trial",
        autoRenew: false,
        paymentStatus: "none",
        licenseKey: "",
        startedAtMs: Date.now(),
        expiresAtMs: 0,
        lastPaymentAtMs: 0,
        notes: "Vừa đăng ký bằng Google ID · Chờ Admin duyệt dùng thử 7 ngày",
      };

      await setDoc(
        ref,
        {
          ...pendingRec,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: false },
      );
      upsertLocalSubscription(pendingRec);
      void emitDualSaaSNotification({
        userUid: uid,
        userEmail: cleanEmail,
        actorUid: uid,
        actorEmail: cleanEmail,
        eventType: "user_registered",
        severity: "info",
        adminTitle: `Khách Google mới đăng ký: ${safeName}`,
        adminMessage: `${cleanEmail} vừa tạo tài khoản và đang chờ Admin duyệt Dùng thử 7 ngày (hoặc xem Bản Demo).`,
        userTitle: "Đăng ký tài khoản SocialFlow thành công!",
        userMessage:
          "Bạn có thể gửi yêu cầu duyệt Dùng thử 7 ngày cho không gian riêng hoặc trải nghiệm ngay Bản Demo miễn phí.",
        offlineMode,
      });
      return pendingRec;
    } catch (err) {
      console.warn("Subscription Firestore fetch note:", err);
    }
  }

  // Local fallback
  const local = loadLocalSubscriptions().find(
    (s) => s.uid === uid || s.email.trim().toLowerCase() === cleanEmail,
  );
  if (local) return local;

  const fallbackRec: SaaSSubscriptionRecord = {
    uid,
    email: cleanEmail,
    displayName: safeName,
    status: "pending_approval",
    plan: "pending",
    billingCycle: "trial",
    autoRenew: false,
    paymentStatus: "none",
    licenseKey: "",
    startedAtMs: Date.now(),
    expiresAtMs: 0,
    lastPaymentAtMs: 0,
    notes: "Vừa đăng ký bằng Google ID · Chờ Admin duyệt dùng thử 7 ngày",
  };
  upsertLocalSubscription(fallbackRec);
  return fallbackRec;
}

/**
 * Customer explicitly submits a 7-day trial approval request with optional Brand & Phone/Zalo info.
 */
export async function submitCustomerTrialRequest(
  sub: SaaSSubscriptionRecord,
  contactInfo: { brandName?: string; phoneZalo?: string; note?: string },
  offlineMode = false,
): Promise<SaaSSubscriptionRecord> {
  const parts = [
    contactInfo.brandName?.trim() ? `Thương hiệu: ${contactInfo.brandName.trim()}` : "",
    contactInfo.phoneZalo?.trim() ? `SĐT/Zalo: ${contactInfo.phoneZalo.trim()}` : "",
    contactInfo.note?.trim() ? `Nhu cầu: ${contactInfo.note.trim()}` : "",
  ].filter(Boolean);
  const summary =
    parts.length > 0
      ? `Khách gửi yêu cầu duyệt Dùng thử 7 ngày (${parts.join(" · ")})`
      : "Khách đã bấm gửi yêu cầu duyệt Dùng thử 7 ngày";

  const updated: SaaSSubscriptionRecord = {
    ...sub,
    notes: summary.slice(0, 400),
  };
  upsertLocalSubscription(updated);

  await emitDualSaaSNotification({
    userUid: sub.uid,
    userEmail: sub.email,
    actorUid: sub.uid,
    actorEmail: sub.email,
    eventType: "trial_requested",
    severity: "info",
    adminTitle: `Yêu cầu duyệt Dùng thử 7 ngày: ${sub.displayName}`,
    adminMessage: `${sub.email} · ${summary}. Vào mục "Duyệt 7 ngày & Gói" để bấm duyệt 1 chạm.`,
    userTitle: "Đã gửi yêu cầu duyệt Dùng thử 7 ngày!",
    userMessage:
      "Admin đã nhận thông báo yêu cầu của bạn. Trong lúc chờ duyệt, bạn có thể bấm 'Vào Bản Demo ngay' để trải nghiệm trước.",
    offlineMode,
  });

  return updated;
}

/**
 * Customer submits a package purchase / renewal payment confirmation (VietQR) to Admin.
 */
export async function submitCustomerPaymentRequest(
  sub: SaaSSubscriptionRecord,
  desiredPlan: Exclude<SubscriptionPlanId, "pending" | "trial_7d">,
  desiredCycle: "monthly" | "annual",
  memo: string,
  offlineMode = false,
): Promise<SaaSSubscriptionRecord> {
  const planName = SAAS_PLAN_CATALOG[desiredPlan].nameVi;
  const note = `Khách yêu cầu mở ${planName} (${
    desiredCycle === "annual" ? "12 tháng" : "1 tháng"
  }) · Mã CK: ${memo}`.slice(0, 400);

  const updated: SaaSSubscriptionRecord = {
    ...sub,
    paymentStatus: "pending_payment",
    notes: note,
  };

  if (!offlineMode && sub.uid) {
    try {
      const ref = doc(db, "saasSubscriptions", sub.uid);
      await updateDoc(ref, {
        paymentStatus: "pending_payment",
        notes: note,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn("Customer payment request Firestore note:", err);
    }
  }
  upsertLocalSubscription(updated);

  void emitDualSaaSNotification({
    userUid: sub.uid,
    userEmail: sub.email,
    actorUid: sub.uid,
    actorEmail: sub.email,
    eventType: "payment_submitted",
    severity: "warning",
    adminTitle: `Khách báo đã chuyển khoản VietQR: ${sub.displayName}`,
    adminMessage: `${sub.email} · ${note}. Hãy kiểm tra tài khoản ngân hàng và bấm "Mở gói / Gia hạn".`,
    userTitle: `Đã gửi xác nhận thanh toán ${planName}`,
    userMessage: `Mã chuyển khoản ${memo} đã chuyển tới Admin. Gói phần mềm sẽ tự động mở khóa ngay khi Admin xác nhận.`,
    offlineMode,
  });

  return updated;
}

/**
 * Admin fetches all registered Google subscriptions from Firestore + local cache.
 */
export async function fetchAllSaaSSubscriptions(
  offlineMode = false,
): Promise<SaaSSubscriptionRecord[]> {
  const localList = loadLocalSubscriptions();
  if (offlineMode) return localList;

  try {
    const q = query(collection(db, "saasSubscriptions"), limit(200));
    const snap = await getDocs(q);
    const mergedMap = new Map<string, SaaSSubscriptionRecord>();

    for (const d of snap.docs) {
      const data = d.data() as SaaSSubscriptionRecord;
      const rec: SaaSSubscriptionRecord = {
        uid: data.uid || d.id,
        email: (data.email || "").toLowerCase(),
        displayName: data.displayName || data.email || d.id,
        status: data.status || "pending_approval",
        plan: data.plan || "pending",
        billingCycle: data.billingCycle || "trial",
        autoRenew: Boolean(data.autoRenew),
        paymentStatus: data.paymentStatus || "none",
        licenseKey: data.licenseKey || "",
        startedAtMs: Number(data.startedAtMs || 0),
        expiresAtMs: Number(data.expiresAtMs || 0),
        lastPaymentAtMs: Number(data.lastPaymentAtMs || 0),
        notes: data.notes || "",
      };
      mergedMap.set(rec.uid, rec);
    }

    for (const loc of localList) {
      if (!mergedMap.has(loc.uid)) {
        mergedMap.set(loc.uid, loc);
      }
    }

    const combined = Array.from(mergedMap.values()).sort(
      (a, b) => (b.startedAtMs || 0) - (a.startedAtMs || 0),
    );
    saveLocalSubscriptions(combined);
    return combined;
  } catch (err) {
    console.warn("Admin list subscriptions note:", err);
    return localList;
  }
}

async function persistAdminSubscriptionWrite(
  record: SaaSSubscriptionRecord,
  offlineMode = false,
): Promise<SaaSSubscriptionRecord[]> {
  const nextList = upsertLocalSubscription(record);
  if (!offlineMode && record.uid) {
    try {
      const ref = doc(db, "saasSubscriptions", record.uid);
      try {
        await updateDoc(ref, {
          email: record.email.trim().toLowerCase().slice(0, 200),
          displayName: record.displayName.trim().slice(0, 120) || "Khách hàng",
          status: record.status,
          plan: record.plan,
          billingCycle: record.billingCycle,
          autoRenew: record.autoRenew,
          paymentStatus: record.paymentStatus,
          licenseKey: record.licenseKey.slice(0, 64),
          startedAtMs: record.startedAtMs,
          expiresAtMs: record.expiresAtMs,
          lastPaymentAtMs: record.lastPaymentAtMs,
          notes: record.notes.slice(0, 400),
          updatedAt: serverTimestamp(),
        });
      } catch {
        await setDoc(
          ref,
          {
            uid: record.uid,
            email: record.email.trim().toLowerCase().slice(0, 200),
            displayName: record.displayName.trim().slice(0, 120) || "Khách hàng",
            status: record.status,
            plan: record.plan,
            billingCycle: record.billingCycle,
            autoRenew: record.autoRenew,
            paymentStatus: record.paymentStatus,
            licenseKey: record.licenseKey.slice(0, 64),
            startedAtMs: record.startedAtMs,
            expiresAtMs: record.expiresAtMs,
            lastPaymentAtMs: record.lastPaymentAtMs,
            notes: record.notes.slice(0, 400),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: false },
        );
      }
    } catch (err) {
      console.warn("Admin persist subscription Firestore note:", err);
    }
  }
  return nextList;
}

export async function adminApproveTrial7Days(
  sub: SaaSSubscriptionRecord,
  offlineMode = false,
): Promise<SaaSSubscriptionRecord[]> {
  const now = Date.now();
  const expiresAtMs = now + 7 * DAY_MS;
  const licenseKey = sub.licenseKey || generateSubscriptionLicenseKey("trial_7d");
  const updated: SaaSSubscriptionRecord = {
    ...sub,
    status: "trial_7d",
    plan: "trial_7d",
    billingCycle: "trial",
    autoRenew: false,
    paymentStatus: "none",
    licenseKey,
    startedAtMs: now,
    expiresAtMs,
    notes: `Admin đã duyệt dùng thử 7 ngày (${new Date(now).toLocaleDateString("vi-VN")})`,
  };
  const nextList = await persistAdminSubscriptionWrite(updated, offlineMode);
  const actor = getAdminActor();
  void emitDualSaaSNotification({
    userUid: sub.uid,
    userEmail: sub.email,
    actorUid: actor.uid,
    actorEmail: actor.email,
    eventType: "trial_approved",
    severity: "success",
    adminTitle: `Đã duyệt Dùng thử 7 ngày: ${sub.displayName}`,
    adminMessage: `Tài khoản ${sub.email} đã được mở Dùng thử 7 ngày (hết hạn ${new Date(expiresAtMs).toLocaleDateString("vi-VN")}).`,
    userTitle: "Tài khoản Dùng thử 7 ngày đã được Admin duyệt!",
    userMessage: `Chúc mừng ${sub.displayName}! Không gian riêng của bạn đã mở khóa tới ${new Date(expiresAtMs).toLocaleDateString("vi-VN")} (Key: ${licenseKey}).`,
    offlineMode,
  });
  return nextList;
}

export async function adminActivatePaidPackage(
  sub: SaaSSubscriptionRecord,
  plan: Exclude<SubscriptionPlanId, "pending" | "trial_7d">,
  billingCycle: "monthly" | "annual",
  autoRenew: boolean,
  offlineMode = false,
): Promise<SaaSSubscriptionRecord[]> {
  const now = Date.now();
  const days = billingCycle === "annual" ? 365 : 30;
  const baseMs = sub.status === "active" && sub.expiresAtMs > now ? sub.expiresAtMs : now;
  const expiresAtMs = baseMs + days * DAY_MS;
  const licenseKey =
    sub.licenseKey && !sub.licenseKey.startsWith("SF-TRL")
      ? sub.licenseKey
      : generateSubscriptionLicenseKey(plan);
  const isRenewal = sub.status === "active" && sub.plan === plan;
  const planName = SAAS_PLAN_CATALOG[plan].nameVi;

  const updated: SaaSSubscriptionRecord = {
    ...sub,
    status: "active",
    plan,
    billingCycle,
    autoRenew,
    paymentStatus: "paid",
    licenseKey,
    startedAtMs: sub.startedAtMs || now,
    expiresAtMs,
    lastPaymentAtMs: now,
    notes: `Admin đã mở ${planName} (${
      billingCycle === "annual" ? "12 tháng" : "1 tháng"
    })${autoRenew ? " · Tự động gia hạn" : ""}`,
  };
  const nextList = await persistAdminSubscriptionWrite(updated, offlineMode);
  const actor = getAdminActor();
  void emitDualSaaSNotification({
    userUid: sub.uid,
    userEmail: sub.email,
    actorUid: actor.uid,
    actorEmail: actor.email,
    eventType: isRenewal ? "package_renewed" : "package_activated",
    severity: "success",
    adminTitle: `${isRenewal ? "Đã gia hạn" : "Đã mở"} ${planName}: ${sub.displayName}`,
    adminMessage: `${sub.email} · Key ${licenseKey} · Hạn mới: ${new Date(expiresAtMs).toLocaleDateString("vi-VN")}${autoRenew ? " · Auto-Renew BẬT" : ""}.`,
    userTitle: `${isRenewal ? "Gia hạn thành công" : "Đã kích hoạt"} ${planName}!`,
    userMessage: `Mã License: ${licenseKey} · Hạn sử dụng tới ${new Date(expiresAtMs).toLocaleDateString("vi-VN")}. Chế độ tự động gia hạn: ${autoRenew ? "BẬT" : "TẮT"}.`,
    offlineMode,
  });
  return nextList;
}

export async function adminConfirmPaymentAndRenew(
  sub: SaaSSubscriptionRecord,
  offlineMode = false,
): Promise<SaaSSubscriptionRecord[]> {
  const plan: Exclude<SubscriptionPlanId, "pending" | "trial_7d"> =
    sub.plan === "starter" || sub.plan === "pro" || sub.plan === "agency" ? sub.plan : "pro";
  const cycle: "monthly" | "annual" = sub.billingCycle === "annual" ? "annual" : "monthly";
  return adminActivatePaidPackage(sub, plan, cycle, sub.autoRenew, offlineMode);
}

export async function adminUpdateBillingFlags(
  sub: SaaSSubscriptionRecord,
  patch: { autoRenew?: boolean; paymentStatus?: PaymentStatus },
  offlineMode = false,
): Promise<SaaSSubscriptionRecord[]> {
  const updated: SaaSSubscriptionRecord = {
    ...sub,
    autoRenew: patch.autoRenew !== undefined ? patch.autoRenew : sub.autoRenew,
    paymentStatus: patch.paymentStatus !== undefined ? patch.paymentStatus : sub.paymentStatus,
    lastPaymentAtMs: patch.paymentStatus === "paid" ? Date.now() : sub.lastPaymentAtMs,
  };
  return persistAdminSubscriptionWrite(updated, offlineMode);
}

export async function adminCutAccessUnpaid(
  sub: SaaSSubscriptionRecord,
  reasonNote?: string,
  offlineMode = false,
): Promise<SaaSSubscriptionRecord[]> {
  const updated: SaaSSubscriptionRecord = {
    ...sub,
    status: "suspended_unpaid",
    paymentStatus: "overdue",
    notes:
      reasonNote ||
      `Đã cắt quyền truy cập do chưa nhận thanh toán (${new Date().toLocaleDateString("vi-VN")})`,
  };
  const nextList = await persistAdminSubscriptionWrite(updated, offlineMode);
  const actor = getAdminActor();
  void emitDualSaaSNotification({
    userUid: sub.uid,
    userEmail: sub.email,
    actorUid: actor.uid,
    actorEmail: actor.email,
    eventType: "access_cutoff",
    severity: "warning",
    adminTitle: `Đã cắt quyền truy cập: ${sub.displayName}`,
    adminMessage: `Tài khoản ${sub.email} đã bị tạm ngắt do chưa nhận thanh toán. Dữ liệu vẫn được bảo toàn.`,
    userTitle: "Tài khoản tạm ngắt do chưa nhận thanh toán",
    userMessage:
      "Dữ liệu công việc của bạn vẫn an toàn trên Cloud. Hãy quét mã VietQR tại cổng kích hoạt để Admin mở lại ngay.",
    offlineMode,
  });
  return nextList;
}

export async function adminPreProvisionGoogleAccount(
  payload: {
    email: string;
    displayName: string;
    mode: "trial_7d" | "starter" | "pro" | "agency";
    billingCycle: "monthly" | "annual";
    autoRenew: boolean;
  },
  offlineMode = false,
): Promise<SaaSSubscriptionRecord[]> {
  const cleanEmail = payload.email.trim().toLowerCase();
  const safeId = `pre_${cleanEmail.replace(/[^a-z0-9]/g, "_").slice(0, 60)}`;
  const now = Date.now();
  const isTrial = payload.mode === "trial_7d";
  const days = isTrial ? 7 : payload.billingCycle === "annual" ? 365 : 30;
  const rec: SaaSSubscriptionRecord = {
    uid: safeId,
    email: cleanEmail,
    displayName: payload.displayName.trim().slice(0, 120) || cleanEmail.split("@")[0],
    status: isTrial ? "trial_7d" : "active",
    plan: payload.mode,
    billingCycle: isTrial ? "trial" : payload.billingCycle,
    autoRenew: isTrial ? false : payload.autoRenew,
    paymentStatus: isTrial ? "none" : "paid",
    licenseKey: generateSubscriptionLicenseKey(payload.mode),
    startedAtMs: now,
    expiresAtMs: now + days * DAY_MS,
    lastPaymentAtMs: isTrial ? 0 : now,
    notes: isTrial
      ? "Admin cấp trước dùng thử 7 ngày"
      : `Admin cấp trước ${SAAS_PLAN_CATALOG[payload.mode].nameVi}`,
  };
  return persistAdminSubscriptionWrite(rec, offlineMode);
}

export async function adminDeleteSubscriptionRecord(
  uid: string,
  offlineMode = false,
): Promise<SaaSSubscriptionRecord[]> {
  const next = loadLocalSubscriptions().filter((s) => s.uid !== uid);
  saveLocalSubscriptions(next);
  if (!offlineMode && uid) {
    try {
      await deleteDoc(doc(db, "saasSubscriptions", uid));
    } catch (err) {
      console.warn("Delete subscription Firestore note:", err);
    }
  }
  return next;
}

/**
 * Automatic Billing Sweep:
 * - If an active paid account has passed `expiresAtMs`:
 *   - `autoRenew && paymentStatus === "paid"` -> automatically extends by +30d/+365d & resets `paymentStatus` to `"unpaid"` (`none`) for next cycle
 *   - otherwise -> automatically cuts access (`status: "suspended_unpaid"`, `paymentStatus: "overdue"`)!
 * - If a 7-day trial has passed `expiresAtMs` -> automatically sets `status: "expired"`!
 */
export async function adminRunAutoRenewalAndCutoffSweep(
  list: SaaSSubscriptionRecord[],
  offlineMode = false,
): Promise<{
  updatedList: SaaSSubscriptionRecord[];
  renewedCount: number;
  cutoffCount: number;
}> {
  const now = Date.now();
  let renewedCount = 0;
  let cutoffCount = 0;
  let currentList = [...list];

  const actor = getAdminActor();
  for (const sub of list) {
    if (isSuperAdminEmail(sub.email)) continue;
    if (sub.status !== "trial_7d" && sub.status !== "active") continue;
    if (!sub.expiresAtMs || sub.expiresAtMs > now) continue;

    if (sub.status === "active" && sub.autoRenew && sub.paymentStatus === "paid") {
      const days = sub.billingCycle === "annual" ? 365 : 30;
      const nextExp = now + days * DAY_MS;
      const renewed: SaaSSubscriptionRecord = {
        ...sub,
        expiresAtMs: nextExp,
        paymentStatus: "none", // Next billing cycle awaits next payment confirmation
        lastPaymentAtMs: now,
        notes: `Tự động gia hạn chu kỳ mới (${days} ngày) lúc ${new Date(now).toLocaleDateString("vi-VN")}`,
      };
      currentList = await persistAdminSubscriptionWrite(renewed, offlineMode);
      void emitDualSaaSNotification({
        userUid: sub.uid,
        userEmail: sub.email,
        actorUid: actor.uid,
        actorEmail: actor.email,
        eventType: "package_renewed",
        severity: "success",
        adminTitle: `Tự động gia hạn thành công: ${sub.displayName}`,
        adminMessage: `${sub.email} đã tự gia hạn thêm ${days} ngày tới ${new Date(nextExp).toLocaleDateString("vi-VN")}.`,
        userTitle: "Hệ thống đã tự động gia hạn gói của bạn!",
        userMessage: `Hạn sử dụng mới: ${new Date(nextExp).toLocaleDateString("vi-VN")}. Cảm ơn bạn đã đồng hành cùng SocialFlow.`,
        offlineMode,
      });
      renewedCount += 1;
    } else if (sub.status === "trial_7d") {
      const expired: SaaSSubscriptionRecord = {
        ...sub,
        status: "expired",
        notes: `Hết hạn dùng thử 7 ngày · Chờ đăng ký mua gói (${new Date(now).toLocaleDateString("vi-VN")})`,
      };
      currentList = await persistAdminSubscriptionWrite(expired, offlineMode);
      void emitDualSaaSNotification({
        userUid: sub.uid,
        userEmail: sub.email,
        actorUid: actor.uid,
        actorEmail: actor.email,
        eventType: "access_cutoff",
        severity: "warning",
        adminTitle: `Hết hạn dùng thử 7 ngày: ${sub.displayName}`,
        adminMessage: `${sub.email} đã kết thúc 7 ngày dùng thử và chuyển sang màn hình đăng ký mua gói.`,
        userTitle: "Thời gian Dùng thử 7 ngày đã kết thúc",
        userMessage:
          "Toàn bộ dữ liệu của bạn vẫn được lưu an toàn. Chọn gói Starter/Pro/Agency qua VietQR để tiếp tục sử dụng ngay.",
        offlineMode,
      });
      cutoffCount += 1;
    } else {
      const cut: SaaSSubscriptionRecord = {
        ...sub,
        status: "suspended_unpaid",
        paymentStatus: "overdue",
        notes: `Tự động cắt do quá hạn & chưa nhận thanh toán (${new Date(now).toLocaleDateString("vi-VN")})`,
      };
      currentList = await persistAdminSubscriptionWrite(cut, offlineMode);
      void emitDualSaaSNotification({
        userUid: sub.uid,
        userEmail: sub.email,
        actorUid: actor.uid,
        actorEmail: actor.email,
        eventType: "access_cutoff",
        severity: "warning",
        adminTitle: `Tự động cắt do chưa thanh toán: ${sub.displayName}`,
        adminMessage: `${sub.email} quá hạn và chưa xác nhận thanh toán nên hệ thống đã tự ngắt quyền truy cập.`,
        userTitle: "Tạm ngắt tự động do quá hạn thanh toán",
        userMessage:
          "Hệ thống tự ngắt truy cập do chưa ghi nhận thanh toán gia hạn. Quét VietQR để mở lại ngay — dữ liệu vẫn nguyên vẹn.",
        offlineMode,
      });
      cutoffCount += 1;
    }
  }

  return { updatedList: currentList, renewedCount, cutoffCount };
}
