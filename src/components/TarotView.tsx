"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { useApp } from "@/context/AppContext";
import { useUi } from "@/components/ui/Dialogs";
import { formatChatTime } from "@/lib/birthdays";
import {
  TarotCardBack,
  TarotCardFront,
  TarotFlipCard3D,
} from "@/components/TarotCardVisual";
import { TarotDailySession, TarotDrawnCard } from "@/types";
import {
  Clock,
  Compass,
  Eye,
  History,
  MessageCircleQuestion,
  RefreshCw,
  ScrollText,
  Send,
  Shuffle,
  Sparkles,
  WandSparkles,
  X,
} from "lucide-react";

const TOPIC_SUGGESTIONS = [
  "Định hướng công việc & bước tiến dự án sắp tới của mình",
  "Chuyện tình cảm & mối quan hệ mình đang để tâm hiện tại",
  "Cơ hội tài chính, thu nhập & vận may trong giai đoạn này",
  "Hai hướng đi mình đang phân vân — đâu là lựa chọn sáng nhất?",
  "Thông điệp vũ trụ dành cho năng lượng nội tâm của mình lúc này",
];

const FOLLOWUP_SUGGESTIONS = [
  "Lá thứ 2 (Biến Số) đang nhắc mình cần tránh sai lầm cụ thể nào?",
  "Thời điểm hoặc dấu hiệu nào cho thấy kết quả ở Lá số 3 bắt đầu ứng nghiệm?",
  "Bước hành động thực tế nhất mình nên làm ngay trong tuần này là gì?",
];

const FAN_CARD_COUNT = 11;
const SLOT_TITLES = [
  "I • Căn Nguyên",
  "II • Biến Số",
  "III • Kết Cục",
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

export function TarotView() {
  const { currentUser, setActiveTab } = useApp();
  const { toast } = useUi();

  const [loading, setLoading] = useState(true);
  const [todaySession, setTodaySession] = useState<TarotDailySession | null>(
    null
  );
  const [history, setHistory] = useState<TarotDailySession[]>([]);
  const [countdown, setCountdown] = useState(getCountdownToVnMidnight());

  // Giai đoạn nghi thức tráo & trải bài: setup -> shuffling -> fan_pick -> revealing
  const [ritualStage, setRitualStage] = useState<
    "setup" | "shuffling" | "fan_pick" | "revealing"
  >("setup");
  const [topicInput, setTopicInput] = useState("");
  const [topicError, setTopicError] = useState(false);
  const [pickedFanSlots, setPickedFanSlots] = useState<number[]>([]);
  const [flippedCards, setFlippedCards] = useState<[boolean, boolean, boolean]>([
    true,
    true,
    true,
  ]);
  const [inspectCard, setInspectCard] = useState<TarotDrawnCard | null>(null);

  // Hỏi sâu 5 lần
  const [followupInput, setFollowupInput] = useState("");
  const [askingFollowup, setAskingFollowup] = useState(false);

  const shuffleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const topicInputRef = useRef<HTMLInputElement | null>(null);
  const followupEndRef = useRef<HTMLDivElement | null>(null);

  const loadTarotSession = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/tarot", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.todaySession) {
        setTodaySession(data.todaySession);
        setFlippedCards([true, true, true]);
      } else {
        setTodaySession(null);
      }
      setHistory(data.history || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTarotSession();
    return () => {
      if (shuffleTimerRef.current) clearTimeout(shuffleTimerRef.current);
    };
  }, [loadTarotSession]);

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown(getCountdownToVnMidnight());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  function handleStartShuffle(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const clean = topicInput.trim();
    if (!clean) {
      setTopicError(true);
      topicInputRef.current?.focus();
      toast(
        "Hãy nhập vấn đề bạn muốn hỏi bộ bài Tarot hôm nay trước khi tráo bài nhé!",
        "info"
      );
      return;
    }
    setTopicError(false);
    setPickedFanSlots([]);
    setRitualStage("shuffling");

    if (shuffleTimerRef.current) clearTimeout(shuffleTimerRef.current);
    shuffleTimerRef.current = setTimeout(() => {
      setRitualStage("fan_pick");
    }, 2250);
  }

  function skipToFanDeal() {
    if (shuffleTimerRef.current) clearTimeout(shuffleTimerRef.current);
    setRitualStage("fan_pick");
  }

  function reshuffleDeck() {
    setPickedFanSlots([]);
    setRitualStage("shuffling");
    if (shuffleTimerRef.current) clearTimeout(shuffleTimerRef.current);
    shuffleTimerRef.current = setTimeout(() => {
      setRitualStage("fan_pick");
    }, 1700);
  }

  const executeDrawApi = useCallback(
    async (finalSlots: number[]) => {
      setRitualStage("revealing");
      setFlippedCards([false, false, false]);

      try {
        const res = await fetch("/api/tarot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "draw",
            topic: topicInput.trim(),
            pickedSlots: finalSlots,
          }),
        });
        const data = await res.json();

        if (!res.ok) {
          if (data.todaySession) {
            setTodaySession(data.todaySession);
            setFlippedCards([true, true, true]);
          } else {
            setRitualStage("fan_pick");
            setPickedFanSlots([]);
          }
          toast(data.error || "Không thể rút bài lúc này.", "error");
          return;
        }

        setTodaySession(data.todaySession);
        setHistory((prev) => [
          data.todaySession,
          ...prev.filter((h) => h.id !== data.todaySession.id),
        ]);

        // Hiệu ứng lật mở 3D từng lá lần lượt (Lá 1 -> Lá 2 -> Lá 3)
        setTimeout(() => setFlippedCards([true, false, false]), 180);
        setTimeout(() => setFlippedCards([true, true, false]), 620);
        setTimeout(() => {
          setFlippedCards([true, true, true]);
          try {
            confetti({
              particleCount: 55,
              spread: 68,
              origin: { y: 0.52 },
              colors: ["#F4D03F", "#A78BFA", "#4DC0C4", "#FFFBEB"],
            });
          } catch {
            // Ignore
          }
        }, 1060);
      } catch {
        setRitualStage("fan_pick");
        setPickedFanSlots([]);
        toast("Kết nối gián đoạn, bạn hãy rút lại nhé.", "error");
      }
    },
    [topicInput, toast]
  );

  function handlePickFanCard(fanIdx: number) {
    if (ritualStage !== "fan_pick") return;
    if (pickedFanSlots.includes(fanIdx) || pickedFanSlots.length >= 3) return;

    const next = [...pickedFanSlots, fanIdx];
    setPickedFanSlots(next);

    if (next.length === 3) {
      setTimeout(() => {
        void executeDrawApi(next);
      }, 360);
    }
  }

  function handleAutoPickRemaining() {
    if (ritualStage !== "fan_pick") return;
    const available = Array.from({ length: FAN_CARD_COUNT }, (_, i) => i).filter(
      (i) => !pickedFanSlots.includes(i)
    );
    const next = [...pickedFanSlots];
    while (next.length < 3 && available.length > 0) {
      const pickPos = Math.floor(Math.random() * available.length);
      next.push(available[pickPos]);
      available.splice(pickPos, 1);
    }
    setPickedFanSlots(next);
    setTimeout(() => {
      void executeDrawApi(next);
    }, 340);
  }

  async function handleAskFollowup(rawQ: string) {
    const q = rawQ.trim();
    if (!q || askingFollowup || !todaySession) return;
    if (todaySession.followupCount >= todaySession.maxFollowups) return;

    setAskingFollowup(true);
    try {
      const res = await fetch("/api/tarot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "followup",
          question: q,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Không thể gửi câu hỏi đào sâu.", "error");
        return;
      }

      setFollowupInput("");
      setTodaySession((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          followupCount: data.followupCount,
          followups: [...prev.followups, data.followupItem],
        };
      });
      setTimeout(() => {
        followupEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 80);
    } catch {
      toast("Không thể kết nối tới Tarot Reader.", "error");
    } finally {
      setAskingFollowup(false);
    }
  }

  const remainingFollowups = todaySession
    ? Math.max(0, todaySession.maxFollowups - todaySession.followupCount)
    : 5;

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Thanh chuyển đổi nhanh 3 không gian Huyền học */}
      <div className="bg-white rounded-2xl border border-[#DFF0F1] p-1.5 grid grid-cols-3 gap-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab("oracle")}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl text-[#102848]/75 hover:bg-[#F4FAFA] hover:text-[#102848] text-[11px] sm:text-xs font-extrabold transition cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5 text-[#277D8A] shrink-0" />
          <span className="truncate">Đổ Đũa (1/ngày)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("tarot")}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl bg-gradient-to-r from-[#191339] via-[#2F1F63] to-[#4C2882] text-[#FEF08A] text-[11px] sm:text-xs font-extrabold shadow-xs cursor-pointer"
        >
          <WandSparkles className="w-3.5 h-3.5 text-[#F4D03F] shrink-0" />
          <span className="truncate">Tarot (1 bài + 5 câu)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("seer")}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl text-[#102848]/75 hover:bg-[#F4FAFA] hover:text-[#102848] text-[11px] sm:text-xs font-extrabold transition cursor-pointer"
        >
          <ScrollText className="w-3.5 h-3.5 text-[#B87A28] shrink-0" />
          <span className="truncate">Thầy Bói (&lt;10 câu)</span>
        </button>
      </div>

      {/* Header Banner Tarot Sanctuary */}
      <div className="bg-gradient-to-r from-[#110E2A] via-[#241A4E] to-[#3B2163] text-white rounded-3xl p-5 sm:p-6 shadow-md relative overflow-hidden border border-[#F4D03F]/25">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-12 w-52 h-52 rounded-full bg-[#A78BFA]/20 blur-2xl"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FDE68A] via-[#F4D03F] to-[#C084FC] text-[#140E2E] flex items-center justify-center shadow-lg shrink-0">
              <WandSparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#FEF08A]">
                <Sparkles className="w-3.5 h-3.5" />
                22 Lá Ẩn Chính Major Arcana • Trải Bài 3 Lá
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold mt-0.5">
                Trải Bài Tarot • {currentUser?.fullName}
              </h2>
              <p className="text-xs text-purple-100/80 mt-0.5">
                Mỗi ngày 1 lần trải bài duy nhất & hỏi đào sâu tối đa 5 câu vào
                vấn đề của bạn
              </p>
            </div>
          </div>

          <div className="px-3.5 py-1.5 rounded-full bg-black/30 border border-[#F4D03F]/30 text-xs font-bold text-purple-100">
            Trải bài mới sau:{" "}
            <span className="text-[#FEF08A] font-extrabold">{countdown}</span>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-[#13102B] text-purple-100 rounded-3xl border border-[#F4D03F]/25 p-12 text-center space-y-3 shadow-md">
          <RefreshCw className="w-6 h-6 text-[#F4D03F] animate-spin mx-auto" />
          <p className="text-xs font-bold text-purple-200/80">
            Đang trải thảm nhung & đánh thức bộ bài Tarot...
          </p>
        </div>
      ) : !todaySession ? (
        /* ==================== BÀN NHUNG TRÁO BÀI & TRẢI CÁNH QUẠT RÚT 3 LÁ ==================== */
        <div className="rounded-3xl overflow-hidden border-2 border-[#D4AF37]/40 bg-gradient-to-b from-[#0E0C24] via-[#1A143B] to-[#111730] text-white shadow-xl relative">
          {/* Vòng tròn thiên văn xoay chậm dưới nền bàn nhung */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-15 overflow-hidden"
          >
            <svg
              viewBox="0 0 400 400"
              className="w-[460px] h-[460px] animate-astrolabe-slow"
            >
              <circle
                cx="200"
                cy="200"
                r="175"
                fill="none"
                stroke="#F4D03F"
                strokeWidth="1.2"
                strokeDasharray="6 6"
              />
              <circle
                cx="200"
                cy="200"
                r="135"
                fill="none"
                stroke="#F4D03F"
                strokeWidth="1"
              />
              <polygon
                points="200,35 242,158 365,200 242,242 200,365 158,242 35,200 158,158"
                fill="none"
                stroke="#F4D03F"
                strokeWidth="0.9"
              />
            </svg>
          </div>

          {ritualStage === "setup" && (
            <form
              onSubmit={handleStartShuffle}
              className="relative z-10 p-6 sm:p-8 space-y-6"
            >
              {/* Bộ bài xếp chồng ở trung tâm */}
              <div className="flex flex-col items-center text-center space-y-4 pt-2">
                <div className="relative w-32 h-50 sm:w-36 sm:h-56 animate-float-slow">
                  <div className="absolute inset-0 translate-x-2.5 translate-y-2 rotate-6 opacity-60">
                    <TarotCardBack />
                  </div>
                  <div className="absolute inset-0 -translate-x-2.5 translate-y-1.5 -rotate-6 opacity-75">
                    <TarotCardBack />
                  </div>
                  <div className="relative w-full h-full">
                    <TarotCardBack glow />
                  </div>
                </div>

                <div className="max-w-lg space-y-1">
                  <h3 className="text-lg sm:text-xl font-extrabold text-[#FFF9DB]">
                    Đặt tâm ý của bạn vào bộ bài hôm nay
                  </h3>
                  <p className="text-xs text-purple-200/80 leading-relaxed">
                    Hãy nhập rõ vấn đề bạn muốn soi chiếu. Bạn sẽ tự tay tráo
                    bài, rút 3 lá trên bàn nhung và được hỏi sâu thêm tới{" "}
                    <b className="text-[#FEF08A]">5 câu hỏi</b> xoay quanh kết
                    quả đó.
                  </p>
                </div>
              </div>

              {/* Ô nhập vấn đề muốn xem Tarot */}
              <div className="max-w-2xl mx-auto space-y-3">
                <input
                  ref={topicInputRef}
                  type="text"
                  value={topicInput}
                  onChange={(e) => {
                    setTopicInput(e.target.value);
                    if (topicError && e.target.value.trim()) {
                      setTopicError(false);
                    }
                  }}
                  placeholder="Nhập vấn đề bạn muốn xem Tarot hôm nay (VD: Công việc, tình cảm, tài chính, lựa chọn sắp tới...)"
                  className={`w-full px-4 py-3.5 rounded-2xl bg-white/10 backdrop-blur-md border-2 text-sm text-white placeholder:text-purple-200/45 focus:outline-none focus:bg-white/15 transition ${
                    topicError
                      ? "border-rose-400 ring-2 ring-rose-400/30"
                      : "border-[#D4AF37]/45 focus:border-[#F4D03F]"
                  }`}
                />

                <div className="flex flex-wrap gap-1.5 justify-center">
                  {TOPIC_SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setTopicInput(s);
                        setTopicError(false);
                      }}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                        topicInput === s
                          ? "bg-[#F4D03F] text-[#140E2E] border-[#F4D03F] font-extrabold"
                          : "bg-white/8 hover:bg-white/15 text-purple-100/85 border-white/15"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-center pt-1">
                <button
                  type="submit"
                  className="btn-water-shimmer h-11 px-7 rounded-full bg-gradient-to-r from-[#D4AF37] via-[#F4D03F] to-[#E59838] text-[#150E2E] text-xs sm:text-sm font-black shadow-[0_8px_28px_rgba(244,208,63,0.38)] inline-flex items-center gap-2 transition transform hover:scale-[1.02] active:scale-95 cursor-pointer"
                >
                  <Shuffle className="w-4 h-4" />
                  <span>Tráo Bộ Bài Tarot Ngay</span>
                </button>
              </div>
            </form>
          )}

          {ritualStage === "shuffling" && (
            /* ==================== HOẠT CẢNH TRÁO BÀI ĐA LỚP ĐẸP MẮT ==================== */
            <div className="relative z-10 p-8 sm:p-12 flex flex-col items-center justify-center min-h-[430px] text-center space-y-7">
              <div className="relative w-36 h-56 flex items-center justify-center">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={`L-${i}`}
                    style={{ animationDelay: `${i * 75}ms`, zIndex: 10 - i }}
                    className="absolute inset-0 animate-tarot-riffle-left"
                  >
                    <TarotCardBack glow={i === 0} />
                  </div>
                ))}
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={`R-${i}`}
                    style={{ animationDelay: `${i * 75 + 40}ms`, zIndex: 9 - i }}
                    className="absolute inset-0 animate-tarot-riffle-right"
                  >
                    <TarotCardBack />
                  </div>
                ))}
              </div>

              <div className="space-y-2 max-w-md">
                <div className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-[#FEF08A]">
                  <Sparkles className="w-4 h-4 animate-spin" />
                  <span>Đang tráo 22 lá Ẩn Chính...</span>
                </div>
                <p className="text-xs sm:text-sm text-purple-100/85 italic">
                  “{topicInput}”
                </p>
              </div>

              <button
                type="button"
                onClick={skipToFanDeal}
                className="px-4 py-1.5 rounded-full bg-white/12 hover:bg-white/22 border border-white/20 text-xs font-bold text-[#FEF08A] transition cursor-pointer"
              >
                Dừng tráo & Trải bài ra bàn →
              </button>
            </div>
          )}

          {(ritualStage === "fan_pick" || ritualStage === "revealing") && (
            /* ==================== BÀN TRẢI BÀI HÌNH CÁNH QUẠT & 3 Ô RÚT BÀI ==================== */
            <div className="relative z-10 p-5 sm:p-7 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FEF08A]">
                    {ritualStage === "revealing"
                      ? "✨ Đang kết nối & lật mở 3 lá bài của bạn..."
                      : `🃏 Hãy chạm chọn ${
                          3 - pickedFanSlots.length
                        } lá bài thu hút trực giác nhất (${
                          pickedFanSlots.length
                        }/3)`}
                  </span>
                  <p className="text-xs text-purple-200/80 truncate max-w-xl mt-0.5">
                    Chủ đề: “{topicInput}”
                  </p>
                </div>

                {ritualStage === "fan_pick" && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={reshuffleDeck}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-purple-100 transition cursor-pointer"
                    >
                      <Shuffle className="w-3 h-3" />
                      Tráo lại
                    </button>
                    <button
                      type="button"
                      onClick={handleAutoPickRemaining}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F4D03F] hover:brightness-105 text-[#140E2E] text-[11px] font-extrabold transition cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Rút nhanh 3 lá
                    </button>
                  </div>
                )}
              </div>

              {/* Cánh quạt 11 lá bài úp trên mặt bàn nhung */}
              <div className="relative h-52 sm:h-60 flex items-center justify-center pt-4 pb-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div className="flex items-center justify-center -space-x-7 sm:-space-x-6 px-8">
                  {Array.from({ length: FAN_CARD_COUNT }, (_, idx) => {
                    const mid = (FAN_CARD_COUNT - 1) / 2;
                    const offset = idx - mid;
                    const rotDeg = offset * 4.8;
                    const arcY = Math.abs(offset) * Math.abs(offset) * 1.45;
                    const isPicked = pickedFanSlots.includes(idx);

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={
                          isPicked ||
                          pickedFanSlots.length >= 3 ||
                          ritualStage === "revealing"
                        }
                        onClick={() => handlePickFanCard(idx)}
                        style={
                          {
                            "--fan-rot": `${rotDeg}deg`,
                            "--fan-y": `${arcY}px`,
                            animationDelay: `${idx * 42}ms`,
                            zIndex: idx + 1,
                          } as React.CSSProperties
                        }
                        className={`animate-tarot-deal relative w-22 h-36 sm:w-26 sm:h-42 shrink-0 transition-all duration-300 ${
                          isPicked
                            ? "opacity-15 scale-90 pointer-events-none"
                            : "cursor-pointer hover:-translate-y-6 hover:scale-110 hover:!z-30"
                        }`}
                        title={`Rút lá bài #${idx + 1}`}
                      >
                        <TarotCardBack />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3 Khung Đặt Bài Thiêng (Căn Nguyên - Biến Số - Kết Cục) */}
              <div className="grid grid-cols-3 gap-3 max-w-xl mx-auto pt-1">
                {SLOT_TITLES.map((slotLabel, sIdx) => {
                  const filled = pickedFanSlots.length > sIdx;
                  return (
                    <div
                      key={slotLabel}
                      className="flex flex-col items-center gap-2"
                    >
                      <span className="text-[10.5px] sm:text-xs font-extrabold text-[#FEF08A]/90 text-center">
                        {slotLabel}
                      </span>
                      <div
                        className={`w-24 h-38 sm:w-28 sm:h-44 rounded-2xl border-2 transition-all duration-300 flex items-center justify-center ${
                          filled
                            ? "border-[#F4D03F] shadow-[0_0_24px_rgba(244,208,63,0.35)] scale-100"
                            : "border-dashed border-[#D4AF37]/35 bg-white/5"
                        }`}
                      >
                        {filled ? (
                          <div
                            className={`w-full h-full animate-[popIn_240ms_ease-out] ${
                              ritualStage === "revealing" ? "animate-pulse" : ""
                            }`}
                          >
                            <TarotCardBack glow />
                          </div>
                        ) : (
                          <span className="text-[11px] font-bold text-purple-200/40">
                            Lá {sIdx + 1}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ==================== KẾT QUẢ TRẢI BÀI 3 LÁ 3D & KHUNG HỎI SÂU 5 LẦN ==================== */
        <div className="space-y-5">
          {/* Bàn Trải 3 Lá Đã Lật Mở 3D */}
          <div className="rounded-3xl overflow-hidden border-2 border-[#D4AF37]/55 bg-gradient-to-b from-[#110E2A] via-[#1D1642] to-[#131933] text-white shadow-xl p-5 sm:p-7 space-y-6">
            <div className="text-center space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/10 border border-[#F4D03F]/35 text-xs text-[#FFF7D6]">
                <span>
                  🔮 Vấn đề trải bài: <b>{todaySession.topic}</b>
                </span>
              </span>
              <p className="text-[11px] text-purple-200/70">
                Chạm vào từng lá bài để phóng to xem chi tiết biểu tượng & từ
                khóa
              </p>
            </div>

            {/* 3 Lá Bài Lật 3D */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 place-items-center">
              {todaySession.cards.map((card, idx) => (
                <div
                  key={card.positionKey}
                  className="flex flex-col items-center gap-2.5 w-full max-w-[210px]"
                >
                  <span className="px-3 py-1 rounded-full bg-black/35 border border-[#F4D03F]/35 text-[11px] font-extrabold text-[#FEF08A]">
                    {card.positionLabel}
                  </span>

                  <TarotFlipCard3D
                    card={card}
                    flipped={flippedCards[idx]}
                    onClick={() => setInspectCard(card)}
                    className="w-40 h-64 sm:w-44 sm:h-70"
                  />

                  <div className="flex flex-wrap items-center justify-center gap-1 mt-0.5">
                    {card.keywords.slice(0, 2).map((kw) => (
                      <span
                        key={kw}
                        className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-semibold text-purple-100"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Thanh thông điệp năng lượng cốt lõi */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="rounded-2xl bg-white/8 border border-white/15 px-4 py-3 flex items-center gap-3">
                <Sparkles className="w-5 h-5 text-[#F4D03F] shrink-0" />
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-purple-200/65 font-bold">
                    Tần số chủ đạo hôm nay
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-[#FEF08A]">
                    {todaySession.reading.energyKeyword}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-white/8 border border-white/15 px-4 py-3 flex items-center gap-3">
                <Eye className="w-5 h-5 text-[#67E8F9] shrink-0" />
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-purple-200/65 font-bold">
                    Nguyên tố dẫn lối
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-white">
                    {todaySession.reading.luckyElement}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Luận Giải Chi Tiết Từng Lá & Tổng Kết */}
          <div className="bento-card rounded-3xl p-5 sm:p-7 space-y-4">
            <h3 className="text-sm sm:text-base font-extrabold text-[#102848] flex items-center gap-2">
              <WandSparkles className="w-4.5 h-4.5 text-[#6D28D9]" />
              <span>Giải mã chi tiết 3 lá bài của bạn</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {todaySession.cards.map((c) => (
                <div
                  key={c.positionKey}
                  className="rounded-2xl bg-[#F8FAFC] border border-[#E2ECF0] p-4 space-y-2 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6D28D9]">
                        {c.positionLabel}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold ${
                          c.isReversed
                            ? "bg-rose-100 text-rose-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {c.isReversed ? "Lá Ngược" : "Lá Xuôi"}
                      </span>
                    </div>

                    <div className="text-sm font-black text-[#102848]">
                      {c.roman} • {c.nameEn}
                      <span className="block text-xs font-bold text-[#36A6AA]">
                        {c.nameVi}
                      </span>
                    </div>

                    <p className="text-xs text-[#102848]/85 leading-relaxed pt-1">
                      {c.cardInterpretation}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Đúc kết toàn cục & Lời khuyên hành động */}
            <div className="rounded-2xl bg-gradient-to-br from-[#F5F3FF] via-[#FAF8FF] to-[#FFFBEB] border border-[#DDD6FE] p-4 sm:p-5 space-y-2.5">
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#5B21B6]">
                ✨ Tổng kết mạch trải bài & Lời khuyên cốt lõi
              </div>
              <p className="text-xs sm:text-sm text-[#102848]/90 leading-relaxed">
                {todaySession.reading.overview}
              </p>
              <div className="pt-2 border-t border-[#E9D5FF]/70 text-xs sm:text-sm font-bold text-[#1E1B4B]">
                💡 Hướng hành động: {todaySession.reading.deepAdvice}
              </div>
            </div>
          </div>

          {/* ==================== KHUNG HỎI SÂU VÀO VẤN ĐỀ (TỐI ĐA 5 LẦN / NGÀY) ==================== */}
          <div className="bento-card rounded-3xl overflow-hidden border border-[#DDD6FE]">
            <div className="px-5 py-4 bg-gradient-to-r from-[#1A1338] via-[#2D1F5E] to-[#1E3A5F] text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <MessageCircleQuestion className="w-5 h-5 text-[#F4D03F]" />
                <div>
                  <h3 className="text-sm font-extrabold">
                    Hỏi Sâu Thêm Về Trải Bài Này
                  </h3>
                  <p className="text-[11px] text-purple-200/80">
                    Tarot Reader đối chiếu trực tiếp 3 lá đã mở để giải đáp sâu
                    khúc mắc của bạn
                  </p>
                </div>
              </div>

              <span
                className={`px-3 py-1 rounded-full text-xs font-extrabold border ${
                  remainingFollowups > 0
                    ? "bg-black/30 border-[#F4D03F]/45 text-[#FEF08A]"
                    : "bg-rose-950/70 border-rose-400/40 text-rose-200"
                }`}
              >
                Còn {remainingFollowups}/{todaySession.maxFollowups} câu hỏi sâu
              </span>
            </div>

            <div className="p-5 space-y-4 bg-[#FAF9FE]">
              {/* Gợi ý câu hỏi đào sâu khi chưa hết lượt */}
              {remainingFollowups > 0 && todaySession.followups.length === 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-[#102848]/55">
                    Gợi ý câu hỏi đào sâu vào 3 lá bài trên bàn:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {FOLLOWUP_SUGGESTIONS.map((sq) => (
                      <button
                        key={sq}
                        type="button"
                        disabled={askingFollowup}
                        onClick={() => handleAskFollowup(sq)}
                        className="px-3 py-1.5 rounded-full bg-white hover:bg-[#F3E8FF] border border-[#E2D9F3] text-left text-xs font-semibold text-[#2E1065] transition cursor-pointer shadow-2xs"
                      >
                        {sq}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Danh sách các câu hỏi sâu đã hỏi (1..5) */}
              {todaySession.followups.length > 0 && (
                <div className="space-y-3">
                  {todaySession.followups.map((item, idx) => (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-white border border-[#E9E3F8] p-4 space-y-2.5 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs sm:text-sm font-extrabold text-[#1E1B4B]">
                          <span className="inline-block px-2 py-0.5 rounded-full bg-[#EDE9FE] text-[#5B21B6] text-[10px] mr-2">
                            Câu {idx + 1}/{todaySession.maxFollowups}
                          </span>
                          {item.question}
                        </div>
                        <span className="text-[10px] text-[#102848]/45 shrink-0">
                          {formatChatTime(item.createdAt)}
                        </span>
                      </div>

                      <div className="pl-3 border-l-2 border-[#C084FC] text-xs sm:text-sm text-[#102848]/88 leading-relaxed whitespace-pre-line">
                        {item.answer}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {askingFollowup && (
                <div className="rounded-2xl bg-white border border-[#E9E3F8] p-4 flex items-center gap-2.5 text-xs font-bold text-[#5B21B6]">
                  <Sparkles className="w-4 h-4 animate-spin text-[#9333EA]" />
                  <span>
                    Reader đang soi chiếu lại liên kết giữa 3 lá bài để trả lời
                    sâu cho bạn...
                  </span>
                </div>
              )}

              <div ref={followupEndRef} />

              {/* Ô nhập hoặc thông báo hết 5 lượt hỏi sâu */}
              {remainingFollowups <= 0 ? (
                <div className="rounded-2xl bg-[#1A1338] text-purple-100 p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>
                    🕯️ Bạn đã hỏi trọn{" "}
                    <b>
                      {todaySession.maxFollowups}/{todaySession.maxFollowups}{" "}
                      lượt đào sâu
                    </b>{" "}
                    cho trải bài hôm nay. Hãy tĩnh tâm đón nhận thông điệp!
                  </span>
                  <span className="inline-flex items-center gap-1 font-extrabold text-[#FEF08A]">
                    <Clock className="w-3.5 h-3.5" />
                    Mở trải bài mới sau {countdown}
                  </span>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleAskFollowup(followupInput);
                  }}
                  className="flex items-center gap-2 pt-1"
                >
                  <input
                    type="text"
                    value={followupInput}
                    disabled={askingFollowup}
                    onChange={(e) => setFollowupInput(e.target.value)}
                    placeholder={`Hỏi sâu thêm về "${todaySession.topic}" (${remainingFollowups} lượt còn lại)...`}
                    className="flex-1 px-4 py-2.5 rounded-full bg-white border border-[#D8CEF0] focus:border-[#7C3AED] text-xs sm:text-sm text-[#102848] focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={askingFollowup || !followupInput.trim()}
                    className="h-10 px-4 rounded-full bg-gradient-to-r from-[#4C1D95] to-[#7C3AED] hover:brightness-110 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-45 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Hỏi sâu</span>
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Lịch sử các trải bài những ngày trước */}
          {history.length > 1 && (
            <div className="bento-card rounded-3xl p-5 space-y-3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#102848]/65 flex items-center gap-1.5">
                <History className="w-4 h-4 text-[#7C3AED]" />
                <span>Nhật ký trải bài Tarot gần đây</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {history.slice(1).map((h) => (
                  <div
                    key={h.id}
                    className="p-3.5 rounded-2xl bg-[#FAF9FE] border border-[#E9E3F8] space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#6D28D9]">
                      <span>Ngày {h.sessionDate}</span>
                      <span>Đã hỏi sâu {h.followupCount}/5</span>
                    </div>
                    <div className="text-xs font-extrabold text-[#102848] truncate">
                      {h.topic}
                    </div>
                    <div className="text-[11px] text-[#102848]/65 truncate">
                      {h.cards.map((c) => c.nameEn).join(" • ")}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal Phóng To Soi Chi Tiết Lá Bài */}
      {inspectCard && (
        <div
          className="fixed inset-0 z-50 bg-[#09071A]/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setInspectCard(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-[#DDD6FE] space-y-4 relative"
          >
            <button
              type="button"
              onClick={() => setInspectCard(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4 text-[#102848]" />
            </button>

            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-44 h-70">
                <TarotCardFront card={inspectCard} />
              </div>

              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#6D28D9]">
                  {inspectCard.positionLabel} •{" "}
                  {inspectCard.isReversed
                    ? "Chiều Ngược (Reversed)"
                    : "Chiều Xuôi (Upright)"}
                </span>
                <h4 className="text-lg font-black text-[#102848] mt-0.5">
                  {inspectCard.roman} • {inspectCard.nameEn} (
                  {inspectCard.nameVi})
                </h4>
              </div>

              <div className="flex flex-wrap justify-center gap-1.5">
                {inspectCard.keywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-2.5 py-0.5 rounded-full bg-[#F3E8FF] text-[#5B21B6] text-[11px] font-bold"
                  >
                    {kw}
                  </span>
                ))}
              </div>

              <p className="text-xs sm:text-sm text-[#102848]/85 leading-relaxed bg-[#FAF9FE] border border-[#E9E3F8] rounded-2xl p-3.5 text-left">
                {inspectCard.cardInterpretation}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
