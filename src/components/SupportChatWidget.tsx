import React, { useState } from "react";
import { Loader2, MessageCircle, Send, X } from "lucide-react";
import type { Language } from "../types/app";
import { aiPost } from "../utils/aiClient";

interface SupportChatWidgetProps {
  lang: Language;
  personaName: string;
}

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
}

export function SupportChatWidget({ lang, personaName }: SupportChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text:
        lang === "vi"
          ? "Chào bạn! Tôi là Trợ lý vận hành SocialFlow 24/7. Bạn cần tư vấn khung giờ kéo view chéo, cấu hình Anti-Ban hay ý tưởng video ngắn hôm nay?"
          : "Hello! I am your 24/7 SocialFlow Operations Assistant. Ask me about cross-fanpage schedules, anti-ban pacing, or short video hooks.",
    },
  ]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const updatedHistory: ChatMessage[] = [...messages, { role: "user", text: trimmed }];
    setMessages(updatedHistory);
    setInput("");
    setLoading(true);

    try {
      const response = await aiPost("/api/ai/chat", {
        message: trimmed,
        history: updatedHistory,
        personaName,
        language: lang,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Không thể kết nối trợ lý AI.");
      setMessages((prev) => [...prev, { role: "assistant", text: data.reply || "" }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text:
            err instanceof Error
              ? err.message
              : "Xin lỗi, kết nối tạm thời gián đoạn. Vui lòng thử lại.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-[76px] right-4 lg:bottom-5 lg:right-5 z-40">
      {open ? (
        <>
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] sm:hidden"
            onClick={() => setOpen(false)}
          />
          <div className="relative z-10 w-[calc(100vw-32px)] sm:w-[380px] h-[68vh] max-h-[500px] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">
                  {lang === "vi" ? "Trợ lý Hỗ trợ AI 24/7" : "24/7 AI Support Assistant"}
                </div>
                <div className="text-[11px] text-slate-300">
                  {lang === "vi" ? "Tư vấn vận hành & tối ưu kênh" : "Growth & operations guidance"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-slate-300 hover:text-white rounded-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] px-3.5 py-2.5 text-xs leading-relaxed rounded-2xl whitespace-pre-line ${
                      msg.role === "user"
                        ? "bg-blue-600 text-white"
                        : "bg-white border border-slate-200 text-slate-800"
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs text-slate-500 inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{lang === "vi" ? "Đang phân tích..." : "Thinking..."}</span>
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={handleSend}
              className="p-3 border-t border-slate-200 bg-white flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  lang === "vi" ? "Hỏi về kéo view, Anti-Ban, lịch đăng..." : "Ask anything..."
                }
                className="flex-1 min-h-[44px] px-3.5 text-base sm:text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={lang === "vi" ? "Mở Trợ lý AI 24/7" : "Open 24/7 AI Support"}
          className="h-12 w-12 sm:w-auto sm:h-11 sm:px-4 inline-flex items-center justify-center gap-2 text-xs font-medium text-white bg-slate-900/95 hover:bg-slate-800 rounded-full shadow-lg active:scale-[0.96] transition-all whitespace-nowrap ring-1 ring-white/15"
        >
          <MessageCircle className="w-5 h-5 sm:w-4 sm:h-4" />
          <span className="hidden sm:inline">
            {lang === "vi" ? "Trợ lý AI 24/7" : "24/7 AI Support"}
          </span>
        </button>
      )}
    </div>
  );
}
