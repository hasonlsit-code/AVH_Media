"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { useUi } from "@/components/ui/Dialogs";
import { formatChatTime } from "@/lib/birthdays";
import { TalismanPaperImage } from "@/components/TalismanPaperImage";
import { SeerMessage } from "@/types";
import {
  Clock,
  Compass,
  Flame,
  ScrollText,
  Send,
  Settings,
  Sparkles,
  WandSparkles,
} from "lucide-react";

const SEER_STARTERS = [
  "Thầy xem giúp con công việc sắp tới có bước ngoặt gì không?",
  "Lòng con đang phân vân giữa hai hướng đi, xin thầy bắt mạch chỉ lối...",
  "Chuyện tài lộc và cơ hội của con dạo này sao cứ chững lại hả thầy?",
  "Xin thầy gieo ba đồng xu họa ra giấy dó cho con một lá xăm về tâm nguyện lúc này",
];

function getCountdownToVnMidnight(): string {
  const now = new Date();
  const vnMs = now.getTime() + 7 * 60 * 60 * 1000;
  const vnDate = new Date(vnMs);
  const nextMidnightUtc = Date.UTC(
    vnDate.getUTCFullYear(),
    vnDate.getUTCMonth(),
    vnDate.getUTCDate() + 1,
    0,
    0,
    0
  );
  const diffSec = Math.max(0, Math.floor((nextMidnightUtc - vnMs) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(
    s
  ).padStart(2, "0")}`;
}

function formatSeerBubbleText(raw: string): string {
  const t = (raw || "").trim();
  if (
    !t.startsWith("```") &&
    !t.startsWith("{") &&
    !/"reply"\s*:/.test(t)
  ) {
    return raw;
  }
  const cleaned = t
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const m =
    cleaned.match(
      /"reply"\s*:\s*"([\s\S]*?)"\s*,\s*"(?:drawScroll|talisman|waitLine)"/
    ) || cleaned.match(/"reply"\s*:\s*"([\s\S]*?)(?:"\s*\}|"\s*$|$)/);
  if (m && m[1]) {
    return m[1]
      .replace(/\\n/g, "\n")
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, "\\")
      .trim();
  }
  return raw;
}

export function FortuneTellerChatView() {
  const { currentUser, setActiveTab } = useApp();
  const { toast } = useUi();

  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [maxDaily, setMaxDaily] = useState(9);
  const [remainingToday, setRemainingToday] = useState(9);
  const [messages, setMessages] = useState<SeerMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  // Hiệu ứng "Đợi thầy chút..." khi thầy đang gieo xu họa lá xăm ra giấy
  const [ritualWaitText, setRitualWaitText] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(getCountdownToVnMidnight());

  const endRef = useRef<HTMLDivElement | null>(null);

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch("/api/seer", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setConfigured(Boolean(data.configured));
      if (typeof data.maxDailyQuestions === "number") {
        setMaxDaily(data.maxDailyQuestions);
      }
      if (typeof data.remainingToday === "number") {
        setRemainingToday(data.remainingToday);
      }
      setMessages(data.messages || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown(getCountdownToVnMidnight());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending, ritualWaitText]);

  async function askMaster(rawText: string, requestScroll = false) {
    const content = rawText.trim();
    if (!content || sending) return;
    if (remainingToday <= 0) {
      toast(
        `Hôm nay bạn đã hỏi đủ ${maxDaily} câu (<10 câu/ngày). Quay lại sau 00:00 nhé!`,
        "error"
      );
      return;
    }

    const tempId = `tmp-seer-${Date.now()}`;
    const optimistic: SeerMessage = {
      id: tempId,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimistic]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/seer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content, requestScroll }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setInput(content);
        if (typeof data.remainingToday === "number") {
          setRemainingToday(data.remainingToday);
        }
        toast(data.error || "Thầy đang tĩnh tâm, thử hỏi lại sau nhé.", "error");
        return;
      }

      if (typeof data.remainingToday === "number") {
        setRemainingToday(data.remainingToday);
      }

      const userMsg: SeerMessage = data.userMessage;
      const botMsg: SeerMessage = data.assistantMessage;

      // Thay tin tạm bằng tin thật của người hỏi trước
      setMessages((prev) => [...prev.filter((m) => m.id !== tempId), userMsg]);

      // Nếu lượt này Thầy có gieo quẻ vẽ Lá Xăm Giấy Dó -> diễn hoạt cảnh "Đợi thầy chút..." ~2.2s rồi mới gửi ảnh lá xăm!
      if (botMsg.talisman) {
        setRitualWaitText(
          botMsg.waitLine ||
            "Khoan đã con... Đợi thầy thắp nén trầm, gieo ba đồng tiền cổ rồi họa lá xăm lên giấy dó cho con xem tận mắt..."
        );
        await new Promise((r) => setTimeout(r, 2200));
        setRitualWaitText(null);
      }

      setMessages((prev) => [...prev, botMsg]);
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setInput(content);
      setRitualWaitText(null);
      toast("Không thể kết nối tới Đạo Quán.", "error");
    } finally {
      setSending(false);
    }
  }

  const outOfQuota = remainingToday <= 0;

  return (
    <div className="max-w-4xl mx-auto space-y-3">
      {/* Thanh chuyển đổi nhanh 3 không gian Huyền học */}
      <div className="bg-white rounded-2xl border border-[#E4D5BE] p-1.5 grid grid-cols-3 gap-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab("oracle")}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-[#102848]/75 hover:bg-[#FBF6EC] hover:text-[#102848] text-[11px] sm:text-xs font-extrabold transition cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5 text-[#277D8A] shrink-0" />
          <span className="truncate">Đổ Đũa (1/ngày)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("tarot")}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-[#102848]/75 hover:bg-[#F5F3FF] hover:text-[#4C1D95] text-[11px] sm:text-xs font-extrabold transition cursor-pointer"
        >
          <WandSparkles className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
          <span className="truncate">Tarot (1 bài + 5 câu)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("seer")}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-gradient-to-r from-[#3A1C16] via-[#5E281E] to-[#1A2D42] text-[#FCECC9] text-[11px] sm:text-xs font-extrabold shadow-xs cursor-pointer"
        >
          <ScrollText className="w-3.5 h-3.5 text-[#F4D03F] shrink-0" />
          <span className="truncate">Thầy Bói (&lt;10 câu)</span>
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-[#E4D5BE] shadow-md overflow-hidden flex flex-col h-[calc(100dvh-212px)] lg:h-[calc(100vh-180px)] min-h-[500px]">
        {/* Header Đạo Quán Thầy Huyền Cơ */}
      <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-[#24120E] via-[#431E17] to-[#1A2D42] text-[#FCECC9] flex flex-wrap items-center justify-between gap-3 shrink-0 border-b border-[#C8963E]/35">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#F4D03F] to-[#B87A28] text-[#24120E] flex items-center justify-center shadow-md shrink-0 text-xl">
            ☯️
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-extrabold text-sm sm:text-base text-[#FFF7E2] truncate">
                Thầy Huyền Cơ • Vấn Đạo & Gieo Xăm
              </h2>
              <span className="hidden sm:inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#9E2A2B] text-[#FFE8B3] border border-[#F4D03F]/40">
                Thấu thị tâm ý
              </span>
            </div>
            <p className="text-[11px] text-[#EBD6B3]/80 truncate">
              Bắt mạch mong muốn sâu kín & họa lá xăm giấy dó ứng nghiệm
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 ${
              outOfQuota
                ? "bg-rose-950/60 border-rose-400/40 text-rose-200"
                : "bg-black/30 border-[#F4D03F]/40 text-[#F4D03F]"
            }`}
            title="Mỗi ngày chỉ được hỏi dưới 10 câu (tối đa 9 câu), reset sau 00:00"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>
              Còn {remainingToday}/{maxDaily} câu hôm nay
            </span>
          </div>

          {currentUser?.role === "admin" && !configured && (
            <button
              type="button"
              onClick={() => setActiveTab("admin")}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Cấu hình API Key AI"
            >
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Không gian trò chuyện */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-gradient-to-b from-[#FBF6EC] via-[#F7EFE0] to-[#F3E7D0] space-y-4">
        {loading ? (
          <div className="h-full flex items-center justify-center text-xs font-bold text-[#5C3A21]/65">
            Đang vén rèm bước vào Đạo Quán...
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-4 max-w-lg mx-auto">
            <div className="w-18 h-18 rounded-3xl bg-gradient-to-br from-[#3A1C16] to-[#8E241F] text-[#F4D03F] flex items-center justify-center shadow-lg border-2 border-[#C8963E]/60 mb-4 text-3xl">
              🏮
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold text-[#2B160E]">
              “Ngồi xuống dùng chén trà nóng đã, thí chủ...”
            </h3>
            <p className="text-xs sm:text-sm text-[#5C3A21]/85 mt-1.5 leading-relaxed">
              Mỗi ngày thầy chỉ nhận tối đa <b>{maxDaily} lời hỏi</b> (&lt;10
              câu) để giữ trọn linh khí. Đừng ngại nói điều con đang thực sự
              mong mỏi — khi tâm ý đã tỏ, thầy sẽ{" "}
              <b>gieo đồng xu họa lá xăm ra giấy dó</b> gửi tận tay con.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-2 w-full">
              {SEER_STARTERS.map((q, idx) => (
                <button
                  key={q}
                  type="button"
                  disabled={sending || outOfQuota}
                  onClick={() => askMaster(q, idx === 3)}
                  className="px-4 py-3 rounded-2xl bg-white/85 hover:bg-[#FFFDF7] border border-[#DFC9A6] hover:border-[#B87A28] text-left text-xs font-bold text-[#331B11] transition flex items-center justify-between gap-2 cursor-pointer shadow-2xs"
                >
                  <span>{q}</span>
                  {idx === 3 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#9E2A2B] text-[#FFE8B3] text-[10px] font-extrabold shrink-0">
                      Họa lá xăm
                    </span>
                  )}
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
                  className={`flex items-start gap-2.5 ${
                    isUser ? "flex-row-reverse" : ""
                  }`}
                >
                  {!isUser && (
                    <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#3A1C16] to-[#8E241F] text-[#F4D03F] border border-[#C8963E]/60 flex items-center justify-center shrink-0 shadow-xs text-base mt-0.5">
                      ☯️
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[76%] flex flex-col ${
                      isUser ? "items-end" : "items-start"
                    }`}
                  >
                    {/* Nếu tin nhắn cũ trong ngày có lưu câu dạo đầu lúc gieo xu */}
                    {!isUser && msg.waitLine && (
                      <div className="mb-1.5 px-3 py-1.5 rounded-xl bg-[#EFE0C2]/80 border border-[#D4B886] text-[11px] italic text-[#6B4423]">
                        🕯️ {msg.waitLine}
                      </div>
                    )}

                    <div
                      className={`px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words shadow-xs ${
                        isUser
                          ? "bg-[#2C1812] text-[#FFF8EA] rounded-tr-sm"
                          : "bg-[#FFFDF8] text-[#2A160E] border border-[#DFC9A6] rounded-tl-sm"
                      }`}
                    >
                      {isUser ? msg.content : formatSeerBubbleText(msg.content)}
                    </div>

                    {/* Ảnh Lá Xăm Giấy Dó được Thầy vẽ và gửi kèm */}
                    {!isUser && msg.talisman && (
                      <TalismanPaperImage
                        data={msg.talisman}
                        recipientName={currentUser?.fullName}
                        createdAt={msg.createdAt}
                      />
                    )}

                    <span className="text-[10px] text-[#6B4423]/55 mt-1 px-1">
                      {formatChatTime(msg.createdAt)}
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Hoạt cảnh "Đợi thầy chút..." gieo xu & hạ bút vẽ giấy xăm */}
            {ritualWaitText ? (
              <div className="flex items-start gap-2.5 animate-fade-in">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#3A1C16] to-[#8E241F] text-[#F4D03F] border border-[#C8963E] flex items-center justify-center shrink-0 animate-oracle-shake">
                  🪙
                </div>
                <div className="max-w-[82%] rounded-2xl rounded-tl-sm bg-[#FFF8E6] border-2 border-[#C8963E]/70 p-4 shadow-md space-y-2.5">
                  <p className="text-xs sm:text-sm font-bold italic text-[#4A2511]">
                    “{ritualWaitText}”
                  </p>
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#9E2A2B]">
                    <Sparkles className="w-4 h-4 text-[#C8963E] animate-spin" />
                    <span>
                      Thầy đang gieo 3 đồng xu cổ & họa quẻ ra giấy dó...
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              sending && (
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#3A1C16] to-[#8E241F] text-[#F4D03F] flex items-center justify-center shrink-0">
                    ☯️
                  </div>
                  <div className="px-4 py-3 rounded-2xl bg-white border border-[#DFC9A6] text-xs font-semibold text-[#6B4423] flex items-center gap-2">
                    <span>Thầy đang bấm đốt ngón tay suy ngẫm</span>
                    <span className="inline-flex gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#9E2A2B] animate-bounce [animation-delay:-0.2s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C8963E] animate-bounce [animation-delay:-0.1s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#9E2A2B] animate-bounce" />
                    </span>
                  </div>
                </div>
              )
            )}
          </>
        )}
        <div ref={endRef} />
      </div>

      {/* Khu vực nhập câu hỏi hoặc thông báo hết lượt trong ngày */}
      {outOfQuota ? (
        <div className="p-4 bg-[#24120E] text-[#FCECC9] border-t border-[#C8963E]/40 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold">
            🕯️ Hôm nay thí chủ đã hỏi trọn <b>{maxDaily}/{maxDaily} câu</b>{" "}
            (&lt;10 câu/ngày). Hãy tĩnh tâm chiêm nghiệm lời thầy dặn.
          </span>
          <span className="inline-flex items-center gap-1 font-extrabold text-[#F4D03F]">
            <Clock className="w-3.5 h-3.5" />
            Mở lại sau 00:00 ({countdown})
          </span>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            askMaster(input, false);
          }}
          className="p-3 sm:p-4 bg-[#FFFDF9] border-t border-[#E4D5BE] flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
            placeholder="Thổ lộ điều con đang trăn trở với Thầy Huyền Cơ..."
            className="flex-1 min-w-[180px] px-4 py-2.5 rounded-full bg-[#FBF6EC] border border-[#DFC9A6] focus:border-[#B87A28] focus:bg-white text-sm text-[#2B160E] placeholder:text-[#7A583B]/55 focus:outline-none disabled:opacity-60"
          />

          <button
            type="button"
            disabled={sending}
            onClick={() =>
              askMaster(
                input.trim() ||
                  "Xin thầy gieo ba đồng xu họa ra giấy dó cho con một lá xăm ứng với mong cầu hiện tại của con!",
                true
              )
            }
            title="Nhờ Thầy gieo quẻ & xuất ảnh Lá Xăm Giấy Dó ngay trong chat"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-[#FFF3D1] hover:bg-[#F4D03F] border border-[#C8963E] text-[#3A1C16] text-xs font-extrabold transition cursor-pointer disabled:opacity-45 shrink-0"
          >
            <ScrollText className="w-3.5 h-3.5 text-[#9E2A2B]" />
            <span>Xin lá xăm</span>
          </button>

          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="w-10 h-10 rounded-full bg-gradient-to-r from-[#8E241F] to-[#B85D19] hover:brightness-110 text-white flex items-center justify-center shadow-sm transition cursor-pointer disabled:opacity-45 shrink-0"
            title="Hỏi Thầy"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      )}
      </div>
    </div>
  );
}
