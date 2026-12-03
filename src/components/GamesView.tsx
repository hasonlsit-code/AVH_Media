"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { useUi } from "@/components/ui/Dialogs";
import {
  generateSudoku,
  SudokuDifficulty,
  SudokuPuzzle,
} from "@/lib/sudoku";
import {
  Bomb,
  Clock,
  Crown,
  Dices,
  Eraser,
  Flame,
  Gamepad2,
  Grid3X3,
  Lightbulb,
  Pencil,
  RefreshCw,
  Sparkles,
  Trophy,
} from "lucide-react";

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

const DIFF_LABELS: Record<
  SudokuDifficulty,
  { label: string; badge: string; desc: string }
> = {
  easy: {
    label: "Dễ",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    desc: "Khởi động nhẹ nhàng • +100đ",
  },
  medium: {
    label: "Trung bình",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    desc: "Cân não vừa tầm • +250đ",
  },
  hardcore: {
    label: "Vào mà húp",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    desc: "Siêu khó cực ít gợi ý • +600đ",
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
   GAME 1: LẬT THẺ MAY RỦI (10 LEVEL, 1 LƯỢT/NGÀY)
============================================================================ */
function LuckCardGame() {
  const { currentUser, openUserProfile } = useApp();
  const { toast } = useUi();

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

  async function handleStart() {
    setBusy(true);
    try {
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
      setRevealStep(null);
    } finally {
      setBusy(false);
    }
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

  const displayLevel = revealStep
    ? revealStep.level
    : todayRun?.currentLevel || 1;
  const cardCount = displayLevel >= 9 ? 3 : 2;
  const oddsText = displayLevel >= 9 ? "33,333% (1/3)" : "50% (1/2)";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Cột trái: Sàn chơi Lật Thẻ */}
      <div className="lg:col-span-7 bg-white rounded-3xl border border-[#DFF0F1] shadow-sm overflow-hidden">
        <div className="p-5 bg-gradient-to-r from-[#102848] via-[#17465D] to-[#297E8B] text-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#F4D03F]">
                <Dices className="w-4 h-4" />
                Lật Thẻ May Rủi • 10 Level
              </div>
              <h3 className="text-lg font-extrabold mt-0.5">
                Lật đúng thẻ Vàng để lên cấp!
              </h3>
            </div>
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
                  title={
                    isFinalTwo
                      ? `Level ${lv} (3 thẻ - 33,333%)`
                      : `Level ${lv} (2 thẻ - 50/50)`
                  }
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
          {loading ? (
            <div className="py-12 text-center text-xs text-[#102848]/55">
              Đang tải dữ liệu vận may hôm nay...
            </div>
          ) : !todayRun ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-[#F4D03F] to-amber-500 text-[#102848] flex items-center justify-center mx-auto shadow-lg">
                <Sparkles className="w-10 h-10" />
              </div>
              <div className="max-w-sm mx-auto space-y-1.5">
                <h4 className="text-base font-extrabold text-[#102848]">
                  Thử vận may hôm nay của bạn!
                </h4>
                <p className="text-xs text-[#102848]/65 leading-relaxed">
                  Mỗi ngày chỉ có <b>1 lượt chơi duy nhất</b>. Lật trúng thẻ{" "}
                  <b>Vàng</b> sẽ leo lên cấp tiếp theo (tối đa 10 cấp), trượt là
                  dừng và chốt điểm đua Top!
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleStart}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-sm font-extrabold shadow-md transition transform hover:scale-[1.02] cursor-pointer disabled:opacity-50"
              >
                <Dices className="w-5 h-5" />
                Bắt đầu lượt chơi hôm nay
              </button>
            </div>
          ) : todayRun.status === "active" || revealStep ? (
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

              {/* Các lá bài để lật */}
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
            /* Đã hoàn thành lượt duy nhất trong ngày (won hoặc lost) */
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
                  <b className="text-[#0E7490] text-sm">+{todayRun.points} điểm</b>{" "}
                  • Lượt tiếp theo mở sau <b>00:00</b> ({countdown})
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
            </div>
          )}
        </div>
      </div>

      {/* Cột phải: Bảng Xếp Hạng May Rủi */}
      <div className="lg:col-span-5 bg-white rounded-3xl border border-[#DFF0F1] shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DFF0F1] flex items-center justify-between">
          <h3 className="font-extrabold text-sm text-[#102848] flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#D4A000]" />
            Bảng Xếp Hạng May Rủi
          </h3>
          <span className="text-[11px] font-bold text-[#36A6AA]">
            Đua Top Toàn Đội
          </span>
        </div>

        <div className="p-3 divide-y divide-[#F0F8F8] max-h-[520px] overflow-y-auto">
          {leaderboard.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#102848]/55">
              Chưa có ai lên bảng vàng. Hãy là người đầu tiên!
            </p>
          ) : (
            leaderboard.map((row, idx) => {
              const isMe = row.userId === currentUser?.id;
              return (
                <button
                  key={row.userId}
                  type="button"
                  onClick={() => openUserProfile(row.userId)}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition cursor-pointer ${
                    isMe ? "bg-[#E6F7F8]/80" : "hover:bg-[#F6FBFB]"
                  }`}
                >
                  <RankBadge index={idx} />
                  <img
                    src={row.avatarUrl}
                    alt={row.fullName}
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold text-[#102848] truncate">
                      {row.fullName}
                      {isMe && (
                        <span className="ml-1 text-[10px] text-[#36A6AA]">
                          (Bạn)
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#102848]/55 truncate">
                      Kỷ lục Lv.{row.bestLevel}/10
                      {row.totalClears > 0
                        ? ` • 👑 ${row.totalClears} lần phá đảo`
                        : ""}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-extrabold text-[#0E7490]">
                      {row.totalPoints}đ
                    </div>
                    <div className="text-[10px] text-[#102848]/45">
                      {row.totalRuns} ngày
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   GAME 2: SUDOKU ĐUA TOP (DỄ / TRUNG BÌNH / VÀO MÀ HÚP + 3 TRỢ GIÚP/NGÀY)
============================================================================ */
function SudokuGame() {
  const { currentUser, openUserProfile } = useApp();
  const { toast } = useUi();

  const [difficulty, setDifficulty] = useState<SudokuDifficulty>("easy");
  const [game, setGame] = useState<SudokuPuzzle>(() => generateSudoku("easy"));
  const [board, setBoard] = useState<number[]>(() => [...game.puzzle]);
  const [notes, setNotes] = useState<number[][]>(() =>
    Array.from({ length: 81 }, () => [])
  );
  const [hintedCells, setHintedCells] = useState<Set<number>>(() => new Set());
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [pencilMode, setPencilMode] = useState(false);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsedInGame, setHintsUsedInGame] = useState(0);
  const [isWon, setIsWon] = useState(false);
  const [lastPointsEarned, setLastPointsEarned] = useState<number | null>(null);

  const [hintsRemaining, setHintsRemaining] = useState(3);
  const [hintBusy, setHintBusy] = useState(false);
  const [lbFilter, setLbFilter] = useState<"all" | SudokuDifficulty>("all");
  const [leaderboard, setLeaderboard] = useState<SudokuLeaderRow[]>([]);
  const [countdown, setCountdown] = useState(getCountdownToVnMidnight());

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

  // Đồng hồ bấm giờ khi đang chơi
  useEffect(() => {
    if (isWon) return;
    const id = setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [isWon, game]);

  function startNewGame(nextDiff: SudokuDifficulty) {
    const fresh = generateSudoku(nextDiff);
    setDifficulty(nextDiff);
    setGame(fresh);
    setBoard([...fresh.puzzle]);
    setNotes(Array.from({ length: 81 }, () => []));
    setHintedCells(new Set());
    setSelectedIdx(null);
    setElapsedSec(0);
    setMistakes(0);
    setHintsUsedInGame(0);
    setIsWon(false);
    setLastPointsEarned(null);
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
            `🏆 Hoàn thành Sudoku (${DIFF_LABELS[diff].label})! +${data.pointsEarned} điểm`,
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
      for (let i = 0; i < 81; i++) {
        if (nextBoard[i] !== game.solution[i]) return;
      }
      setIsWon(true);
      submitVictory(difficulty, elapsedSec, nextMistakes, nextHintsUsed);
    },
    [game.solution, difficulty, elapsedSec, submitVictory]
  );

  const applyDigit = useCallback(
    (digit: number) => {
      if (isWon || selectedIdx === null) return;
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

      // Xóa ghi chú của ô vừa điền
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
      isWon,
      selectedIdx,
      game.puzzle,
      game.solution,
      hintedCells,
      board,
      pencilMode,
      mistakes,
      hintsUsedInGame,
      checkWinAndRecord,
    ]
  );

  // Điều khiển bằng bàn phím máy tính
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (isWon) return;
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
  }, [isWon, selectedIdx, applyDigit]);

  async function handleUseHint() {
    if (isWon || hintBusy) return;
    if (hintsRemaining <= 0) {
      toast(
        `Đã hết 3 lượt trợ giúp miễn phí hôm nay! Reset sau 00:00 (${countdown}).`,
        "error"
      );
      return;
    }

    // Ưu tiên ô đang chọn nếu trống/sai; ngược lại chọn ô trống/sai bất kỳ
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
    for (let i = 0; i < 81; i++) {
      const v = board[i];
      if (v >= 1 && v <= 9 && v === game.solution[i]) {
        counts[v]++;
      }
    }
    return counts;
  }, [board, game.solution]);

  const selectedVal = selectedIdx !== null ? board[selectedIdx] : 0;
  const selectedRow = selectedIdx !== null ? Math.floor(selectedIdx / 9) : -1;
  const selectedCol = selectedIdx !== null ? selectedIdx % 9 : -1;
  const selectedBox =
    selectedIdx !== null
      ? Math.floor(selectedRow / 3) * 3 + Math.floor(selectedCol / 3)
      : -1;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Cột trái: Bàn cờ Sudoku */}
      <div className="lg:col-span-7 bg-white rounded-3xl border border-[#DFF0F1] shadow-sm p-4 sm:p-5 space-y-4">
        {/* Chọn 3 cấp độ */}
        <div className="grid grid-cols-3 gap-2">
          {(["easy", "medium", "hardcore"] as SudokuDifficulty[]).map((d) => {
            const active = difficulty === d;
            const isHardcore = d === "hardcore";
            return (
              <button
                key={d}
                type="button"
                onClick={() => startNewGame(d)}
                className={`px-3 py-2.5 rounded-2xl border text-center transition cursor-pointer ${
                  active
                    ? isHardcore
                      ? "bg-gradient-to-r from-[#102848] to-rose-600 text-white border-transparent shadow-md"
                      : "bg-[#4DC0C4] text-white border-[#4DC0C4] shadow-sm"
                    : "bg-[#F8FCFC] border-[#DFF0F1] text-[#102848] hover:border-[#4DC0C4]"
                }`}
              >
                <div className="text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1">
                  {isHardcore && <Flame className="w-3.5 h-3.5 text-[#F4D03F]" />}
                  <span>{DIFF_LABELS[d].label}</span>
                </div>
                <div
                  className={`text-[10px] mt-0.5 hidden sm:block ${
                    active ? "text-white/85" : "text-[#102848]/55"
                  }`}
                >
                  {DIFF_LABELS[d].desc}
                </div>
              </button>
            );
          })}
        </div>

        {/* Thanh thông số ván chơi */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F4FAFA] border border-[#DFF0F1] rounded-2xl px-3.5 py-2.5 text-xs font-bold text-[#102848]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#4DC0C4]" />
              {formatTimer(elapsedSec)}
            </span>
            <span className="text-rose-600">Lỗi: {mistakes}</span>
            <span className="text-[#102848]/60 hidden sm:inline">
              Gợi ý gốc: {game.givensCount} ô
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-extrabold">
              💡 Trợ giúp hôm nay: {hintsRemaining}/3
            </span>
            <button
              type="button"
              onClick={() => startNewGame(difficulty)}
              title="Tạo bàn cờ mới"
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
                Chúc mừng! Bạn đã phá giải Sudoku ({DIFF_LABELS[difficulty].label})!
              </div>
              <div className="text-xs text-white/80 mt-0.5">
                Thời gian: <b>{formatTimer(elapsedSec)}</b> • Lỗi: <b>{mistakes}</b>
                {lastPointsEarned !== null && (
                  <>
                    {" "}
                    • Điểm cộng:{" "}
                    <b className="text-[#F4D03F]">+{lastPointsEarned}đ</b>
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => startNewGame(difficulty)}
              className="px-4 py-2 rounded-xl bg-[#F4D03F] text-[#102848] text-xs font-extrabold cursor-pointer"
            >
              Chơi ván mới
            </button>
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
              val !== 0 && selectedVal !== 0 && val === selectedVal && !isSelected;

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

            const cellNotes = notes[idx];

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
                      <span
                        key={n}
                        className="flex items-center justify-center"
                      >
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
            3 lượt trợ giúp miễn phí tự động làm mới lúc 00:00 mỗi ngày (còn{" "}
            {countdown})
          </p>
        </div>
      </div>

      {/* Cột phải: Bảng Xếp Hạng Sudoku */}
      <div className="lg:col-span-5 bg-white rounded-3xl border border-[#DFF0F1] shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-[#DFF0F1] space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm text-[#102848] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#D4A000]" />
              Bảng Xếp Hạng Sudoku
            </h3>
          </div>
          <div className="flex flex-wrap gap-1">
            {(["all", "easy", "medium", "hardcore"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setLbFilter(f)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  lbFilter === f
                    ? f === "hardcore"
                      ? "bg-rose-600 text-white"
                      : "bg-[#102848] text-white"
                    : "bg-[#F4FAFA] text-[#102848]/70 hover:bg-[#E6F7F8]"
                }`}
              >
                {f === "all"
                  ? "Tất cả"
                  : f === "hardcore"
                  ? "🔥 Vào mà húp"
                  : DIFF_LABELS[f].label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 divide-y divide-[#F0F8F8] max-h-[540px] overflow-y-auto">
          {leaderboard.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#102848]/55">
              Chưa có kỷ lục nào ở mục này. Hoàn thành 1 ván để lên Top ngay!
            </p>
          ) : (
            leaderboard.map((row, idx) => {
              const isMe = row.userId === currentUser?.id;
              return (
                <button
                  key={row.userId}
                  type="button"
                  onClick={() => openUserProfile(row.userId)}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition cursor-pointer ${
                    isMe ? "bg-[#E6F7F8]/80" : "hover:bg-[#F6FBFB]"
                  }`}
                >
                  <RankBadge index={idx} />
                  <img
                    src={row.avatarUrl}
                    alt={row.fullName}
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold text-[#102848] truncate">
                      {row.fullName}
                      {isMe && (
                        <span className="ml-1 text-[10px] text-[#36A6AA]">
                          (Bạn)
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#102848]/55 truncate">
                      {row.gamesWon} ván thắng • Nhanh nhất:{" "}
                      <b>{formatTimer(row.bestTimeSec)}</b>
                      {row.hardcoreWins > 0 ? ` • 🔥 ${row.hardcoreWins}` : ""}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-extrabold text-[#0E7490]">
                      {row.totalPoints}đ
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   MAIN GAMES VIEW
============================================================================ */
export function GamesView() {
  const [activeGame, setActiveGame] = useState<"luck" | "sudoku">("luck");

  return (
    <div className="space-y-5">
      {/* Banner + Tab chọn 2 trò chơi */}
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
              Lưu điểm xếp hạng trực tiếp cùng đồng nghiệp An Viet Media
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-[#F4FAFA] p-1.5 rounded-2xl border border-[#DFF0F1]">
          <button
            type="button"
            onClick={() => setActiveGame("luck")}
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
            onClick={() => setActiveGame("sudoku")}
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

      {activeGame === "luck" ? <LuckCardGame /> : <SudokuGame />}
    </div>
  );
}
