"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Delete, CornerDownLeft, Flame, Lock, Timer } from "lucide-react";
import { soundEngine } from "../audio";
import { lookupVietnameseMeaning } from "../data/bilingualVocab";
import { AvatarBadge } from "@/components/AvatarBadge";
import type { DifficultyLevel, RoomPlayerView } from "@/types/game";

const KB_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "DEL"],
];

interface GuessResult {
  word: string;
  colors: ("G" | "Y" | "B")[];
}

interface CipherRaceArenaProps {
  mode: string; // "sprint" | "streak"
  difficulty: DifficultyLevel;
  wordLength: number;
  hardMode: boolean;
  roundTimeLimitSec?: number | null;
  isMultiplayer: boolean;
  selfPlayerId: string;
  players?: RoomPlayerView[];
  totalRounds?: number;
  onGuess: (word: string) => Promise<{
    ok: boolean;
    error?: string;
    colors?: ("G" | "Y" | "B")[];
    solved?: boolean;
    failed?: boolean;
    revealed?: string;
    points?: number;
    streak?: number;
  }>;
  onSoloFinish?: (payload: {
    score: number;
    wpm: number;
    accuracy: number;
    elapsedMs: number;
    streak: number;
  }) => void;
}

export function CipherRaceArena({
  mode,
  difficulty,
  wordLength,
  hardMode,
  roundTimeLimitSec = null,
  isMultiplayer,
  selfPlayerId,
  players = [],
  totalRounds = 3,
  onGuess,
  onSoloFinish,
}: CipherRaceArenaProps) {
  const [rows, setRows] = useState<GuessResult[]>([]);
  const [currentGuess, setCurrentGuess] = useState("");
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [startTime] = useState(() => Date.now());
  const [roundTimer, setRoundTimer] = useState(roundTimeLimitSec || 0);
  const [message, setMessage] = useState<{ text: string; tone: "ok" | "err" | "info" } | null>(null);
  const [shake, setShake] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  // Per-round countdown on Mythic difficulty
  useEffect(() => {
    if (!roundTimeLimitSec || done) return;
    setRoundTimer(roundTimeLimitSec);
    const iv = setInterval(() => {
      setRoundTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(iv);
  }, [roundIdx, roundTimeLimitSec, done]);

  const submitCurrentGuess = useCallback(async () => {
    if (busy || done) return;
    if (currentGuess.length !== wordLength) {
      soundEngine.playError();
      setShake(true);
      setTimeout(() => setShake(false), 300);
      setMessage({ text: `Cần nhập đủ ${wordLength} chữ cái Tiếng Anh.`, tone: "err" });
      return;
    }

    setBusy(true);
    const res = await onGuess(currentGuess);
    setBusy(false);

    if (!res.ok) {
      soundEngine.playError();
      setShake(true);
      setTimeout(() => setShake(false), 320);
      setMessage({ text: res.error || "Từ không hợp lệ", tone: "err" });
      return;
    }

    soundEngine.playTileFlip();
    const nextRows = [...rows, { word: currentGuess, colors: res.colors || [] }];
    setRows(nextRows);
    setCurrentGuess("");

    if (res.solved) {
      soundEngine.playAccept();
      const gained = res.points || Math.max(120, 420 - (nextRows.length - 1) * 55);
      const nextScore = score + gained;
      const nextStreak = res.streak ?? streak + 1;
      setScore(nextScore);
      setStreak(nextStreak);
      setMaxStreak((m) => Math.max(m, nextStreak));
      const vi = res.revealed ? lookupVietnameseMeaning(res.revealed) : undefined;
      setMessage({
        text: `ĐOÁN TRÚNG "${res.revealed}"${vi ? ` — ${vi.vi}` : ""}! +${gained} đ`,
        tone: "ok",
      });

      if (mode === "sprint" && roundIdx + 1 >= totalRounds) {
        setDone(true);
        if (!isMultiplayer && onSoloFinish) {
          onSoloFinish({
            score: nextScore,
            wpm: 0,
            accuracy: 100,
            elapsedMs: Date.now() - startTime,
            streak: nextStreak,
          });
        }
      } else {
        setTimeout(() => {
          setRows([]);
          setRoundIdx((r) => r + 1);
          setMessage(null);
        }, 900);
      }
    } else if (res.failed) {
      soundEngine.playError();
      setStreak(0);
      const vi = res.revealed ? lookupVietnameseMeaning(res.revealed) : undefined;
      setMessage({
        text: `Hết lượt! Đáp án là "${res.revealed || "???"}"${vi ? ` (${vi.vi})` : ""}.`,
        tone: "err",
      });
      if (mode === "streak" || roundIdx + 1 >= totalRounds) {
        setDone(true);
        if (!isMultiplayer && onSoloFinish) {
          onSoloFinish({
            score,
            wpm: 0,
            accuracy: nextRows.length > 0 ? 75 : 50,
            elapsedMs: Date.now() - startTime,
            streak: maxStreak,
          });
        }
      } else {
        setTimeout(() => {
          setRows([]);
          setRoundIdx((r) => r + 1);
          setMessage(null);
        }, 1200);
      }
    }
  }, [
    busy,
    done,
    currentGuess,
    wordLength,
    onGuess,
    rows,
    score,
    streak,
    maxStreak,
    mode,
    roundIdx,
    totalRounds,
    isMultiplayer,
    onSoloFinish,
    startTime,
  ]);

  const handleKeyPress = useCallback(
    (key: string) => {
      if (busy || done) return;
      if (key === "ENTER") {
        void submitCurrentGuess();
        return;
      }
      if (key === "DEL" || key === "BACKSPACE") {
        setCurrentGuess((g) => g.slice(0, -1));
        return;
      }
      if (/^[A-Z]$/.test(key) && currentGuess.length < wordLength) {
        soundEngine.playKey();
        setCurrentGuess((g) => g + key);
      }
    },
    [busy, done, submitCurrentGuess, currentGuess.length, wordLength]
  );

  useEffect(() => {
    const onWinKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (e.key === "Enter") {
        e.preventDefault();
        handleKeyPress("ENTER");
      } else if (e.key === "Backspace") {
        handleKeyPress("DEL");
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        handleKeyPress(e.key.toUpperCase());
      }
    };
    window.addEventListener("keydown", onWinKey);
    return () => window.removeEventListener("keydown", onWinKey);
  }, [handleKeyPress]);

  // Compute keyboard letter colors
  const keyColors = useMemo(() => {
    const map: Record<string, "G" | "Y" | "B"> = {};
    for (const r of rows) {
      for (let i = 0; i < r.word.length; i++) {
        const ch = r.word[i];
        const col = r.colors[i];
        if (col === "G") map[ch] = "G";
        else if (col === "Y" && map[ch] !== "G") map[ch] = "Y";
        else if (!map[ch]) map[ch] = "B";
      }
    }
    return map;
  }, [rows]);

  const tileColorClass = (c?: "G" | "Y" | "B") => {
    if (c === "G") return "bg-emerald-500 border-emerald-400 text-slate-950 shadow-[0_0_12px_rgba(52,211,153,0.45)]";
    if (c === "Y") return "bg-amber-400 border-amber-300 text-slate-950 shadow-[0_0_10px_rgba(251,191,36,0.35)]";
    if (c === "B") return "bg-slate-800 border-slate-700 text-slate-400";
    return "bg-slate-950/70 border-slate-700/80 text-white";
  };

  const rivals = players.filter((p) => p.playerId !== selfPlayerId);

  return (
    <div className={`grid gap-6 ${isMultiplayer && rivals.length > 0 ? "lg:grid-cols-[1fr_280px]" : ""}`}>
      <div className="space-y-4">
        {/* Top Info */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="avh-card rounded-xl px-3 py-1.5 text-xs font-bold text-amber-300">
              {mode === "streak" ? `Từ #${roundIdx + 1}` : `Vòng ${Math.min(roundIdx + 1, totalRounds)}/${totalRounds}`}
            </span>
            <span className="avh-card rounded-xl px-3 py-1.5 text-xs font-bold text-slate-200">
              {wordLength} chữ cái
            </span>
            {hardMode && (
              <span className="flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-xs font-bold text-rose-300">
                <Lock className="h-3 w-3" /> CHẾ ĐỘ KHÓ
              </span>
            )}
            {roundTimeLimitSec && (
              <span className="flex items-center gap-1 rounded-xl border border-violet-400/35 bg-violet-500/15 px-2.5 py-1 font-mono-code text-xs font-bold text-violet-200">
                <Timer className="h-3.5 w-3.5" /> {roundTimer}s
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <span className="flex items-center gap-1 text-amber-300">
              <Flame className="h-3.5 w-3.5" /> Chuỗi {streak}
            </span>
            <span className="font-display text-lg font-bold text-cyan-300">{score} Đ</span>
          </div>
        </div>

        {/* Tile Grid */}
        <div className={`avh-card flex flex-col items-center rounded-3xl p-5 sm:p-7 ${shake ? "animate-shake" : ""}`}>
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, rIdx) => {
              const submitted = rows[rIdx];
              const isCurrent = rIdx === rows.length && !done;
              return (
                <div key={rIdx} className="flex gap-2">
                  {Array.from({ length: wordLength }).map((__, cIdx) => {
                    const ch = submitted
                      ? submitted.word[cIdx]
                      : isCurrent
                      ? currentGuess[cIdx] || ""
                      : "";
                    const col = submitted ? submitted.colors[cIdx] : undefined;
                    return (
                      <div
                        key={cIdx}
                        style={{ animationDelay: submitted ? `${cIdx * 55}ms` : undefined }}
                        className={`flex h-11 w-11 items-center justify-center rounded-xl border-2 font-display text-xl font-bold transition sm:h-13 sm:w-13 sm:text-2xl ${tileColorClass(col)} ${
                          submitted ? "animate-tile-flip" : ch ? "scale-105 border-cyan-400/70" : ""
                        }`}
                      >
                        {ch}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {message && (
            <div
              className={`mt-4 text-xs font-bold ${
                message.tone === "ok"
                  ? "text-emerald-300"
                  : message.tone === "err"
                  ? "text-rose-400"
                  : "text-cyan-300"
              }`}
            >
              {message.text}
            </div>
          )}

          {/* Finish button in Solo Streak if player wants to cash out */}
          {!isMultiplayer && mode === "streak" && !done && (
            <button
              type="button"
              onClick={() => {
                setDone(true);
                onSoloFinish?.({
                  score,
                  wpm: 0,
                  accuracy: score > 0 ? 92 : 60,
                  elapsedMs: Date.now() - startTime,
                  streak: maxStreak,
                });
              }}
              className="mt-4 rounded-xl border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold text-slate-300 hover:border-amber-400/40 hover:text-amber-200"
            >
              Dừng &amp; Nhận Thưởng ({score} đ)
            </button>
          )}
        </div>

        {/* On-Screen Keyboard */}
        <div className="space-y-1.5">
          {KB_ROWS.map((row, ri) => (
            <div key={ri} className="flex justify-center gap-1.5">
              {row.map((key) => {
                const status = keyColors[key];
                const isWide = key === "ENTER" || key === "DEL";
                const cls =
                  status === "G"
                    ? "bg-emerald-500 text-slate-950 border-emerald-400"
                    : status === "Y"
                    ? "bg-amber-400 text-slate-950 border-amber-300"
                    : status === "B"
                    ? "bg-slate-900 text-slate-500 border-slate-800"
                    : "bg-slate-800/90 text-slate-100 border-white/10 hover:bg-slate-700";
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleKeyPress(key)}
                    className={`flex h-11 items-center justify-center rounded-xl border text-xs font-bold transition active:scale-95 ${cls} ${
                      isWide ? "px-3 sm:px-4" : "w-8 sm:w-10"
                    }`}
                  >
                    {key === "DEL" ? (
                      <Delete className="h-4 w-4" />
                    ) : key === "ENTER" ? (
                      <CornerDownLeft className="h-4 w-4" />
                    ) : (
                      key
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* Live Rival Mini Color Grids */}
      {isMultiplayer && rivals.length > 0 && (
        <div className="avh-card space-y-4 rounded-3xl p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Bảng màu trực tiếp đối thủ
          </div>
          {rivals.map((p) => {
            const pRounds = Array.isArray(p.meta?.rounds)
              ? (p.meta.rounds as { colors: ("G" | "Y" | "B")[][]; solved: boolean }[])
              : [];
            const activeRound = pRounds[pRounds.length - 1];
            return (
              <div key={p.playerId} className="rounded-2xl border border-white/5 bg-slate-950/60 p-3">
                <div className="flex items-center gap-2">
                  <AvatarBadge avatarId={p.avatarId} accentColor={p.accentColor} frameId={p.frameId} size="xs" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-slate-200">{p.displayName}</div>
                    <div className="text-[11px] text-amber-300">{Math.round(p.score)} pts</div>
                  </div>
                </div>
                <div className="mt-2.5 space-y-1">
                  {Array.from({ length: 6 }).map((_, rIdx) => {
                    const cRow = activeRound?.colors?.[rIdx] || [];
                    return (
                      <div key={rIdx} className="flex gap-1">
                        {Array.from({ length: wordLength }).map((__, cIdx) => {
                          const c = cRow[cIdx];
                          const bg =
                            c === "G"
                              ? "bg-emerald-500"
                              : c === "Y"
                              ? "bg-amber-400"
                              : c === "B"
                              ? "bg-slate-600"
                              : "bg-slate-900";
                          return <span key={cIdx} className={`h-3 flex-1 rounded-sm ${bg}`} />;
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
