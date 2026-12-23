/**
 * SOCIVI V2.3.0-rc.1 — Contextual AI Copilot Drawer (MP27).
 * Accessible from every operational screen.
 * Uses honest local rule-based assistance by default (zero paid API auto-activation).
 * Never publishes live content autonomously.
 */
import React, { useState } from "react";
import { Bot, Send, X } from "lucide-react";
import type { SociviSubViewId } from "../../config/navigation";

interface CopilotMessage {
  role: "user" | "assistant";
  text: string;
  suggestedView?: SociviSubViewId;
  engineUsed?: string;
}

export function SociviAiCopilotDrawer({
  open,
  lang,
  workspaceId,
  activeView,
  onClose,
  onNavigate,
}: {
  open: boolean;
  lang: "vi" | "en";
  workspaceId: string;
  activeView: SociviSubViewId;
  onClose: () => void;
  onNavigate: (view: SociviSubViewId) => void;
}) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      role: "assistant",
      text:
        lang === "vi"
          ? "Xin chào! Tôi là SOCIVI Copilot (chế độ quy tắc nội bộ — không tự gọi API trả phí, không tự đăng LIVE). Hỏi tôi về nhập hàng loạt, lịch đăng hoặc tự động hóa."
          : "Hi! I am SOCIVI Copilot (local rule mode — no paid APIs invoked, never auto-publishes). Ask about bulk import, scheduling, or automations.",
      engineUsed: "local_rule_copilot",
    },
  ]);

  if (!open) return null;

  const send = async (promptText?: string) => {
    const q = (promptText ?? input).trim();
    if (!q || busy) return;
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/socivi/v23/copilot/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-workspace-id": workspaceId },
        body: JSON.stringify({ prompt: q, activeView, lang }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          reply: string;
          suggestedView?: SociviSubViewId;
          engineUsed?: string;
        };
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: data.reply, suggestedView: data.suggestedView, engineUsed: data.engineUsed },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: lang === "vi" ? "Không thể lấy phản hồi lúc này." : "Unable to respond right now." },
        ]);
      }
    } finally {
      setBusy(false);
    }
  };

  const quickPrompts =
    lang === "vi"
      ? ["Kiểm tra nhập hàng loạt", "Tình trạng lịch đăng", "Gợi ý workflow"]
      : ["Bulk import check", "Publishing queue status", "Automation templates"];

  return (
    <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col border-l border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-[#6366F1]" />
          <span className="text-sm font-semibold text-[#101C35]">SOCIVI Copilot</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          aria-label={lang === "vi" ? "Đóng Copilot" : "Close Copilot"}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`rounded-md px-3 py-2 text-xs leading-relaxed ${
              m.role === "user"
                ? "ml-6 bg-[#101C35] text-white"
                : "mr-4 border border-slate-200 bg-[#F8FAFC] text-[#101C35]"
            }`}
          >
            <div>{m.text}</div>
            {m.suggestedView && m.suggestedView !== activeView && (
              <button
                type="button"
                onClick={() => onNavigate(m.suggestedView!)}
                className="mt-2 font-medium text-[#6366F1] hover:underline"
              >
                {lang === "vi" ? `Mở ${m.suggestedView}` : `Open ${m.suggestedView}`}
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="border-t border-slate-200 p-3">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {quickPrompts.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => void send(p)}
              className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-50"
            >
              {p}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={lang === "vi" ? "Hỏi Copilot..." : "Ask Copilot..."}
            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-[#6366F1] focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="flex items-center justify-center rounded-md bg-[#101C35] px-3 py-2 text-white disabled:opacity-50"
            aria-label={lang === "vi" ? "Gửi" : "Send"}
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
