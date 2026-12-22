import React, { useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Inbox,
  Plus,
  Send,
  Slash,
  Trash2,
  UserCheck,
} from "lucide-react";
import type { ContactLead, Language, PersonaProfile } from "../types/app";
import type { CatalogProduct } from "../utils/productCatalog";
import { formatVnd } from "../utils/productCatalog";

export interface QuickReplyMacro {
  id: string;
  shortcut: string; // e.g. "/gia-si"
  title: string;
  body: string;
}

interface InboxMessage {
  id: string;
  sender: "customer" | "agent";
  text: string;
  time: string;
}

interface InboxThread {
  id: string;
  customerName: string;
  phone: string;
  channel: "Facebook Fanpage" | "TikTok Comment" | "Instagram DM" | "Zalo OA";
  segment: "B2B Sỉ / Quán" | "Khách Lẻ" | "Quà Doanh Nghiệp";
  unread: boolean;
  resolved: boolean;
  contactId?: string;
  messages: InboxMessage[];
}

interface UnifiedInboxTabProps {
  lang: Language;
  contacts: ContactLead[];
  catalog: CatalogProduct[];
  persona: PersonaProfile;
  onUpdateContact: (id: string, patch: Partial<ContactLead>) => void;
  onFeedback: (msg: string) => void;
}

const MACROS_STORAGE_KEY = "socialflow_quick_reply_macros_v1";

const DEFAULT_MACROS: QuickReplyMacro[] = [
  {
    id: "m-gia-si",
    shortcut: "/gia-si",
    title: "Báo giá sỉ B2B cho chủ quán",
    body: "Chào {ten_khach}, {persona} gửi bạn chính sách giá sỉ B2B ROAR COFFEE® hiện hành:\n• ROAR Espresso Gold (pha máy): {gia_si_esp}/gói 500g\n• ROAR Robusta House (pha phin): {gia_si_phin}/gói 500g\n• Chiết khấu bậc thang thêm 5% từ 20 gói, 10% từ 50 gói & 15% từ 100 gói.\nBạn đang chạy máy pha hay pha phin để mình gửi đúng mẫu thử 500g ạ?",
  },
  {
    id: "m-mau-thu",
    shortcut: "/mau-thu",
    title: "Chính sách gửi mẫu thử 500g",
    body: "Chào {ten_khach}, bên ROAR COFFEE® hỗ trợ gửi mẫu thử 500g rang mộc mới trong 48h cho anh/chị chủ quán test trực tiếp tại quầy (hoàn 100% phí mẫu khi lên đơn từ 10kg).\n{ten_khach} cho {persona} xin địa chỉ quán & SĐT nhận mẫu để xưởng đóng gói gửi chiều nay nhé!",
  },
  {
    id: "m-oem",
    shortcut: "/chinh-sach-oem",
    title: "Gia công OEM & 27-SKU Nhân Xanh",
    body: "Chào {ten_khach}, ROAR COFFEE® nhận rang gia công OEM / Private Label theo hồ sơ nhiệt riêng từ 20kg/mẻ, sẵn Ma trận 27-SKU nhân xanh S14/S16/S18 (Natural, Honey, Washed).\nXem năng lực xưởng & đặt lịch test profile tại: https://www.roarcoffee.vn/?utm_source=inbox&utm_medium=macro_oem",
  },
  {
    id: "m-qua-tet",
    shortcut: "/qua-tet",
    title: "Hộp Quà Doanh Nghiệp ép kim logo",
    body: "Chào {ten_khach}, Hộp Quà ROAR Signature Reserve có giá lẻ {gia_qua}/hộp, giá doanh nghiệp từ 30 hộp chỉ còn {gia_si_qua}/hộp — hỗ trợ ép kim logo riêng, thiệp chúc & xuất hóa đơn VAT đầy đủ ạ.",
  },
  {
    id: "m-pha-phin",
    shortcut: "/pha-phin",
    title: "Công thức pha phin 25g chuẩn vị",
    body: "Chào {ten_khach}, để ly cà phê rang mộc ROAR đậm đà thơm lâu: dùng 25g bột pha phin, ủ 35ml nước sôi 92–95°C trong 45 giây rồi châm thêm 55ml nước.\nĐặt hàng rang mới trong tuần tại: https://www.roarcoffee.vn/?utm_source=inbox&utm_medium=macro_phin",
  },
];

function loadMacros(): QuickReplyMacro[] {
  if (typeof window === "undefined") return DEFAULT_MACROS;
  try {
    const raw = window.localStorage.getItem(MACROS_STORAGE_KEY);
    if (!raw) return DEFAULT_MACROS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as QuickReplyMacro[]) : DEFAULT_MACROS;
  } catch {
    return DEFAULT_MACROS;
  }
}

function saveMacros(items: QuickReplyMacro[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MACROS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export function UnifiedInboxTab({
  lang,
  contacts,
  catalog,
  persona,
  onUpdateContact,
  onFeedback,
}: UnifiedInboxTabProps) {
  const [threads, setThreads] = useState<InboxThread[]>(() => [
    {
      id: "th-1",
      customerName: contacts[0]?.fullName || "Nguyễn Hoàng Long",
      phone: contacts[0]?.phone || "0908445123",
      channel: "Facebook Fanpage",
      segment: "B2B Sỉ / Quán",
      unread: true,
      resolved: false,
      contactId: contacts[0]?.id,
      messages: [
        {
          id: "msg-1",
          sender: "customer",
          text: "Chào ROAR, quán mình ở Thủ Đức đang tiêu thụ khoảng 40kg/tháng dòng pha máy. Cho mình xin bảng giá sỉ & chính sách mẫu thử nhé!",
          time: "09:12",
        },
      ],
    },
    {
      id: "th-2",
      customerName: contacts[1]?.fullName || "Trần Minh Thư",
      phone: contacts[1]?.phone || "0912889456",
      channel: "Zalo OA",
      segment: "Quà Doanh Nghiệp",
      unread: true,
      resolved: false,
      contactId: contacts[1]?.id,
      messages: [
        {
          id: "msg-2",
          sender: "customer",
          text: "Bên công ty chị cần đặt 60 hộp quà cà phê in logo tặng đối tác cuối quý, gửi báo giá có VAT giúp chị nha.",
          time: "09:25",
        },
      ],
    },
    {
      id: "th-3",
      customerName: contacts[2]?.fullName || "Lê Gia Bảo",
      phone: contacts[2]?.phone || "0934556789",
      channel: "TikTok Comment",
      segment: "Khách Lẻ",
      unread: false,
      resolved: false,
      contactId: contacts[2]?.id,
      messages: [
        {
          id: "msg-3",
          sender: "customer",
          text: "Mới thấy clip rang mộc Cầu Đất cuốn quá, loại nào pha phin sữa đá đậm nhưng không gắt cổ vậy shop?",
          time: "08:50",
        },
      ],
    },
    {
      id: "th-4",
      customerName: contacts[3]?.fullName || "Phạm Quốc Khánh",
      phone: contacts[3]?.phone || "0977112233",
      channel: "Instagram DM",
      segment: "B2B Sỉ / Quán",
      unread: true,
      resolved: false,
      contactId: contacts[3]?.id,
      messages: [
        {
          id: "msg-4",
          sender: "customer",
          text: "Xưởng mình có nhận gia công OEM đóng túi riêng từ 20kg và cung cấp hạt nhân xanh S16/S18 Honey không bạn?",
          time: "08:30",
        },
      ],
    },
  ]);

  const [selectedThreadId, setSelectedThreadId] = useState<string>("th-1");
  const [filterMode, setFilterMode] = useState<"all" | "unread" | "b2b">("all");
  const [draft, setDraft] = useState("");
  const [macros, setMacros] = useState<QuickReplyMacro[]>(() => loadMacros());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAddMacro, setShowAddMacro] = useState(false);
  const [newShortcut, setNewShortcut] = useState("/khuyen-mai");
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");

  const activeThread = threads.find((t) => t.id === selectedThreadId) ?? threads[0] ?? null;

  const filteredThreads = useMemo(() => {
    return threads.filter((t) => {
      if (filterMode === "unread") return t.unread && !t.resolved;
      if (filterMode === "b2b") return t.segment !== "Khách Lẻ";
      return true;
    });
  }, [threads, filterMode]);

  const expandMacroText = (template: string, customerName: string): string => {
    const firstName = customerName.trim().split(/\s+/).slice(-1)[0] || "bạn";
    const esp = catalog.find((p) => p.sku.includes("ESP")) ?? catalog[0];
    const phin = catalog.find((p) => p.sku.includes("PHIN")) ?? catalog[1] ?? catalog[0];
    const gift = catalog.find((p) => p.category === "Quà Tặng") ?? catalog[0];

    return template
      .replace(/\{ten_khach\}/g, firstName)
      .replace(/\{persona\}/g, persona.name)
      .replace(/\{gia_si_esp\}/g, esp ? formatVnd(esp.wholesalePriceVnd) : "175.000đ")
      .replace(/\{gia_si_phin\}/g, phin ? formatVnd(phin.wholesalePriceVnd) : "135.000đ")
      .replace(/\{gia_qua\}/g, gift ? formatVnd(gift.retailPriceVnd) : "690.000đ")
      .replace(/\{gia_si_qua\}/g, gift ? formatVnd(gift.wholesalePriceVnd) : "520.000đ");
  };

  // Detect active slash command typing (e.g. "/gia")
  const slashQuery = useMemo(() => {
    const match = draft.match(/(?:^|\s)(\/[a-zA-Z0-9_-]*)$/);
    return match ? match[1].toLowerCase() : null;
  }, [draft]);

  const matchedSlashMacros = useMemo(() => {
    if (slashQuery === null) return [];
    return macros.filter(
      (m) =>
        m.shortcut.toLowerCase().includes(slashQuery) ||
        m.title.toLowerCase().includes(slashQuery.slice(1)),
    );
  }, [macros, slashQuery]);

  const handleInsertMacro = (macro: QuickReplyMacro) => {
    if (!activeThread) return;
    const expanded = expandMacroText(macro.body, activeThread.customerName);
    if (slashQuery !== null) {
      setDraft((prev) => prev.replace(/(?:^|\s)\/[a-zA-Z0-9_-]*$/, (m) => (m.startsWith(" ") ? ` ${expanded}` : expanded)));
    } else {
      setDraft((prev) => (prev.trim() ? `${prev.trim()}\n\n${expanded}` : expanded));
    }
  };

  const handleSendReply = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeThread || !draft.trim()) return;
    const nowTime = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    const outgoing: InboxMessage = {
      id: `msg-${Date.now()}`,
      sender: "agent",
      text: draft.trim(),
      time: nowTime,
    };

    setThreads((prev) =>
      prev.map((th) =>
        th.id === activeThread.id
          ? { ...th, unread: false, resolved: true, messages: [...th.messages, outgoing] }
          : th,
      ),
    );

    if (activeThread.contactId) {
      onUpdateContact(activeThread.contactId, {
        friendStatus: "nurturing",
        lastInteractionSummary: `[Hộp thư ${activeThread.channel}] Đã phản hồi: "${outgoing.text.slice(0, 120)}"`,
      });
    }

    setDraft("");
    onFeedback(
      lang === "vi"
        ? `Đã gửi phản hồi cho "${activeThread.customerName}" qua ${activeThread.channel} & cập nhật CRM.`
        : `Sent reply to "${activeThread.customerName}" via ${activeThread.channel}.`,
    );
  };

  const handleCopyMessage = async (msg: InboxMessage) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId((c) => (c === msg.id ? null : c)), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleAddCustomMacro = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShortcut.trim() || !newBody.trim()) return;
    const normalizedShortcut = newShortcut.trim().startsWith("/")
      ? newShortcut.trim().toLowerCase().replace(/\s+/g, "-")
      : `/${newShortcut.trim().toLowerCase().replace(/\s+/g, "-")}`;
    const created: QuickReplyMacro = {
      id: `m-${Date.now()}`,
      shortcut: normalizedShortcut,
      title: newTitle.trim() || normalizedShortcut,
      body: newBody.trim(),
    };
    const next = [created, ...macros];
    setMacros(next);
    saveMacros(next);
    setNewShortcut("/");
    setNewTitle("");
    setNewBody("");
    setShowAddMacro(false);
    onFeedback(
      lang === "vi"
        ? `Đã lưu phím tắt "${created.shortcut}" vào bộ trả lời nhanh.`
        : `Saved quick-reply macro "${created.shortcut}".`,
    );
  };

  const handleDeleteMacro = (id: string) => {
    const next = macros.filter((m) => m.id !== id);
    setMacros(next);
    saveMacros(next);
  };

  const unreadCount = threads.filter((t) => t.unread && !t.resolved).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Multi-channel Conversation List */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 inline-flex items-center gap-2">
                <Inbox className="w-4 h-4 text-blue-600" />
                <span>
                  {lang === "vi" ? "Hộp Thư Đa Kênh Tập Trung" : "Unified Multi-Channel Inbox"}
                </span>
              </h2>
              <span className="font-mono text-xs font-semibold text-blue-700">
                {unreadCount} {lang === "vi" ? "chưa trả lời" : "unread"}
              </span>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: "all", label: lang === "vi" ? "Tất cả" : "All" },
                  { id: "unread", label: lang === "vi" ? "Cần xử lý" : "Unread" },
                  { id: "b2b", label: lang === "vi" ? "Khách Sỉ / B2B" : "B2B" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterMode(f.id)}
                  className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors ${
                    filterMode === f.id
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
            {filteredThreads.map((th) => {
              const lastMsg = th.messages[th.messages.length - 1];
              const isActive = activeThread?.id === th.id;
              return (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => {
                    setSelectedThreadId(th.id);
                    setThreads((prev) =>
                      prev.map((item) => (item.id === th.id ? { ...item, unread: false } : item)),
                    );
                  }}
                  className={`w-full text-left p-3.5 transition-colors space-y-1.5 ${
                    isActive ? "bg-blue-50/80" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {th.customerName}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      {lastMsg?.time}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-medium text-blue-700">{th.channel}</span>
                    <span
                      className={`font-semibold ${
                        th.resolved
                          ? "text-emerald-700"
                          : th.segment === "B2B Sỉ / Quán"
                            ? "text-amber-700"
                            : "text-slate-500"
                      }`}
                    >
                      {th.resolved ? (lang === "vi" ? "Đã phản hồi" : "Replied") : th.segment}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {lastMsg?.text}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Active Conversation + Slash Macros Composer */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
          {activeThread ? (
            <>
              {/* Thread Header */}
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {activeThread.customerName}
                    </span>
                    <span className="font-mono text-xs text-slate-500">{activeThread.phone}</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {activeThread.channel} · {activeThread.segment}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddMacro((v) => !v)}
                    className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === "vi" ? "Thêm phím tắt /Macro" : "Add /Macro"}</span>
                  </button>
                  {activeThread.resolved && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{lang === "vi" ? "Đã đồng bộ CRM" : "CRM Synced"}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Optional Custom Macro Creator Drawer */}
              {showAddMacro && (
                <form
                  onSubmit={handleAddCustomMacro}
                  className="p-4 bg-amber-50/60 border-b border-amber-200 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-amber-950">
                    <span>
                      {lang === "vi"
                        ? "Tạo Phím Tắt Trả Lời Nhanh Mới (Hỗ trợ {ten_khach}, {persona}, {gia_si_esp})"
                        : "Create Custom Slash Macro"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAddMacro(false)}
                      className="text-amber-800 hover:underline"
                    >
                      {lang === "vi" ? "Đóng" : "Close"}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      value={newShortcut}
                      onChange={(e) => setNewShortcut(e.target.value)}
                      placeholder="/ten-phim-tat"
                      className="min-h-[38px] px-3 py-1.5 text-xs font-mono bg-white border border-amber-200 rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder={lang === "vi" ? "Mô tả ngắn..." : "Short label..."}
                      className="sm:col-span-2 min-h-[38px] px-3 py-1.5 text-xs bg-white border border-amber-200 rounded-lg"
                    />
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={newBody}
                    onChange={(e) => setNewBody(e.target.value)}
                    placeholder={
                      lang === "vi"
                        ? "VD: Chào {ten_khach}, bên {persona} đang có ưu đãi freeship đơn từ 2kg..."
                        : "Macro response body..."
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-amber-200 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="min-h-[36px] px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
                  >
                    {lang === "vi" ? "Lưu phím tắt /Macro" : "Save Macro"}
                  </button>
                </form>
              )}

              {/* Messages Stream */}
              <div className="flex-1 p-5 space-y-3.5 min-h-[240px] max-h-[340px] overflow-y-auto bg-slate-50/40">
                {activeThread.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.sender === "agent" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-line ${
                        msg.sender === "agent"
                          ? "bg-blue-600 text-white"
                          : "bg-white border border-slate-200 text-slate-800"
                      }`}
                    >
                      {msg.text}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400 px-1">
                      <span className="font-mono">{msg.time}</span>
                      {msg.sender === "agent" && (
                        <button
                          type="button"
                          onClick={() => void handleCopyMessage(msg)}
                          className="inline-flex items-center gap-1 text-slate-500 hover:text-blue-600"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedId === msg.id ? "Đã chép" : "Chép dán Fanpage/Zalo"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick-Reply Macro Bar */}
              <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                    <Slash className="w-3 h-3 text-blue-600" />
                    <span>
                      {lang === "vi"
                        ? "Gõ / hoặc bấm phím tắt chèn kịch bản chuẩn kho:"
                        : "Type / or click a quick-reply macro:"}
                    </span>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {macros.map((m) => (
                    <div
                      key={m.id}
                      className="inline-flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => handleInsertMacro(m)}
                        title={m.title}
                        className="px-2.5 py-1 text-xs font-mono font-semibold text-blue-700 hover:bg-blue-50 transition-colors"
                      >
                        {m.shortcut}
                      </button>
                      {!DEFAULT_MACROS.some((d) => d.id === m.id) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMacro(m.id)}
                          aria-label="Delete macro"
                          className="px-1.5 py-1 text-slate-400 hover:text-red-600 border-l border-slate-200"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Composer with Live Slash Command Autocomplete Popover */}
              <form
                onSubmit={handleSendReply}
                className="relative p-4 border-t border-slate-200 bg-white space-y-2.5"
              >
                {matchedSlashMacros.length > 0 && (
                  <div className="absolute bottom-full left-4 right-4 mb-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-20">
                    <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                      {lang === "vi"
                        ? "Chọn nhanh phím tắt /Macro (tự điền tên khách & giá kho)"
                        : "Select /Macro to expand"}
                    </div>
                    <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto">
                      {matchedSlashMacros.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleInsertMacro(m)}
                          className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center justify-between gap-3"
                        >
                          <span className="font-mono text-xs font-bold text-blue-700 shrink-0">
                            {m.shortcut}
                          </span>
                          <span className="text-xs text-slate-700 truncate flex-1">{m.title}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <textarea
                  rows={3}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && matchedSlashMacros.length > 0) {
                      e.preventDefault();
                      handleInsertMacro(matchedSlashMacros[0]);
                    }
                  }}
                  placeholder={
                    lang === "vi"
                      ? "Nhập tin nhắn hoặc gõ /gia-si, /mau-thu, /chinh-sach-oem, /qua-tet..."
                      : "Type a message or /gia-si, /mau-thu..."
                  }
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>
                      {lang === "vi"
                        ? `Giọng thương hiệu: ${persona.name}`
                        : `Brand Voice: ${persona.name}`}
                    </span>
                  </span>
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{lang === "vi" ? "Gửi & Đồng bộ CRM" : "Send & Log to CRM"}</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="p-10 text-center text-sm text-slate-500">
              {lang === "vi" ? "Chọn một hội thoại bên trái để phản hồi." : "Select a thread."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
