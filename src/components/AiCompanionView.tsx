"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { useUi } from "@/components/ui/Dialogs";
import { formatChatTime } from "@/lib/birthdays";
import {
  Bot,
  RotateCcw,
  Send,
  Settings,
  Sparkles,
} from "lucide-react";

interface AiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

const QUICK_STARTERS = [
  "Hôm nay mình hơi mệt, tâm sự chút nhé",
  "Gợi ý giúp mình trưa nay ăn gì ngon",
  "Giúp mình sắp xếp việc cần làm hôm nay",
  "Chỉnh giúp mình câu tin nhắn này cho lịch sự hơn",
];

export function AiCompanionView() {
  const { currentUser, setActiveTab } = useApp();
  const { confirm, toast } = useUi();

  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(false);
  const [assistantName, setAssistantName] = useState("An Viet Companion");
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/ai/chat", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setConfigured(Boolean(data.configured));
      if (data.assistantName) setAssistantName(data.assistantName);
      setMessages(data.messages || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  async function sendPrompt(rawText: string) {
    const content = rawText.trim();
    if (!content || sending || !configured) return;

    const tempId = `tmp-${Date.now()}`;
    const optimistic: AiMessage = {
      id: tempId,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimistic]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setInput(content);
        toast(data.error || "Trợ lý AI không phản hồi.", "error");
        return;
      }

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempId),
        data.userMessage,
        data.assistantMessage,
      ]);
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setInput(content);
      toast("Không thể kết nối tới Trợ lý AI.", "error");
    } finally {
      setSending(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await sendPrompt(input);
  }

  async function handleResetChat() {
    if (messages.length === 0) return;
    const ok = await confirm({
      title: "Bắt đầu cuộc trò chuyện mới?",
      message: "Lịch sử trò chuyện hiện tại với AI sẽ được xóa sạch.",
      confirmText: "Làm mới",
      tone: "danger",
    });
    if (!ok) return;

    const res = await fetch("/api/ai/chat", { method: "DELETE" });
    if (res.ok) {
      setMessages([]);
      toast("Đã bắt đầu cuộc trò chuyện mới!", "success");
    }
  }

  return (
    <div className="max-w-4xl mx-auto bg-white rounded-2xl border border-[#DFF0F1] shadow-sm overflow-hidden flex flex-col h-[calc(100dvh-148px)] lg:h-[calc(100vh-116px)] min-h-[480px]">
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#DFF0F1] bg-gradient-to-r from-[#102848] to-[#1D5B6D] text-white flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-[#F4D03F]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-extrabold text-sm sm:text-base truncate">
                {assistantName}
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#4DC0C4]/30 text-[#E6F7F8] shrink-0">
                AI Đồng hành
              </span>
            </div>
            <p className="text-[11px] text-white/75 truncate">
              Lắng nghe, tâm sự & hỗ trợ công việc hằng ngày
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {currentUser?.role === "admin" && (
            <button
              type="button"
              onClick={() => setActiveTab("admin")}
              title="Cấu hình API Key AI"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cấu hình</span>
            </button>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleResetChat}
              disabled={sending}
              title="Cuộc trò chuyện mới"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
          )}
        </div>
      </div>

      {/* Khu vực nội dung hội thoại */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-[#F6FBFB] space-y-3.5">
        {loading ? (
          <div className="h-full flex items-center justify-center text-xs font-semibold text-[#102848]/55">
            Đang kết nối {assistantName}...
          </div>
        ) : !configured ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 max-w-md mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-[#E6F7F8] text-[#36A6AA] flex items-center justify-center mb-3">
              <Bot className="w-8 h-8" />
            </div>
            <h3 className="text-base font-extrabold text-[#102848]">
              Trợ lý AI chưa được kích hoạt
            </h3>
            <p className="text-xs text-[#102848]/65 mt-1.5 leading-relaxed">
              Quản trị viên cần nhập API Key (Gemini hoặc OpenAI API) trong mục
              Quản trị để bắt đầu trò chuyện.
            </p>
            {currentUser?.role === "admin" && (
              <button
                type="button"
                onClick={() => setActiveTab("admin")}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold shadow-sm transition cursor-pointer"
              >
                <Settings className="w-4 h-4" />
                Đi tới Cấu hình AI
              </button>
            )}
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-6 max-w-lg mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#4DC0C4] to-[#102848] text-white flex items-center justify-center shadow-md mb-4">
              <Sparkles className="w-8 h-8 text-[#F4D03F]" />
            </div>
            <h3 className="text-lg font-extrabold text-[#102848]">
              Chào {currentUser?.fullName?.split(" ").slice(-1)[0] || "bạn"}! 👋
            </h3>
            <p className="text-xs sm:text-sm text-[#102848]/70 mt-1.5 leading-relaxed">
              Mình là <b>{assistantName}</b> — người bạn đồng hành cùng bạn mỗi
              ngày tại An Viet Media. Cần tâm sự, hỏi nhanh hay sắp xếp việc hôm
              nay cứ nhắn mình nhé!
            </p>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
              {QUICK_STARTERS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendPrompt(prompt)}
                  className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#E6F7F8] border border-[#DFF0F1] text-left text-xs font-semibold text-[#102848] transition cursor-pointer shadow-2xs"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2.5 ${
                    isUser ? "flex-row-reverse" : ""
                  }`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#4DC0C4] to-[#102848] text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Sparkles className="w-4 h-4 text-[#F4D03F]" />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] sm:max-w-[75%] flex flex-col ${
                      isUser ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words shadow-2xs ${
                        isUser
                          ? "bg-[#4DC0C4] text-white rounded-br-sm"
                          : "bg-white text-[#102848] border border-[#DFF0F1] rounded-bl-sm"
                      }`}
                    >
                      {msg.content}
                    </div>
                    <span className="text-[10px] text-[#102848]/45 mt-1 px-1">
                      {formatChatTime(msg.createdAt)}
                    </span>
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex items-end gap-2.5">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#4DC0C4] to-[#102848] text-white flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-[#F4D03F]" />
                </div>
                <div className="px-4 py-3 rounded-2xl rounded-bl-sm bg-white border border-[#DFF0F1] flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#4DC0C4] animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-2 h-2 rounded-full bg-[#4DC0C4] animate-bounce [animation-delay:-0.1s]" />
                  <span className="w-2 h-2 rounded-full bg-[#4DC0C4] animate-bounce" />
                </div>
              </div>
            )}
          </>
        )}
        <div ref={endRef} />
      </div>

      {/* Form nhập tin nhắn */}
      <form
        onSubmit={handleSubmit}
        className="p-3 sm:p-4 bg-white border-t border-[#DFF0F1] flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!configured || sending}
          placeholder={
            configured
              ? `Nhắn cho ${assistantName}...`
              : "Chờ Quản trị viên cấu hình API Key..."
          }
          className="flex-1 px-4 py-2.5 rounded-full bg-[#F4FAFA] border border-[#DFF0F1] focus:border-[#4DC0C4] focus:bg-white text-sm focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!configured || sending || !input.trim()}
          className="w-10 h-10 rounded-full bg-[#4DC0C4] hover:bg-[#36A6AA] text-white flex items-center justify-center shadow-sm transition cursor-pointer disabled:opacity-45 shrink-0"
          title="Gửi tin nhắn"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
