import React, { useEffect, useMemo, useState } from "react";
import {
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  FileSpreadsheet,
  FileText,
  Handshake,
  KeyRound,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type { Language } from "../types/app";
import { exportSaaSCustomersReport } from "../utils/exportReports";

export type SaaSPlanId = "starter" | "pro" | "agency";
export type SaaSCustomerStatus =
  | "pending_payment"
  | "trial"
  | "active"
  | "expiring_soon"
  | "suspended";

export interface SaaSCustomerRecord {
  id: string;
  customerName: string;
  phone: string;
  email?: string;
  brand: string;
  planId: SaaSPlanId;
  planName: string;
  cycle: "monthly" | "annual";
  amountVnd: number;
  memo: string;
  status: SaaSCustomerStatus;
  licenseKey: string;
  customDomain?: string;
  notes?: string;
  createdAt: string;
  expiresAt: string;
}

export interface SaaSPartnerRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  portfolioSize: string;
  refCode: string;
  commissionPct: number;
  referredCount: number;
  status: "pending" | "approved" | "paused";
  createdAt: string;
}

interface SaaSCustomerManagerPanelProps {
  lang: Language;
  ownerNamespace: string;
  isDemoMode: boolean;
  onNotify?: (msg: string) => void;
}

const PLAN_PRICING: Record<SaaSPlanId, { name: string; monthlyVnd: number }> = {
  starter: { name: "Starter", monthlyVnd: 299_000 },
  pro: { name: "Pro Growth", monthlyVnd: 699_000 },
  agency: { name: "Agency White-Label", monthlyVnd: 1_990_000 },
};

const DEMO_SAAS_CUSTOMERS: SaaSCustomerRecord[] = [
  {
    id: "saas-demo-1",
    customerName: "Nguyễn Hoàng Nam",
    phone: "0908123456",
    email: "nam@mocroasters.vn",
    brand: "Mộc Coffee Roasters",
    planId: "pro",
    planName: "Pro Growth",
    cycle: "annual",
    amountVnd: 6_710_400,
    memo: "SFPRO08123456",
    status: "active",
    licenseKey: "SF-PRO-8842-MOC",
    notes: "Đã bàn giao 5 Fanpage & cổng đặt hàng QR.",
    createdAt: new Date(Date.now() - 45 * 86_400_000).toISOString(),
    expiresAt: new Date(Date.now() + 320 * 86_400_000).toISOString().slice(0, 10),
  },
  {
    id: "saas-demo-2",
    customerName: "Trần Thị Minh Thư",
    phone: "0919445566",
    email: "thu@luminaagency.vn",
    brand: "Lumina Digital Agency",
    planId: "agency",
    planName: "Agency White-Label",
    cycle: "monthly",
    amountVnd: 1_990_000,
    memo: "SFAGENCY19445566",
    status: "pending_payment",
    licenseKey: "",
    customDomain: "app.luminaagency.vn",
    notes: "Vừa quét VietQR trên trang bán hàng, chờ đối soát MB Bank.",
    createdAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
    expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
  },
  {
    id: "saas-demo-3",
    customerName: "Lê Quốc Bảo",
    phone: "0977334411",
    email: "bao@tiembanhsaigon.vn",
    brand: "Tiệm Bánh Mì Sài Gòn",
    planId: "starter",
    planName: "Starter",
    cycle: "monthly",
    amountVnd: 299_000,
    memo: "SFSTARTER77334411",
    status: "expiring_soon",
    licenseKey: "SF-STR-5519-SGN",
    notes: "Còn 4 ngày hết hạn chu kỳ tháng — cần nhắn Zalo gia hạn.",
    createdAt: new Date(Date.now() - 26 * 86_400_000).toISOString(),
    expiresAt: new Date(Date.now() + 4 * 86_400_000).toISOString().slice(0, 10),
  },
  {
    id: "saas-demo-4",
    customerName: "Phạm Anh Khoa",
    phone: "0934889900",
    email: "khoa@urbanbrew.vn",
    brand: "Urban Brew Studio",
    planId: "pro",
    planName: "Pro Growth",
    cycle: "monthly",
    amountVnd: 699_000,
    memo: "SFPROTRIAL",
    status: "trial",
    licenseKey: "SF-TRIAL-3029",
    notes: "Đang dùng thử 7 ngày — quan tâm tính năng xuất Word/Excel/PDF.",
    createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    expiresAt: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10),
  },
];

const DEMO_SAAS_PARTNERS: SaaSPartnerRecord[] = [
  {
    id: "partner-demo-1",
    name: "MediaPro Agency HCM",
    phone: "0903778899",
    email: "hi@mediapro.vn",
    portfolioSize: "Trên 15 khách hàng / White-Label",
    refCode: "AGENCY-MPRO",
    commissionPct: 30,
    referredCount: 6,
    status: "approved",
    createdAt: new Date(Date.now() - 20 * 86_400_000).toISOString(),
  },
  {
    id: "partner-demo-2",
    name: "Đỗ Gia Huy (Setup F&B)",
    phone: "0982665544",
    email: "huy.fbsetup@gmail.com",
    portfolioSize: "5 - 15 khách hàng",
    refCode: "CTV-HUYFB",
    commissionPct: 25,
    referredCount: 2,
    status: "pending",
    createdAt: new Date(Date.now() - 1 * 86_400_000).toISOString(),
  },
];

function generateLicenseKey(planId: SaaSPlanId): string {
  const prefix = planId === "agency" ? "AGN" : planId === "pro" ? "PRO" : "STR";
  const randA = Math.floor(1000 + Math.random() * 9000);
  const randB = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `SF-${prefix}-${randA}-${randB}`;
}

function addDaysIso(baseIso: string, days: number): string {
  const baseMs = Number.isNaN(Date.parse(baseIso)) ? Date.now() : Math.max(Date.now(), Date.parse(baseIso));
  return new Date(baseMs + days * 86_400_000).toISOString().slice(0, 10);
}

function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")}đ`;
}

function getStatusMeta(status: SaaSCustomerStatus, lang: Language) {
  switch (status) {
    case "pending_payment":
      return {
        label: lang === "vi" ? "Chờ duyệt VietQR" : "Pending VietQR",
        cls: "bg-amber-50 text-amber-800 border-amber-200",
      };
    case "trial":
      return {
        label: lang === "vi" ? "Dùng thử 7 ngày" : "7-Day Trial",
        cls: "bg-blue-50 text-blue-800 border-blue-200",
      };
    case "active":
      return {
        label: lang === "vi" ? "Đang hoạt động" : "Active",
        cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
      };
    case "expiring_soon":
      return {
        label: lang === "vi" ? "Sắp hết hạn" : "Expiring Soon",
        cls: "bg-orange-50 text-orange-800 border-orange-200",
      };
    case "suspended":
      return {
        label: lang === "vi" ? "Tạm khóa" : "Suspended",
        cls: "bg-red-50 text-red-700 border-red-200",
      };
  }
}

export function SaaSCustomerManagerPanel({
  lang,
  ownerNamespace,
  isDemoMode,
  onNotify,
}: SaaSCustomerManagerPanelProps) {
  const customersKey = `socialflow_saas_crm_customers_${ownerNamespace}`;
  const partnersKey = `socialflow_saas_crm_partners_${ownerNamespace}`;

  const [subTab, setSubTab] = useState<"customers" | "partners">("customers");
  const [statusFilter, setStatusFilter] = useState<"all" | SaaSCustomerStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add Customer Form
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newBrand, setNewBrand] = useState("");
  const [newPlanId, setNewPlanId] = useState<SaaSPlanId>("pro");
  const [newCycle, setNewCycle] = useState<"monthly" | "annual">("annual");
  const [newStatus, setNewStatus] = useState<SaaSCustomerStatus>("active");
  const [newDomain, setNewDomain] = useState("");
  const [newNotes, setNewNotes] = useState("");

  const [customers, setCustomers] = useState<SaaSCustomerRecord[]>(() => {
    if (typeof window === "undefined") return isDemoMode ? DEMO_SAAS_CUSTOMERS : [];
    try {
      const savedRaw = window.localStorage.getItem(customersKey);
      const saved: SaaSCustomerRecord[] = savedRaw
        ? (JSON.parse(savedRaw) as SaaSCustomerRecord[])
        : isDemoMode
          ? DEMO_SAAS_CUSTOMERS
          : [];

      // Merge any newly submitted VietQR checkouts from SaaSLandingView
      const landingRaw = window.localStorage.getItem("socialflow_saas_orders_v1");
      if (!landingRaw) return saved;
      const landingOrders = JSON.parse(landingRaw) as {
        id: string;
        planId: SaaSPlanId;
        planName: string;
        cycle: "monthly" | "annual";
        amountVnd: number;
        memo: string;
        buyerName: string;
        buyerPhone: string;
        buyerBrand: string;
        createdAt: string;
      }[];

      const existingIds = new Set(saved.map((c) => c.id));
      const imported: SaaSCustomerRecord[] = landingOrders
        .filter((o) => !existingIds.has(o.id))
        .map((o) => ({
          id: o.id,
          customerName: o.buyerName,
          phone: o.buyerPhone,
          brand: o.buyerBrand || "Doanh nghiệp mới",
          planId: o.planId || "pro",
          planName: o.planName || "Pro Growth",
          cycle: o.cycle || "monthly",
          amountVnd: o.amountVnd || 699_000,
          memo: o.memo || "SFNEW",
          status: "pending_payment",
          licenseKey: "",
          notes: "Đăng ký từ Trang bán hàng SaaS (VietQR).",
          createdAt: o.createdAt || new Date().toISOString(),
          expiresAt: addDaysIso(new Date().toISOString(), o.cycle === "annual" ? 365 : 30),
        }));

      return [...imported, ...saved];
    } catch {
      return isDemoMode ? DEMO_SAAS_CUSTOMERS : [];
    }
  });

  const [partners, setPartners] = useState<SaaSPartnerRecord[]>(() => {
    if (typeof window === "undefined") return isDemoMode ? DEMO_SAAS_PARTNERS : [];
    try {
      const savedRaw = window.localStorage.getItem(partnersKey);
      const saved: SaaSPartnerRecord[] = savedRaw
        ? (JSON.parse(savedRaw) as SaaSPartnerRecord[])
        : isDemoMode
          ? DEMO_SAAS_PARTNERS
          : [];

      const landingRaw = window.localStorage.getItem("socialflow_partner_leads_v1");
      if (!landingRaw) return saved;
      const leads = JSON.parse(landingRaw) as {
        id: string;
        name: string;
        phone: string;
        email: string;
        portfolioSize: string;
        createdAt: string;
      }[];

      const existingIds = new Set(saved.map((p) => p.id));
      const imported: SaaSPartnerRecord[] = leads
        .filter((l) => !existingIds.has(l.id))
        .map((l) => ({
          id: l.id,
          name: l.name,
          phone: l.phone,
          email: l.email,
          portfolioSize: l.portfolioSize,
          refCode: `CTV-${l.phone.slice(-4)}`,
          commissionPct: l.portfolioSize.includes("15+") || l.portfolioSize.includes("Trên 15") ? 30 : 25,
          referredCount: 0,
          status: "pending",
          createdAt: l.createdAt || new Date().toISOString(),
        }));

      return [...imported, ...saved];
    } catch {
      return isDemoMode ? DEMO_SAAS_PARTNERS : [];
    }
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(customersKey, JSON.stringify(customers));
    } catch {
      // ignore storage errors
    }
  }, [customers, customersKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(partnersKey, JSON.stringify(partners));
    } catch {
      // ignore storage errors
    }
  }, [partners, partnersKey]);

  const metrics = useMemo(() => {
    const activeCustomers = customers.filter(
      (c) => c.status === "active" || c.status === "expiring_soon",
    );
    const pendingCount = customers.filter((c) => c.status === "pending_payment").length;
    const trialCount = customers.filter((c) => c.status === "trial").length;
    const expiringCount = customers.filter((c) => c.status === "expiring_soon").length;
    const mrrVnd = activeCustomers.reduce((sum, c) => {
      const monthly = c.cycle === "annual" ? Math.round(c.amountVnd / 12) : c.amountVnd;
      return sum + monthly;
    }, 0);
    const totalCollectedVnd = activeCustomers.reduce((sum, c) => sum + c.amountVnd, 0);
    return {
      totalCustomers: customers.length,
      activeCount: activeCustomers.length,
      pendingCount,
      trialCount,
      expiringCount,
      mrrVnd,
      totalCollectedVnd,
    };
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.customerName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.brand.toLowerCase().includes(q) ||
        c.memo.toLowerCase().includes(q) ||
        c.licenseKey.toLowerCase().includes(q) ||
        c.planName.toLowerCase().includes(q)
      );
    });
  }, [customers, statusFilter, searchQuery]);

  const handleApproveVietQr = (record: SaaSCustomerRecord) => {
    const key = record.licenseKey || generateLicenseKey(record.planId);
    const nextExp = addDaysIso(new Date().toISOString(), record.cycle === "annual" ? 365 : 30);
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === record.id ? { ...c, status: "active", licenseKey: key, expiresAt: nextExp } : c,
      ),
    );
    onNotify?.(
      lang === "vi"
        ? `Đã kích hoạt gói ${record.planName} cho ${record.customerName} · Key: ${key}`
        : `Activated ${record.planName} for ${record.customerName}`,
    );
  };

  const handleRenewCustomer = (record: SaaSCustomerRecord, days: number) => {
    const nextExp = addDaysIso(record.expiresAt, days);
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === record.id
          ? {
              ...c,
              status: "active",
              licenseKey: c.licenseKey || generateLicenseKey(c.planId),
              expiresAt: nextExp,
            }
          : c,
      ),
    );
    onNotify?.(
      lang === "vi"
        ? `Đã gia hạn +${days} ngày cho ${record.customerName} (đến ${nextExp}).`
        : `Renewed ${record.customerName} until ${nextExp}.`,
    );
  };

  const handleToggleSuspend = (record: SaaSCustomerRecord) => {
    const next: SaaSCustomerStatus = record.status === "suspended" ? "active" : "suspended";
    setCustomers((prev) => prev.map((c) => (c.id === record.id ? { ...c, status: next } : c)));
    onNotify?.(
      next === "suspended"
        ? lang === "vi"
          ? `Đã tạm khóa bản quyền của ${record.customerName}.`
          : `Suspended ${record.customerName}.`
        : lang === "vi"
          ? `Đã mở lại bản quyền cho ${record.customerName}.`
          : `Reactivated ${record.customerName}.`,
    );
  };

  const handleDeleteCustomer = (record: SaaSCustomerRecord) => {
    setCustomers((prev) => prev.filter((c) => c.id !== record.id));
    onNotify?.(
      lang === "vi"
        ? `Đã xóa hồ sơ khách hàng ${record.customerName}.`
        : `Removed ${record.customerName}.`,
    );
  };

  const handleCopyWelcomeZalo = (record: SaaSCustomerRecord) => {
    const text = `Chào ${record.customerName} (${record.brand})! Cảm ơn bạn đã đăng ký phần mềm SocialFlow gói ${record.planName} (${record.cycle === "annual" ? "12 tháng" : "1 tháng"}).\n• Mã bản quyền: ${record.licenseKey || "Đang cấp"}\n• Hạn sử dụng đến: ${record.expiresAt}\n• Link đăng nhập: ${typeof window !== "undefined" ? `${window.location.origin}/?login=1` : ""}\nCần hỗ trợ cài đặt Fanpage hoặc tên miền riêng bạn nhắn mình nhé!`;
    void navigator.clipboard?.writeText(text);
    setCopiedId(record.id);
    window.setTimeout(() => setCopiedId(null), 2200);
    onNotify?.(
      lang === "vi"
        ? "Đã chép tin nhắn bàn giao bản quyền — dán gửi Zalo ngay!"
        : "Copied onboarding message for Zalo!",
    );
  };

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    const plan = PLAN_PRICING[newPlanId];
    const monthly = newCycle === "annual" ? Math.round(plan.monthlyVnd * 0.8) : plan.monthlyVnd;
    const amountVnd = newCycle === "annual" ? monthly * 12 : monthly;
    const cleanPhone = newPhone.replace(/[^0-9]/g, "");
    const record: SaaSCustomerRecord = {
      id: `saas-manual-${Date.now()}`,
      customerName: newName.trim(),
      phone: newPhone.trim(),
      email: newEmail.trim() || undefined,
      brand: newBrand.trim() || "Doanh nghiệp mới",
      planId: newPlanId,
      planName: plan.name,
      cycle: newCycle,
      amountVnd,
      memo: `SF${newPlanId.toUpperCase()}${cleanPhone.slice(-6) || "MANUAL"}`,
      status: newStatus,
      licenseKey:
        newStatus === "active" || newStatus === "trial" ? generateLicenseKey(newPlanId) : "",
      customDomain: newDomain.trim() || undefined,
      notes: newNotes.trim() || undefined,
      createdAt: new Date().toISOString(),
      expiresAt: addDaysIso(
        new Date().toISOString(),
        newStatus === "trial" ? 7 : newCycle === "annual" ? 365 : 30,
      ),
    };
    setCustomers((prev) => [record, ...prev]);
    setNewName("");
    setNewPhone("");
    setNewEmail("");
    setNewBrand("");
    setNewDomain("");
    setNewNotes("");
    setShowAddModal(false);
    onNotify?.(
      lang === "vi"
        ? `Đã thêm khách hàng SaaS ${record.customerName} (${record.planName}).`
        : `Added SaaS customer ${record.customerName}.`,
    );
  };

  const handleExport = (fmt: "word" | "excel" | "pdf") => {
    exportSaaSCustomersReport(
      fmt,
      filteredCustomers.map((c) => ({
        customerName: c.customerName,
        phone: c.phone,
        brand: c.brand,
        planName: c.planName,
        cycle: c.cycle,
        amountVnd: c.amountVnd,
        statusLabel: getStatusMeta(c.status, lang).label,
        licenseKey: c.licenseKey,
        memo: c.memo,
        expiresAt: c.expiresAt,
        domain: c.customDomain,
      })),
      metrics,
    );
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {lang === "vi" ? "Doanh thu định kỳ (MRR)" : "Monthly Recurring (MRR)"}
          </div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-950">
            {formatVnd(metrics.mrrVnd)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono">
            {lang === "vi"
              ? `Tổng thu: ${formatVnd(metrics.totalCollectedVnd)}`
              : `Collected: ${formatVnd(metrics.totalCollectedVnd)}`}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {lang === "vi" ? "Khách đang hoạt động" : "Active Subscribers"}
          </div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {metrics.activeCount} / {metrics.totalCustomers}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {lang === "vi" ? `${metrics.trialCount} khách đang dùng thử` : `${metrics.trialCount} in trial`}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {lang === "vi" ? "Chờ duyệt VietQR" : "Pending VietQR"}
          </div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-amber-700">
            {metrics.pendingCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {lang === "vi"
              ? `${metrics.expiringCount} tài khoản sắp hết hạn`
              : `${metrics.expiringCount} expiring soon`}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">
            {lang === "vi" ? "Đối tác Agency / CTV" : "Agency Partners"}
          </div>
          <div className="mt-1.5 text-xl sm:text-2xl font-bold font-mono tabular-nums text-blue-700">
            {partners.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {lang === "vi"
              ? `${partners.filter((p) => p.status === "approved").length} đối tác đã duyệt`
              : `${partners.filter((p) => p.status === "approved").length} approved`}
          </div>
        </div>
      </div>

      {/* Controls Bar: Sub-tabs + Add + Word / Excel / PDF Exports */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setSubTab("customers")}
              className={`min-h-[36px] px-3 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 whitespace-nowrap ${
                subTab === "customers" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                {lang === "vi"
                  ? `Khách mua phần mềm (${customers.length})`
                  : `SaaS Customers (${customers.length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("partners")}
              className={`min-h-[36px] px-3 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 whitespace-nowrap ${
                subTab === "partners" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
              }`}
            >
              <Handshake className="w-3.5 h-3.5" />
              <span>
                {lang === "vi"
                  ? `Đại lý / CTV 25–30% (${partners.length})`
                  : `Partners (${partners.length})`}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleExport("word")}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              <span>Word</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport("excel")}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport("pdf")}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-red-600" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === "vi" ? "Thêm khách SaaS" : "Add Customer"}</span>
            </button>
          </div>
        </div>

        {/* SUB-TAB 1: SAAS CUSTOMERS & LICENSES */}
        {subTab === "customers" && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    lang === "vi"
                      ? "Tìm tên khách, SĐT, thương hiệu, mã VietQR, License..."
                      : "Search name, phone, brand, memo, or license..."
                  }
                  className="w-full min-h-[40px] pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {(
                  [
                    { id: "all", vi: "Tất cả", en: "All" },
                    { id: "pending_payment", vi: "Chờ VietQR", en: "Pending" },
                    { id: "active", vi: "Hoạt động", en: "Active" },
                    { id: "trial", vi: "Dùng thử", en: "Trial" },
                    { id: "expiring_soon", vi: "Sắp hết hạn", en: "Expiring" },
                    { id: "suspended", vi: "Tạm khóa", en: "Suspended" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`min-h-[34px] px-2.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 ${
                      statusFilter === f.id
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {lang === "vi" ? f.vi : f.en}
                  </button>
                ))}
              </div>
            </div>

            {filteredCustomers.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl space-y-2">
                <Users className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-slate-700">
                  {lang === "vi"
                    ? "Chưa có khách hàng mua phần mềm nào phù hợp."
                    : "No SaaS customer records found."}
                </p>
                <p className="text-xs text-slate-500">
                  {lang === "vi"
                    ? "Đơn đăng ký VietQR từ Trang kinh doanh sẽ tự đổ về đây, hoặc bấm 'Thêm khách SaaS' để tạo mới."
                    : "VietQR checkouts from the SaaS landing page appear here automatically."}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredCustomers.map((rec) => {
                  const statusMeta = getStatusMeta(rec.status, lang);
                  const digits = rec.phone.replace(/[^0-9]/g, "");
                  const zaloHref = digits.length >= 9 ? `https://zalo.me/${digits}` : "https://zalo.me/";
                  return (
                    <div
                      key={rec.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3"
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-950">
                              {rec.customerName}
                            </span>
                            <span className="text-xs font-medium text-slate-500">
                              · {rec.brand}
                            </span>
                            <span
                              className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${statusMeta.cls}`}
                            >
                              {statusMeta.label}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 font-mono">
                            <span>{rec.phone}</span>
                            {rec.email && <span>{rec.email}</span>}
                            <span className="text-blue-700 font-semibold">
                              {rec.planName} ({rec.cycle === "annual" ? "Năm" : "Tháng"})
                            </span>
                            <span className="font-bold text-slate-900">
                              {formatVnd(rec.amountVnd)}
                            </span>
                            <span>CK: {rec.memo}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1 font-mono text-slate-700">
                              <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                              <span>{rec.licenseKey || (lang === "vi" ? "Chưa cấp key" : "No key")}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              <span>
                                {lang === "vi" ? "Hết hạn:" : "Exp:"} {rec.expiresAt}
                              </span>
                            </span>
                            {rec.customDomain && (
                              <span className="inline-flex items-center gap-1 font-mono text-indigo-700">
                                <Building2 className="w-3.5 h-3.5" />
                                <span>{rec.customDomain}</span>
                              </span>
                            )}
                          </div>
                          {rec.notes && (
                            <p className="text-xs text-slate-600 pt-0.5">{rec.notes}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {(rec.status === "pending_payment" || rec.status === "trial") && (
                            <button
                              type="button"
                              onClick={() => handleApproveVietQr(rec)}
                              className="min-h-[36px] px-3 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{lang === "vi" ? "Duyệt & Cấp Key" : "Activate"}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRenewCustomer(rec, rec.cycle === "annual" ? 365 : 30)}
                            className="min-h-[36px] px-2.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>
                              {rec.cycle === "annual" ? "+1 năm" : "+1 tháng"}
                            </span>
                          </button>

                          <a
                            href={zaloHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => handleCopyWelcomeZalo(rec)}
                            className="min-h-[36px] px-2.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            {copiedId === rec.id ? (
                              <Copy className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <MessageCircle className="w-3.5 h-3.5 text-blue-600" />
                            )}
                            <span>
                              {copiedId === rec.id
                                ? lang === "vi"
                                  ? "Đã chép!"
                                  : "Copied!"
                                : "Zalo"}
                            </span>
                          </a>

                          <button
                            type="button"
                            onClick={() => handleToggleSuspend(rec)}
                            title={rec.status === "suspended" ? "Mở lại" : "Tạm khóa"}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-600 hover:text-amber-700 bg-white border border-slate-200 rounded-lg"
                          >
                            {rec.status === "suspended" ? (
                              <ShieldCheck className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Ban className="w-4 h-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteCustomer(rec)}
                            title="Xóa"
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-600 bg-white border border-slate-200 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 2: AGENCY / CTV PARTNERS */}
        {subTab === "partners" && (
          <div className="space-y-3">
            {partners.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl text-sm text-slate-500">
                {lang === "vi"
                  ? "Chưa có đăng ký Đại lý / CTV nào. Form đối tác trên Trang kinh doanh sẽ tự đồng bộ về đây."
                  : "No partner applications yet."}
              </div>
            ) : (
              partners.map((p) => {
                const digits = p.phone.replace(/[^0-9]/g, "");
                return (
                  <div
                    key={p.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-950">{p.name}</span>
                        <span
                          className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${
                            p.status === "approved"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          {p.status === "approved"
                            ? lang === "vi"
                              ? "Đã duyệt Đối tác"
                              : "Approved"
                            : lang === "vi"
                              ? "Chờ duyệt"
                              : "Pending"}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-mono">
                        <span>{p.phone}</span>
                        <span>{p.email}</span>
                        <span className="text-blue-700 font-semibold">Mã: {p.refCode}</span>
                        <span className="text-emerald-700 font-semibold">
                          Hoa hồng: {p.commissionPct}%
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {p.portfolioSize} · {p.referredCount} khách đã giới thiệu
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {p.status !== "approved" && (
                        <button
                          type="button"
                          onClick={() => {
                            setPartners((prev) =>
                              prev.map((item) =>
                                item.id === p.id ? { ...item, status: "approved" } : item,
                              ),
                            );
                            onNotify?.(`Đã duyệt Đối tác ${p.name} (${p.commissionPct}%).`);
                          }}
                          className="min-h-[36px] px-3 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{lang === "vi" ? "Duyệt Đối tác" : "Approve"}</span>
                        </button>
                      )}
                      <a
                        href={digits.length >= 9 ? `https://zalo.me/${digits}` : "https://zalo.me/"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[36px] px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg inline-flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-blue-600" />
                        <span>Zalo</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => setPartners((prev) => prev.filter((item) => item.id !== p.id))}
                        aria-label="Remove partner"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-600 bg-white border border-slate-200 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Add Manual SaaS Customer Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-950">
                {lang === "vi" ? "Thêm khách hàng mua phần mềm SocialFlow" : "Add SaaS Customer"}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddCustomer} className="p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Họ tên khách *</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full min-h-[42px] px-3 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">SĐT / Zalo *</label>
                  <input
                    type="tel"
                    required
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="0909 123 456"
                    className="w-full min-h-[42px] px-3 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Thương hiệu / Công ty</label>
                  <input
                    type="text"
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                    placeholder="VD: Highland Craft"
                    className="w-full min-h-[42px] px-3 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Email Google đăng nhập</label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="khach@gmail.com"
                    className="w-full min-h-[42px] px-3 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Gói phần mềm</label>
                  <select
                    value={newPlanId}
                    onChange={(e) => setNewPlanId(e.target.value as SaaSPlanId)}
                    className="w-full min-h-[42px] px-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="starter">Starter (299k)</option>
                    <option value="pro">Pro Growth (699k)</option>
                    <option value="agency">Agency (1.990k)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Chu kỳ</label>
                  <select
                    value={newCycle}
                    onChange={(e) => setNewCycle(e.target.value as "monthly" | "annual")}
                    className="w-full min-h-[42px] px-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="annual">Năm (-20%)</option>
                    <option value="monthly">Tháng</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Trạng thái</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as SaaSCustomerStatus)}
                    className="w-full min-h-[42px] px-2.5 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="active">Đang hoạt động</option>
                    <option value="pending_payment">Chờ duyệt VietQR</option>
                    <option value="trial">Dùng thử 7 ngày</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Tên miền riêng (nếu White-Label)</label>
                  <input
                    type="text"
                    value={newDomain}
                    onChange={(e) => setNewDomain(e.target.value)}
                    placeholder="app.thuonghieu.vn"
                    className="w-full min-h-[42px] px-3 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-slate-700">Ghi chú bàn giao</label>
                  <input
                    type="text"
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Đã gửi tài liệu onboarding..."
                    className="w-full min-h-[42px] px-3 text-base sm:text-sm bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="min-h-[42px] px-4 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
                >
                  Lưu &amp; Cấp Bản Quyền
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
