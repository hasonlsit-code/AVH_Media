"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { useUi } from "@/components/ui/Dialogs";
import {
  generateSudoku,
  SudokuDifficulty,
  SudokuPuzzle,
} from "@/lib/sudoku";
import {
  ArrowLeft,
  Award,
  Bomb,
  Clock,
  Crown,
  Dices,
  Eraser,
  Flame,
  Gamepad2,
  Grid3X3,
  Lightbulb,
  LogOut,
  Pencil,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";

type GameId = "luck" | "sudoku";
type SubScreen = "intro" | "playing" | "leaderboard";

interface LuckHistoryStep {
  level: number;
  cardCount: number;
  pickedIndex: number;
  goldIndex: number;
  won: boolean;
}

interface LuckRun {
  id: string;
  playDate: string;
  currentLevel: number;
  maxLevelCleared: number;
  status: "active" | "won" | "lost";
  points: number;
  history: LuckHistoryStep[];
}

interface LuckLeaderRow {
  userId: string;
  fullName: string;
  avatarUrl: string;
  jobTitle: string;
  totalPoints: number;
  bestLevel: number;
  totalRuns: number;
  totalClears: number;
}

interface SudokuLeaderRow {
  userId: string;
  fullName: string;
  avatarUrl: string;
  jobTitle: string;
  totalPoints: number;
  gamesWon: number;
  bestTimeSec: number;
  hardcoreWins: number;
}

const DIFF_INFO: Record<
  SudokuDifficulty,
  {
    label: string;
    subtitle: string;
    givens: string;
    reward: string;
    cardStyle: string;
    activeStyle: string;
  }
> = {
  easy: {
    label: "Dễ",
    subtitle: "Khởi động thư giãn, làm quen nhịp độ",
    givens: "~42 ô gợi ý",
    reward: "+100đ + thưởng tốc độ",
    cardStyle: "bg-[#F8FCFC] border-[#DFF0F1] hover:border-emerald-400",
    activeStyle:
      "bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400/40 shadow-sm",
  },
  medium: {
    label: "Trung bình",
    subtitle: "Cân não vừa tầm, cần tư duy loại trừ",
    givens: "~32 ô gợi ý",
    reward: "+250đ + thưởng tốc độ",
    cardStyle: "bg-[#F8FCFC] border-[#DFF0F1] hover:border-[#4DC0C4]",
    activeStyle:
      "bg-[#E6F7F8] border-[#4DC0C4] ring-2 ring-[#4DC0C4]/40 shadow-sm",
  },
  hardcore: {
    label: "Vào mà húp",
    subtitle: "Siêu khó cực ít gợi ý, 1 nghiệm duy nhất — thách thức cao thủ!",
    givens: "22–24 ô gợi ý",
    reward: "+600đ + thưởng tốc độ",
    cardStyle: "bg-rose-50/40 border-rose-200 hover:border-rose-500",
    activeStyle:
      "bg-gradient-to-br from-[#102848] to-rose-700 text-white border-transparent ring-2 ring-rose-400/50 shadow-md",
  },
};

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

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

function RankBadge({ index }: { index: number }) {
  if (index === 0)
    return (
      <span className="w-7 h-7 rounded-full bg-[#F4D03F] text-[#102848] font-extrabold text-xs flex items-center justify-center shadow-xs shrink-0">
        1
      </span>
    );
  if (index === 1)
    return (
      <span className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 font-extrabold text-xs flex items-center justify-center shrink-0">
        2
      </span>
    );
  if (index === 2)
    return (
      <span className="w-7 h-7 rounded-full bg-amber-600/20 text-amber-800 font-extrabold text-xs flex items-center justify-center shrink-0">
        3
      </span>
    );
  return (
    <span className="w-7 h-7 rounded-full bg-[#F4FAFA] text-[#102848]/60 font-bold text-xs flex items-center justify-center shrink-0">
      {index + 1}
    </span>
  );
}

/* ============================================================================
   GAME 1: LẬT THẺ MAY RỦI (MÀN MỞ -> BÀN CHƠI / BẢNG THÀNH TÍCH)
============================================================================ */
function LuckCardGame({
  onExitGuardChange,
}: {
  onExitGuardChange: (guard: (() => Promise<boolean>) | null) => void;
}) {
  const { currentUser, openUserProfile } = useApp();
  const { confirm, toast } = useUi();

  const [screen, setScreen] = useState<SubScreen>("intro");
  const [loading, setLoading] = useState(true);
  const [todayRun, setTodayRun] = useState<LuckRun | null>(null);
  const [leaderboard, setLeaderboard] = useState<LuckLeaderRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [revealStep, setRevealStep] = useState<LuckHistoryStep | null>(null);
  const [countdown, setCountdown] = useState(getCountdownToVnMidnight());

  const loadLuckData = useCallback(async () => {
    try {
      const res = await fetch("/api/games/luck", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setTodayRun(data.todayRun || null);
      setLeaderboard(data.leaderboard || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLuckData();
  }, [loadLuckData]);

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown(getCountdownToVnMidnight());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const askConfirmExitLuck = useCallback(async () => {
    return confirm({
      title: "Thoát khỏi game Lật Thẻ May Rủi?",
      message:
        todayRun?.status === "active"
          ? `Bạn đang ở Level ${todayRun.currentLevel}/10. Bạn có chắc muốn rời khỏi bàn chơi ngay lúc này không?`
          : "Bạn có chắc muốn thoát khỏi màn chơi Lật Thẻ May Rủi về sảnh?",
      confirmText: "Thoát game",
      cancelText: "Ở lại chơi",
      tone: "danger",
    });
  }, [confirm, todayRun?.status, todayRun?.currentLevel]);

  // Đăng ký guard thoát game khi đang ở màn hình chơi
  useEffect(() => {
    if (screen === "playing") {
      onExitGuardChange(askConfirmExitLuck);
    } else {
      onExitGuardChange(null);
    }
    return () => onExitGuardChange(null);
  }, [screen, askConfirmExitLuck, onExitGuardChange]);

  async function handleEnterAndStart() {
    setBusy(true);
    try {
      if (!todayRun) {
        const res = await fetch("/api/games/luck", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "start" }),
        });
        const data = await res.json();
        if (!res.ok) {
          toast(data.error || "Không thể bắt đầu lượt chơi.", "error");
          return;
        }
        setTodayRun(data.todayRun);
        setLeaderboard(data.leaderboard || []);
      }
      setRevealStep(null);
      setScreen("playing");
    } finally {
      setBusy(false);
    }
  }

  async function handleExitToIntro() {
    const ok = await askConfirmExitLuck();
    if (!ok) return;
    setScreen("intro");
  }

  async function handlePickCard(cardIndex: number) {
    if (busy || revealStep || !todayRun || todayRun.status !== "active") return;
    setBusy(true);
    try {
      const res = await fetch("/api/games/luck", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pick", cardIndex }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Không thể lật thẻ.", "error");
        return;
      }
      const step: LuckHistoryStep | null = data.lastStep || null;
      setRevealStep(step);
      setLeaderboard(data.leaderboard || []);

      if (step?.won) {
        if (data.todayRun?.status === "won") {
          toast("👑 CHẤN ĐỘNG! Bạn đã phá đảo 10/10 Level May Rủi!", "success");
        } else {
          toast(`🪙 Trúng VÀNG! Lên Level ${step.level + 1}!`, "success");
        }
      } else {
        toast("💣 Trượt mất rồi! Điểm hôm nay đã được lưu vào BXH.", "info");
      }

      setTimeout(() => {
        setTodayRun(data.todayRun);
        setRevealStep(null);
      }, 1350);
    } finally {
      setBusy(false);
    }
  }

  // ===== MÀN 1: MÀN MỞ GIỚI THIỆU GAME MAY RỦI =====
  if (screen === "intro") {
    const alreadyFinished =
      todayRun && (todayRun.status === "won" || todayRun.status === "lost");
    const isResuming = todayRun?.status === "active";

    return (
      <div className="bg-white rounded-3xl border border-[#DFF0F1] shadow-sm overflow-hidden max-w-3xl mx-auto">
        <div className="p-6 sm:p-8 bg-gradient-to-br from-[#102848] via-[#17465D] to-[#297E8B] text-white text-center relative overflow-hidden">
          <div className="w-18 h-18 rounded-3xl bg-gradient-to-br from-[#F4D03F] to-amber-500 text-[#102848] flex items-center justify-center mx-auto shadow-xl mb-4">
            <Dices className="w-9 h-9" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-extrabold text-[#F4D03F] mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            100% NGẪU NHIÊN • 1 LƯỢT / NGÀY
          </div>
          <h3 className="text-2xl sm:text-3xl font-extrabold">
            Lật Thẻ May Rủi — 10 Level
          </h3>
          <p className="text-xs sm:text-sm text-white/80 max-w-lg mx-auto mt-2 leading-relaxed">
            Thử nhân phẩm mỗi ngày cùng anh em An Viet Media! Lật đúng thẻ{" "}
            <b className="text-[#F4D03F]">Vàng</b> để leo tầng và tích điểm đua
            Top. Trượt 1 lá là chốt điểm và hẹn lại sau 00:00!
          </p>
        </div>

        <div className="p-5 sm:p-7 space-y-6">
          {/* 3 Thẻ giới thiệu luật chơi */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[#F6FBFB] border border-[#DFF0F1] p-4 space-y-1.5">
              <div className="text-xs font-extrabold text-[#102848] flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-500" />
                Level 1 → Level 8
              </div>
              <p className="text-[11px] text-[#102848]/70 leading-relaxed">
                Mỗi vòng gồm <b>2 thẻ (tỉ lệ 50/50)</b>: 1 thẻ Vàng & 1 thẻ Bom.
              </p>
            </div>
            <div className="rounded-2xl bg-rose-50/60 border border-rose-200/70 p-4 space-y-1.5">
              <div className="text-xs font-extrabold text-rose-700 flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-rose-500" />
                Level 9 & Level 10
              </div>
              <p className="text-[11px] text-rose-900/75 leading-relaxed">
                2 màn cuối căng cực với <b>3 thẻ (33,333%)</b>. Phá đảo nhận ngay{" "}
                <b>600đ</b>!
              </p>
            </div>
            <div className="rounded-2xl bg-[#F6FBFB] border border-[#DFF0F1] p-4 space-y-1.5">
              <div className="text-xs font-extrabold text-[#102848] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#4DC0C4]" />
                Công bằng tuyệt đối
              </div>
              <p className="text-[11px] text-[#102848]/70 leading-relaxed">
                Mỗi người <b>1 lượt/ngày</b>, tự động làm mới sau <b>00:00</b>{" "}
                (còn {countdown}).
              </p>
            </div>
          </div>

          {/* Trạng thái hôm nay */}
          {!loading && alreadyFinished && todayRun && (
            <div className="rounded-2xl bg-[#FFFDF2] border border-[#F4D03F]/70 p-4 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#102848]">
                {todayRun.status === "won"
                  ? "👑 Hôm nay bạn đã PHÁ ĐẢO 10/10 Level!"
                  : `📌 Lượt hôm nay đã dừng ở Level ${todayRun.maxLevelCleared}/10 (+${todayRun.points}đ)`}
              </div>
              <span className="text-[11px] font-bold text-amber-700">
                Lượt mới sau: {countdown}
              </span>
            </div>
          )}

          {/* Nút Bắt đầu & Xem bảng thành tích */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              disabled={busy || loading}
              onClick={handleEnterAndStart}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-sm font-extrabold shadow-md transition transform hover:scale-[1.02] cursor-pointer disabled:opacity-50"
            >
              <Play className="w-4 h-4 fill-current" />
              {isResuming
                ? `Tiếp tục Level ${todayRun.currentLevel}/10`
                : alreadyFinished
                ? "Xem kết quả lượt hôm nay"
                : "Bắt đầu thử vận may"}
            </button>

            <button
              type="button"
              onClick={() => {
                loadLuckData();
                setScreen("leaderboard");
              }}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#102848] hover:bg-[#1A3B66] text-white text-sm font-extrabold shadow-sm transition cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-[#F4D03F]" />
              Bảng thành tích ({leaderboard.length})
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== MÀN 2: BẢNG THÀNH TÍCH MAY RỦI =====
  if (screen === "leaderboard") {
    return (
      <div className="bg-white rounded-3xl border border-[#DFF0F1] shadow-sm overflow-hidden max-w-3xl mx-auto">
        <div className="px-5 py-4 border-b border-[#DFF0F1] flex flex-wrap items-center justify-between gap-2 bg-[#F9FDFD]">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setScreen("intro")}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#DFF0F1] hover:border-[#4DC0C4] text-xs font-bold text-[#102848] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Quay lại
            </button>
            <h3 className="font-extrabold text-sm sm:text-base text-[#102848] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#D4A000]" />
              Bảng Thành Tích Lật Thẻ May Rủi
            </h3>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleEnterAndStart}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-extrabold cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Vào chơi
          </button>
        </div>

        <div className="p-4 divide-y divide-[#F0F8F8] max-h-[560px] overflow-y-auto">
          {leaderboard.length === 0 ? (
            <p className="py-12 text-center text-xs text-[#102848]/55">
              Chưa có ai lên bảng vàng May Rủi. Hãy là người đầu tiên!
            </p>
          ) : (
            leaderboard.map((row, idx) => {
              const isMe = row.userId === currentUser?.id;
              return (
                <button
                  key={row.userId}
                  type="button"
                  onClick={() => openUserProfile(row.userId)}
                  className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left transition cursor-pointer ${
                    isMe ? "bg-[#E6F7F8]/80" : "hover:bg-[#F6FBFB]"
                  }`}
                >
                  <RankBadge index={idx} />
                  <img
                    src={row.avatarUrl}
                    alt={row.fullName}
                    className="w-10 h-10 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-extrabold text-[#102848] truncate">
                      {row.fullName}
                      {isMe && (
                        <span className="ml-1 text-[10px] text-[#36A6AA]">
                          (Bạn)
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#102848]/55 truncate">
                      Kỷ lục Lv.{row.bestLevel}/10 • {row.totalRuns} ngày tham gia
                      {row.totalClears > 0
                        ? ` • 👑 ${row.totalClears} lần phá đảo`
                        : ""}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-[#0E7490]">
                      {row.totalPoints}đ
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // ===== MÀN 3: BÀN CHƠI LẬT THẺ MAY RỦI =====
  const displayLevel = revealStep
    ? revealStep.level
    : todayRun?.currentLevel || 1;
  const cardCount = displayLevel >= 9 ? 3 : 2;
  const oddsText = displayLevel >= 9 ? "33,333% (1/3)" : "50% (1/2)";

  return (
    <div className="bg-white rounded-3xl border border-[#DFF0F1] shadow-sm overflow-hidden max-w-3xl mx-auto">
      <div className="p-5 bg-gradient-to-r from-[#102848] via-[#17465D] to-[#297E8B] text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleExitToIntro}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 rotate-180" />
            Thoát game
          </button>

          <div className="px-3 py-1.5 rounded-xl bg-white/15 border border-white/20 text-xs font-bold">
            Reset sau: <span className="text-[#F4D03F]">{countdown}</span>
          </div>
        </div>

        {/* Thanh tiến trình 10 Level */}
        <div className="mt-4 grid grid-cols-10 gap-1">
          {Array.from({ length: 10 }, (_, idx) => {
            const lv = idx + 1;
            const cleared = (todayRun?.maxLevelCleared || 0) >= lv;
            const isCurrent =
              todayRun?.status === "active" && displayLevel === lv;
            const isFinalTwo = lv >= 9;
            return (
              <div
                key={lv}
                className={`py-1.5 rounded-lg text-center text-[11px] font-extrabold border transition ${
                  cleared
                    ? "bg-[#F4D03F] text-[#102848] border-[#F4D03F]"
                    : isCurrent
                    ? "bg-[#4DC0C4] text-white border-white ring-2 ring-white/50"
                    : isFinalTwo
                    ? "bg-rose-500/25 text-rose-100 border-rose-300/30"
                    : "bg-white/10 text-white/70 border-white/15"
                }`}
              >
                {lv}
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex items-center justify-between text-[10px] text-white/75 font-semibold">
          <span>Lv 1–8: 2 thẻ (50% / 50%)</span>
          <span className="text-[#F4D03F]">Lv 9–10: 3 thẻ (33,333%)</span>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {todayRun && (todayRun.status === "active" || revealStep) ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F4FAFA] border border-[#DFF0F1] rounded-2xl px-4 py-3">
              <div>
                <span className="text-xs font-extrabold text-[#102848]">
                  Level {displayLevel} / 10
                </span>
                <span className="ml-2 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#E6F7F8] text-[#0E7490]">
                  Tỉ lệ: {oddsText}
                </span>
              </div>
              <div className="text-xs font-extrabold text-amber-600">
                Điểm hiện có: {todayRun.points}đ
              </div>
            </div>

            <div
              className={`grid gap-4 max-w-md mx-auto py-2 ${
                cardCount === 3 ? "grid-cols-3" : "grid-cols-2"
              }`}
            >
              {Array.from({ length: cardCount }, (_, idx) => {
                const isRevealed = Boolean(revealStep);
                const isGold = revealStep?.goldIndex === idx;
                const isPicked = revealStep?.pickedIndex === idx;

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={busy || isRevealed}
                    onClick={() => handlePickCard(idx)}
                    className={`group relative aspect-[3/4] rounded-3xl border-2 transition-all duration-300 flex flex-col items-center justify-center p-3 cursor-pointer select-none ${
                      isRevealed
                        ? isGold
                          ? "bg-gradient-to-br from-[#FFF4B8] via-[#F4D03F] to-amber-500 border-amber-500 text-[#102848] scale-105 shadow-xl"
                          : isPicked
                          ? "bg-rose-50 border-rose-400 text-rose-600 scale-95"
                          : "bg-slate-50 border-slate-200 text-slate-400 opacity-75"
                        : "bg-gradient-to-br from-[#102848] via-[#1B4965] to-[#2E8997] border-[#4DC0C4]/60 text-white hover:-translate-y-1.5 hover:shadow-xl hover:border-[#F4D03F]"
                    }`}
                  >
                    {isRevealed ? (
                      <>
                        {isGold ? (
                          <>
                            <Crown className="w-10 h-10 mb-1.5 text-[#102848]" />
                            <span className="text-xs font-extrabold uppercase">
                              VÀNG!
                            </span>
                          </>
                        ) : (
                          <>
                            <Bomb className="w-9 h-9 mb-1.5" />
                            <span className="text-xs font-bold">
                              {isPicked ? "Trượt rồi" : "Trống"}
                            </span>
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="w-12 h-12 rounded-2xl bg-white/12 border border-white/20 flex items-center justify-center mb-2 group-hover:scale-110 transition">
                          <Sparkles className="w-6 h-6 text-[#F4D03F]" />
                        </div>
                        <span className="text-xs font-extrabold tracking-wide">
                          Thẻ #{idx + 1}
                        </span>
                        <span className="text-[10px] text-white/70 mt-0.5">
                          Bấm để lật
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          todayRun && (
            <div className="py-6 text-center space-y-4">
              <div
                className={`w-20 h-20 rounded-3xl flex items-center justify-center mx-auto shadow-md ${
                  todayRun.status === "won"
                    ? "bg-gradient-to-br from-[#F4D03F] to-amber-500 text-[#102848]"
                    : "bg-[#F4FAFA] border border-[#DFF0F1] text-[#102848]"
                }`}
              >
                {todayRun.status === "won" ? (
                  <Crown className="w-10 h-10" />
                ) : (
                  <Trophy className="w-9 h-9 text-[#4DC0C4]" />
                )}
              </div>

              <div>
                <h4 className="text-lg font-extrabold text-[#102848]">
                  {todayRun.status === "won"
                    ? "🎉 PHÁ ĐẢO 10/10 LEVEL HÔM NAY!"
                    : `Hôm nay bạn dừng ở Level ${todayRun.maxLevelCleared}/10`}
                </h4>
                <p className="text-xs text-[#102848]/65 mt-1">
                  Điểm ghi nhận hôm nay:{" "}
                  <b className="text-[#0E7490] text-sm">
                    +{todayRun.points} điểm
                  </b>{" "}
                  • Lượt mới mở sau <b>00:00</b> ({countdown})
                </p>
              </div>

              {todayRun.history.length > 0 && (
                <div className="bg-[#F9FDFD] border border-[#DFF0F1] rounded-2xl p-3 max-w-md mx-auto">
                  <div className="text-[11px] font-bold text-[#102848]/60 mb-2">
                    Nhật ký lượt chơi hôm nay
                  </div>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {todayRun.history.map((h) => (
                      <span
                        key={h.level}
                        className={`px-2 py-1 rounded-lg text-[10px] font-extrabold ${
                          h.won
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        Lv.{h.level} {h.won ? "🪙" : "💣"}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setScreen("leaderboard")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#102848] text-white text-xs font-extrabold cursor-pointer"
                >
                  <Trophy className="w-4 h-4 text-[#F4D03F]" />
                  Xem Bảng Thành Tích
                </button>
                <button
                  type="button"
                  onClick={() => setScreen("intro")}
                  className="px-4 py-2.5 rounded-xl border border-[#DFF0F1] text-xs font-bold text-[#102848] hover:bg-[#F4FAFA] cursor-pointer"
                >
                  Về màn mở
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   GAME 2: SUDOKU ĐUA TOP (MÀN MỞ CHỌN LEVEL / BXH -> VÀO CHƠI MỚI BẤM GIỜ)
============================================================================ */
function SudokuGame({
  onExitGuardChange,
}: {
  onExitGuardChange: (guard: (() => Promise<boolean>) | null) => void;
}) {
  const { currentUser, openUserProfile } = useApp();
  const { confirm, toast } = useUi();

  const [screen, setScreen] = useState<SubScreen>("intro");
  const [selectedDiff, setSelectedDiff] = useState<SudokuDifficulty>("easy");

  // State ván đang chơi (chỉ sinh & bấm giờ khi vào màn playing)
  const [game, setGame] = useState<SudokuPuzzle | null>(null);
  const [board, setBoard] = useState<number[]>([]);
  const [notes, setNotes] = useState<number[][]>([]);
  const [hintedCells, setHintedCells] = useState<Set<number>>(() => new Set());
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [pencilMode, setPencilMode] = useState(false);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [isConfirmPaused, setIsConfirmPaused] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsedInGame, setHintsUsedInGame] = useState(0);
  const [isWon, setIsWon] = useState(false);
  const [lastPointsEarned, setLastPointsEarned] = useState<number | null>(null);

  const [hintsRemaining, setHintsRemaining] = useState(3);
  const [hintBusy, setHintBusy] = useState(false);
  const [lbFilter, setLbFilter] = useState<"all" | SudokuDifficulty>("all");
  const [leaderboard, setLeaderboard] = useState<SudokuLeaderRow[]>([]);
  const [countdown, setCountdown] = useState(getCountdownToVnMidnight());

  const elapsedRef = useRef(0);
  useEffect(() => {
    elapsedRef.current = elapsedSec;
  }, [elapsedSec]);

  const loadSudokuServerState = useCallback(
    async (filter: "all" | SudokuDifficulty) => {
      const q = filter === "all" ? "" : `?difficulty=${filter}`;
      const res = await fetch(`/api/games/sudoku${q}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data.hintsRemaining === "number") {
        setHintsRemaining(data.hintsRemaining);
      }
      setLeaderboard(data.leaderboard || []);
    },
    []
  );

  useEffect(() => {
    loadSudokuServerState(lbFilter);
  }, [lbFilter, loadSudokuServerState]);

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown(getCountdownToVnMidnight());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // CHỈ BẤM GIỜ KHI ĐÃ VÀO MÀN CHƠI (screen === "playing"), chưa thắng và không mở popup confirm
  useEffect(() => {
    if (screen !== "playing" || !game || isWon || isConfirmPaused) return;
    const id = setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [screen, game, isWon, isConfirmPaused]);

  const askConfirmExitSudoku = useCallback(async () => {
    setIsConfirmPaused(true);
    try {
      return await confirm({
        title: "Thoát khỏi ván Sudoku?",
        message: isWon
          ? "Bạn muốn thoát khỏi màn chơi Sudoku về sảnh?"
          : `Ván Sudoku cấp độ "${DIFF_INFO[selectedDiff].label}" (đã chơi ${formatTimer(
              elapsedRef.current
            )}) sẽ mất tiến trình hiện tại nếu bạn rời đi. Bạn chắc chắn muốn thoát?`,
        confirmText: "Thoát game",
        cancelText: "Tiếp tục chơi",
        tone: "danger",
      });
    } finally {
      setIsConfirmPaused(false);
    }
  }, [confirm, isWon, selectedDiff]);

  // Đăng ký guard thoát game toàn cục bất cứ khi nào đang ở màn chơi Sudoku
  useEffect(() => {
    if (screen === "playing") {
      onExitGuardChange(askConfirmExitSudoku);
    } else {
      onExitGuardChange(null);
    }
    return () => onExitGuardChange(null);
  }, [screen, askConfirmExitSudoku, onExitGuardChange]);

  function launchSudokuGame(diff: SudokuDifficulty) {
    const fresh = generateSudoku(diff);
    setSelectedDiff(diff);
    setGame(fresh);
    setBoard([...fresh.puzzle]);
    setNotes(Array.from({ length: 81 }, () => []));
    setHintedCells(new Set());
    setSelectedIdx(null);
    setPencilMode(false);
    setElapsedSec(0);
    setMistakes(0);
    setHintsUsedInGame(0);
    setIsWon(false);
    setLastPointsEarned(null);
    setScreen("playing");
  }

  async function handleExitToIntro() {
    const ok = await askConfirmExitSudoku();
    if (!ok) return;
    setScreen("intro");
  }

  async function handleRestartInsideGame() {
    if (!isWon) {
      setIsConfirmPaused(true);
      const ok = await confirm({
        title: "Tạo ván Sudoku mới?",
        message:
          "Tiến trình và thời gian của ván hiện tại sẽ được đặt lại từ đầu.",
        confirmText: "Tạo ván mới",
        cancelText: "Tiếp tục ván này",
        tone: "danger",
      });
      setIsConfirmPaused(false);
      if (!ok) return;
    }
    launchSudokuGame(selectedDiff);
  }

  const submitVictory = useCallback(
    async (
      diff: SudokuDifficulty,
      secs: number,
      errCount: number,
      hintsUsed: number
    ) => {
      try {
        const res = await fetch("/api/games/sudoku", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "complete",
            difficulty: diff,
            elapsedSec: secs,
            mistakes: errCount,
            hintsUsed,
            filterDifficulty: lbFilter === "all" ? null : lbFilter,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          setLastPointsEarned(data.pointsEarned);
          setLeaderboard(data.leaderboard || []);
          toast(
            `🏆 Hoàn thành Sudoku (${DIFF_INFO[diff].label})! +${data.pointsEarned} điểm`,
            "success"
          );
        }
      } catch {
        // Ignore network error
      }
    },
    [lbFilter, toast]
  );

  const checkWinAndRecord = useCallback(
    (nextBoard: number[], nextMistakes: number, nextHintsUsed: number) => {
      if (!game) return;
      for (let i = 0; i < 81; i++) {
        if (nextBoard[i] !== game.solution[i]) return;
      }
      setIsWon(true);
      submitVictory(
        selectedDiff,
        elapsedRef.current,
        nextMistakes,
        nextHintsUsed
      );
    },
    [game, selectedDiff, submitVictory]
  );

  const applyDigit = useCallback(
    (digit: number) => {
      if (screen !== "playing" || !game || isWon || selectedIdx === null) return;
      if (game.puzzle[selectedIdx] !== 0 || hintedCells.has(selectedIdx)) return;

      if (digit === 0) {
        const nextBoard = [...board];
        nextBoard[selectedIdx] = 0;
        setBoard(nextBoard);
        setNotes((prev) => {
          const copy = [...prev];
          copy[selectedIdx] = [];
          return copy;
        });
        return;
      }

      if (pencilMode) {
        setNotes((prev) => {
          const copy = [...prev];
          const cur = copy[selectedIdx];
          copy[selectedIdx] = cur.includes(digit)
            ? cur.filter((d) => d !== digit)
            : [...cur, digit].sort();
          return copy;
        });
        return;
      }

      const nextBoard = [...board];
      nextBoard[selectedIdx] = digit;
      setBoard(nextBoard);

      setNotes((prev) => {
        const copy = [...prev];
        copy[selectedIdx] = [];
        return copy;
      });

      let nextMistakes = mistakes;
      if (digit !== game.solution[selectedIdx]) {
        nextMistakes = mistakes + 1;
        setMistakes(nextMistakes);
      } else {
        checkWinAndRecord(nextBoard, nextMistakes, hintsUsedInGame);
      }
    },
    [
      screen,
      game,
      isWon,
      selectedIdx,
      hintedCells,
      board,
      pencilMode,
      mistakes,
      hintsUsedInGame,
      checkWinAndRecord,
    ]
  );

  useEffect(() => {
    if (screen !== "playing" || isWon) return;
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key >= "1" && e.key <= "9") {
        e.preventDefault();
        applyDigit(Number(e.key));
        return;
      }
      if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
        e.preventDefault();
        applyDigit(0);
        return;
      }
      if (selectedIdx !== null) {
        const r = Math.floor(selectedIdx / 9);
        const c = selectedIdx % 9;
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setSelectedIdx(((r + 8) % 9) * 9 + c);
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          setSelectedIdx(((r + 1) % 9) * 9 + c);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          setSelectedIdx(r * 9 + ((c + 8) % 9));
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          setSelectedIdx(r * 9 + ((c + 1) % 9));
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [screen, isWon, selectedIdx, applyDigit]);

  async function handleUseHint() {
    if (!game || isWon || hintBusy) return;
    if (hintsRemaining <= 0) {
      toast(
        `Đã hết 3 lượt trợ giúp miễn phí hôm nay! Reset sau 00:00 (${countdown}).`,
        "error"
      );
      return;
    }

    let targetIdx: number | null = null;
    if (
      selectedIdx !== null &&
      board[selectedIdx] !== game.solution[selectedIdx]
    ) {
      targetIdx = selectedIdx;
    } else {
      const candidates: number[] = [];
      for (let i = 0; i < 81; i++) {
        if (board[i] !== game.solution[i]) candidates.push(i);
      }
      if (candidates.length === 0) return;
      targetIdx = candidates[Math.floor(Math.random() * candidates.length)];
    }

    setHintBusy(true);
    try {
      const res = await fetch("/api/games/sudoku", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "use_hint" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Không thể dùng trợ giúp.", "error");
        if (typeof data.hintsRemaining === "number") {
          setHintsRemaining(data.hintsRemaining);
        }
        return;
      }

      setHintsRemaining(data.hintsRemaining);
      const nextHintsUsed = hintsUsedInGame + 1;
      setHintsUsedInGame(nextHintsUsed);

      const nextBoard = [...board];
      nextBoard[targetIdx] = game.solution[targetIdx];
      setBoard(nextBoard);
      setSelectedIdx(targetIdx);
      setHintedCells((prev) => new Set(prev).add(targetIdx!));
      setNotes((prev) => {
        const copy = [...prev];
        copy[targetIdx!] = [];
        return copy;
      });

      toast(
        `💡 Đã mở gợi ý! Còn ${data.hintsRemaining}/3 lượt miễn phí hôm nay.`,
        "info"
      );
      checkWinAndRecord(nextBoard, mistakes, nextHintsUsed);
    } finally {
      setHintBusy(false);
    }
  }

  const digitCounts = useMemo(() => {
    const counts = new Array<number>(10).fill(0);
    if (!game) return counts;
    for (let i = 0; i < 81; i++) {
      const v = board[i];
      if (v >= 1 && v <= 9 && v === game.solution[i]) {
        counts[v]++;
      }
    }
    return counts;
  }, [board, game]);

  // ===== MÀN 1: MÀN MỞ GIỚI THIỆU SUDOKU + CHỌN LEVEL / XEM BẢNG THÀNH TÍCH =====
  if (screen === "intro") {
    return (
      <div className="bg-white rounded-3xl border border-[#DFF0F1] shadow-sm overflow-hidden max-w-3xl mx-auto">
        <div className="p-6 sm:p-8 bg-gradient-to-br from-[#102848] via-[#1C556A] to-[#4DC0C4] text-white text-center">
          <div className="w-18 h-18 rounded-3xl bg-white/15 border border-white/25 flex items-center justify-center mx-auto shadow-lg mb-4">
            <Grid3X3 className="w-9 h-9 text-[#F4D03F]" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-extrabold text-[#FFF6C2] mb-2">
            <Lightbulb className="w-3.5 h-3.5 text-[#F4D03F]" />
            TRỢ GIÚP MIỄN PHÍ HÔM NAY: {hintsRemaining}/3 • RESET 00:00
          </div>
          <h3 className="text-2xl sm:text-3xl font-extrabold">
            Sudoku Đua Top An Viet Media
          </h3>
          <p className="text-xs sm:text-sm text-white/85 max-w-lg mx-auto mt-2 leading-relaxed">
            Điền đủ các số 1–9 không trùng trên mỗi hàng, cột và khối 3×3. Đồng
            hồ chỉ bắt đầu bấm giờ khi bạn nhấn <b>Bắt đầu chơi</b>!
          </p>
        </div>

        <div className="p-5 sm:p-7 space-y-6">
          {/* Bước 1: Chọn cấp độ trước khi vào chơi */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#102848]/70">
                Chọn cấp độ thử thách
              </h4>
              <span className="text-[11px] text-[#102848]/50">
                Làm mới 3 trợ giúp sau: <b>{countdown}</b>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(["easy", "medium", "hardcore"] as SudokuDifficulty[]).map(
                (d) => {
                  const info = DIFF_INFO[d];
                  const active = selectedDiff === d;
                  const isHardcore = d === "hardcore";
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setSelectedDiff(d)}
                      className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer ${
                        active ? info.activeStyle : info.cardStyle
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`text-sm font-extrabold flex items-center gap-1 ${
                            active && isHardcore
                              ? "text-white"
                              : isHardcore
                              ? "text-rose-700"
                              : "text-[#102848]"
                          }`}
                        >
                          {isHardcore && (
                            <Flame
                              className={`w-4 h-4 ${
                                active ? "text-[#F4D03F]" : "text-rose-500"
                              }`}
                            />
                          )}
                          {info.label}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            active && isHardcore
                              ? "bg-white/20 text-[#F4D03F]"
                              : "bg-white text-[#102848]/70 border border-[#DFF0F1]"
                          }`}
                        >
                          {info.givens}
                        </span>
                      </div>
                      <p
                        className={`text-[11px] mt-1.5 leading-relaxed ${
                          active && isHardcore
                            ? "text-white/85"
                            : "text-[#102848]/65"
                        }`}
                      >
                        {info.subtitle}
                      </p>
                      <div
                        className={`text-[11px] font-extrabold mt-2.5 ${
                          active && isHardcore
                            ? "text-[#F4D03F]"
                            : isHardcore
                            ? "text-rose-600"
                            : "text-[#0E7490]"
                        }`}
                      >
                        {info.reward}
                      </div>
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {/* Nút Bắt đầu chơi & Xem bảng thành tích */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => launchSudokuGame(selectedDiff)}
              className={`inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl text-white text-sm font-extrabold shadow-md transition transform hover:scale-[1.02] cursor-pointer ${
                selectedDiff === "hardcore"
                  ? "bg-gradient-to-r from-[#102848] to-rose-600"
                  : "bg-[#4DC0C4] hover:bg-[#36A6AA]"
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
              Bắt đầu chơi ({DIFF_INFO[selectedDiff].label})
            </button>

            <button
              type="button"
              onClick={() => {
                loadSudokuServerState(lbFilter);
                setScreen("leaderboard");
              }}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#102848] hover:bg-[#1A3B66] text-white text-sm font-extrabold shadow-sm transition cursor-pointer"
            >
              <Award className="w-4 h-4 text-[#F4D03F]" />
              Xem Bảng Thành Tích
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== MÀN 2: BẢNG THÀNH TÍCH SUDOKU =====
  if (screen === "leaderboard") {
    return (
      <div className="bg-white rounded-3xl border border-[#DFF0F1] shadow-sm overflow-hidden max-w-3xl mx-auto">
        <div className="px-5 py-4 border-b border-[#DFF0F1] space-y-3 bg-[#F9FDFD]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setScreen("intro")}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#DFF0F1] hover:border-[#4DC0C4] text-xs font-bold text-[#102848] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Quay lại
              </button>
              <h3 className="font-extrabold text-sm sm:text-base text-[#102848] flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#D4A000]" />
                Bảng Thành Tích Sudoku
              </h3>
            </div>
            <button
              type="button"
              onClick={() => launchSudokuGame(selectedDiff)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-extrabold cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Chơi ({DIFF_INFO[selectedDiff].label})
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(["all", "easy", "medium", "hardcore"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setLbFilter(f)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  lbFilter === f
                    ? f === "hardcore"
                      ? "bg-rose-600 text-white"
                      : "bg-[#102848] text-white"
                    : "bg-white border border-[#DFF0F1] text-[#102848]/70 hover:border-[#4DC0C4]"
                }`}
              >
                {f === "all"
                  ? "Tất cả cấp độ"
                  : f === "hardcore"
                  ? "🔥 Vào mà húp"
                  : DIFF_INFO[f].label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 divide-y divide-[#F0F8F8] max-h-[560px] overflow-y-auto">
          {leaderboard.length === 0 ? (
            <p className="py-12 text-center text-xs text-[#102848]/55">
              Chưa có kỷ lục nào ở cấp độ này. Bấm Chơi để phá đảo ngay!
            </p>
          ) : (
            leaderboard.map((row, idx) => {
              const isMe = row.userId === currentUser?.id;
              return (
                <button
                  key={row.userId}
                  type="button"
                  onClick={() => openUserProfile(row.userId)}
                  className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left transition cursor-pointer ${
                    isMe ? "bg-[#E6F7F8]/80" : "hover:bg-[#F6FBFB]"
                  }`}
                >
                  <RankBadge index={idx} />
                  <img
                    src={row.avatarUrl}
                    alt={row.fullName}
                    className="w-10 h-10 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-extrabold text-[#102848] truncate">
                      {row.fullName}
                      {isMe && (
                        <span className="ml-1 text-[10px] text-[#36A6AA]">
                          (Bạn)
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#102848]/55 truncate">
                      {row.gamesWon} ván thắng • Nhanh nhất:{" "}
                      <b>{formatTimer(row.bestTimeSec)}</b>
                      {row.hardcoreWins > 0
                        ? ` • 🔥 ${row.hardcoreWins} lần Vào mà húp`
                        : ""}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-[#0E7490]">
                      {row.totalPoints}đ
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // ===== MÀN 3: BÀN CHƠI SUDOKU (ĐANG BẤM GIỜ) =====
  if (!game) return null;

  const selectedVal = selectedIdx !== null ? board[selectedIdx] : 0;
  const selectedRow = selectedIdx !== null ? Math.floor(selectedIdx / 9) : -1;
  const selectedCol = selectedIdx !== null ? selectedIdx % 9 : -1;
  const selectedBox =
    selectedIdx !== null
      ? Math.floor(selectedRow / 3) * 3 + Math.floor(selectedCol / 3)
      : -1;

  return (
    <div className="bg-white rounded-3xl border border-[#DFF0F1] shadow-sm p-4 sm:p-6 max-w-2xl mx-auto space-y-4">
      {/* Header màn chơi: Nút Thoát game + Cấp độ + Đồng hồ + Trợ giúp */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFF8F8]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExitToIntro}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4FAFA] hover:bg-rose-50 border border-[#DFF0F1] hover:border-rose-300 text-xs font-bold text-[#102848] hover:text-rose-600 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 rotate-180" />
            Thoát game
          </button>

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-extrabold ${
              selectedDiff === "hardcore"
                ? "bg-gradient-to-r from-[#102848] to-rose-600 text-white"
                : "bg-[#E6F7F8] text-[#0E7490]"
            }`}
          >
            {selectedDiff === "hardcore" && (
              <Flame className="w-3.5 h-3.5 text-[#F4D03F]" />
            )}
            {DIFF_INFO[selectedDiff].label}
          </span>
        </div>

        <div className="flex items-center gap-2.5 text-xs font-bold text-[#102848]">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#F4FAFA] border border-[#DFF0F1] font-mono">
            <Clock className="w-3.5 h-3.5 text-[#4DC0C4]" />
            {formatTimer(elapsedSec)}
          </span>
          <span className="text-rose-600">Lỗi: {mistakes}</span>
          <button
            type="button"
            onClick={handleRestartInsideGame}
            title="Tạo ván mới"
            className="p-1.5 rounded-xl bg-white border border-[#DFF0F1] hover:border-[#4DC0C4] text-[#102848] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Banner chiến thắng */}
      {isWon && (
        <div className="rounded-2xl bg-gradient-to-r from-[#102848] to-[#297E8B] text-white p-4 flex flex-wrap items-center justify-between gap-3 shadow-md">
          <div>
            <div className="text-sm font-extrabold flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-[#F4D03F]" />
              Phá đảo Sudoku ({DIFF_INFO[selectedDiff].label}) thành công!
            </div>
            <div className="text-xs text-white/80 mt-0.5">
              Thời gian: <b>{formatTimer(elapsedSec)}</b> • Lỗi:{" "}
              <b>{mistakes}</b>
              {lastPointsEarned !== null && (
                <>
                  {" "}
                  • Điểm cộng:{" "}
                  <b className="text-[#F4D03F]">+{lastPointsEarned}đ</b>
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScreen("leaderboard")}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
            >
              Xem BXH
            </button>
            <button
              type="button"
              onClick={() => launchSudokuGame(selectedDiff)}
              className="px-4 py-2 rounded-xl bg-[#F4D03F] text-[#102848] text-xs font-extrabold cursor-pointer"
            >
              Chơi ván mới
            </button>
          </div>
        </div>
      )}

      {/* Lưới 9x9 chuẩn Sudoku */}
      <div className="max-w-[440px] mx-auto aspect-square border-2 border-[#102848] rounded-xl overflow-hidden grid grid-cols-9 bg-white select-none shadow-xs">
        {board.map((val, idx) => {
          const r = Math.floor(idx / 9);
          const c = idx % 9;
          const box = Math.floor(r / 3) * 3 + Math.floor(c / 3);
          const isGiven = game.puzzle[idx] !== 0;
          const isHinted = hintedCells.has(idx);
          const isSelected = selectedIdx === idx;
          const isWrong = val !== 0 && val !== game.solution[idx];
          const isPeer =
            selectedIdx !== null &&
            !isSelected &&
            (r === selectedRow || c === selectedCol || box === selectedBox);
          const isSameNumber =
            val !== 0 &&
            selectedVal !== 0 &&
            val === selectedVal &&
            !isSelected;

          const borderClasses = [
            c % 3 === 2 && c !== 8
              ? "border-r-2 border-r-[#102848]"
              : c !== 8
              ? "border-r border-r-[#D4E9EB]"
              : "",
            r % 3 === 2 && r !== 8
              ? "border-b-2 border-b-[#102848]"
              : r !== 8
              ? "border-b border-b-[#D4E9EB]"
              : "",
          ].join(" ");

          const bgClass = isSelected
            ? "bg-[#4DC0C4]/35"
            : isWrong
            ? "bg-rose-100"
            : isSameNumber
            ? "bg-[#4DC0C4]/20"
            : isPeer
            ? "bg-[#EFF8F9]"
            : isGiven
            ? "bg-[#F8FCFC]"
            : "bg-white";

          const textClass = isWrong
            ? "text-rose-600 font-extrabold"
            : isHinted
            ? "text-amber-600 font-extrabold"
            : isGiven
            ? "text-[#102848] font-extrabold"
            : "text-[#0E7490] font-bold";

          const cellNotes = notes[idx] || [];

          return (
            <button
              key={idx}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`relative flex items-center justify-center text-base sm:text-lg transition-colors cursor-pointer ${borderClasses} ${bgClass} ${textClass}`}
            >
              {val !== 0 ? (
                val
              ) : cellNotes.length > 0 ? (
                <div className="grid grid-cols-3 w-full h-full p-0.5 text-[8px] sm:text-[9px] leading-none text-[#102848]/55 font-semibold">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                    <span key={n} className="flex items-center justify-center">
                      {cellNotes.includes(n) ? n : ""}
                    </span>
                  ))}
                </div>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Thanh công cụ + Bàn phím số 1-9 */}
      <div className="max-w-[440px] mx-auto space-y-2.5">
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setPencilMode((v) => !v)}
            className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              pencilMode
                ? "bg-[#102848] text-white border-[#102848]"
                : "bg-[#F4FAFA] text-[#102848] border-[#DFF0F1] hover:border-[#4DC0C4]"
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            Nháp: {pencilMode ? "Bật" : "Tắt"}
          </button>

          <button
            type="button"
            onClick={() => applyDigit(0)}
            disabled={selectedIdx === null || isWon}
            className="py-2 px-3 rounded-xl border border-[#DFF0F1] bg-[#F4FAFA] hover:border-[#4DC0C4] text-[#102848] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <Eraser className="w-3.5 h-3.5" />
            Xóa ô
          </button>

          <button
            type="button"
            disabled={hintBusy || isWon || hintsRemaining <= 0}
            onClick={handleUseHint}
            title={`Còn ${hintsRemaining}/3 lượt trợ giúp miễn phí hôm nay (reset sau 00:00)`}
            className="py-2 px-3 rounded-xl bg-[#F4D03F] hover:bg-[#f7db65] text-[#102848] text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-45"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            Trợ giúp ({hintsRemaining}/3)
          </button>
        </div>

        <div className="grid grid-cols-9 gap-1.5">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => {
            const done = digitCounts[num] >= 9;
            return (
              <button
                key={num}
                type="button"
                disabled={isWon}
                onClick={() => applyDigit(num)}
                className={`py-2.5 rounded-xl border text-sm font-extrabold transition cursor-pointer flex flex-col items-center justify-center ${
                  done
                    ? "bg-[#F4FAFA] border-[#E6F3F4] text-[#102848]/30"
                    : "bg-white border-[#CBE5E7] text-[#102848] hover:bg-[#4DC0C4] hover:text-white hover:border-[#4DC0C4] shadow-2xs"
                }`}
              >
                <span>{num}</span>
                <span className="text-[9px] font-semibold opacity-65">
                  {Math.max(0, 9 - digitCounts[num])}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-[10px] text-center text-[#102848]/45">
          3 lượt trợ giúp miễn phí tự động làm mới sau 00:00 mỗi ngày (còn{" "}
          {countdown})
        </p>
      </div>
    </div>
  );
}

/* ============================================================================
   MAIN GAMES VIEW (QUẢN LÝ CHUYỂN GAME + CHẶN THOÁT TOÀN CỤC)
============================================================================ */
export function GamesView() {
  const { setNavigationGuard } = useApp();
  const [activeGame, setActiveGame] = useState<GameId>("luck");
  const activeExitGuardRef = useRef<(() => Promise<boolean>) | null>(null);

  const handleExitGuardChange = useCallback(
    (guard: (() => Promise<boolean>) | null) => {
      activeExitGuardRef.current = guard;
      setNavigationGuard(guard);
    },
    [setNavigationGuard]
  );

  // Cảnh báo nếu người dùng reload/đóng tab trình duyệt lúc đang ở trong màn chơi
  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (activeExitGuardRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      setNavigationGuard(null);
    };
  }, [setNavigationGuard]);

  async function handleSwitchGame(next: GameId) {
    if (next === activeGame) return;
    if (activeExitGuardRef.current) {
      const ok = await activeExitGuardRef.current();
      if (!ok) return;
      activeExitGuardRef.current = null;
      setNavigationGuard(null);
    }
    setActiveGame(next);
  }

  return (
    <div className="space-y-5">
      {/* Banner + Thanh chọn 2 trò chơi */}
      <div className="bg-white rounded-3xl border border-[#DFF0F1] p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#102848] to-[#4DC0C4] text-white flex items-center justify-center shadow-sm shrink-0">
            <Gamepad2 className="w-6 h-6 text-[#F4D03F]" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[#102848]">
              Góc Giải Trí & Đua Top
            </h2>
            <p className="text-xs text-[#102848]/60">
              Chọn game để xem giới thiệu, chọn cấp độ và đua bảng thành tích
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-[#F4FAFA] p-1.5 rounded-2xl border border-[#DFF0F1]">
          <button
            type="button"
            onClick={() => handleSwitchGame("luck")}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
              activeGame === "luck"
                ? "bg-[#102848] text-white shadow-sm"
                : "text-[#102848]/70 hover:text-[#102848]"
            }`}
          >
            <Dices className="w-4 h-4 text-[#F4D03F]" />
            <span>May Rủi (10 Lv)</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchGame("sudoku")}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
              activeGame === "sudoku"
                ? "bg-[#4DC0C4] text-white shadow-sm"
                : "text-[#102848]/70 hover:text-[#102848]"
            }`}
          >
            <Grid3X3 className="w-4 h-4" />
            <span>Sudoku Đua Top</span>
          </button>
        </div>
      </div>

      {activeGame === "luck" ? (
        <LuckCardGame onExitGuardChange={handleExitGuardChange} />
      ) : (
        <SudokuGame onExitGuardChange={handleExitGuardChange} />
      )}
    </div>
  );
}
