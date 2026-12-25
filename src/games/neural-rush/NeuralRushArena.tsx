"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Brain, Flame, Heart, Timer, Zap } from "lucide-react";
import { soundEngine } from "../audio";
import { mulberry32 } from "../registry";
import { AvatarBadge } from "@/components/AvatarBadge";
import type { DifficultyLevel, RoomPlayerView } from "@/types/game";

type Challenge =
  | {
      kind: "stroop";
      prompt: string;
      word: string;
      inkHex: string;
      options: { label: string; value: string; hex: string }[];
      answer: string;
      reverse: boolean;
    }
  | {
      kind: "math";
      prompt: string;
      leftLabel: string;
      rightLabel: string;
      answer: "L" | "R";
    }
  | {
      kind: "reflex";
      prompt: string;
      direction: "UP" | "DOWN" | "LEFT" | "RIGHT";
    }
  | {
      kind: "memory";
      prompt: string;
      gridSize: number;
      targets: number[];
    };

const COLORS = [
  { name: "RED", hex: "#fb7185" },
  { name: "CYAN", hex: "#22d3ee" },
  { name: "GREEN", hex: "#34d399" },
  { name: "GOLD", hex: "#fbbf24" },
];

function buildChallenge(seed: number, wave: number, difficulty: DifficultyLevel): Challenge {
  const rng = mulberry32(seed + wave * 733 + difficulty * 97);
  const pick = wave % 4;

  if (pick === 1) {
    // Stroop Trap
    const wordIdx = Math.floor(rng() * COLORS.length);
    let inkIdx = Math.floor(rng() * COLORS.length);
    if (inkIdx === wordIdx) inkIdx = (inkIdx + 1) % COLORS.length;
    const askColor = rng() > 0.45;
    const reverse = difficulty >= 4 && rng() > 0.65;
    const effectiveAskColor = reverse ? !askColor : askColor;
    return {
      kind: "stroop",
      prompt: reverse
        ? askColor
          ? "ĐẢO NGƯỢC! BẤM TÊN CHỮ VIẾT (BỎ QUA MÀU)"
          : "ĐẢO NGƯỢC! BẤM MÀU MỰC CỦA CHỮ"
        : askColor
        ? "BẤM ĐÚNG MÀU MỰC CỦA CHỮ"
        : "BẤM ĐÚNG NGHĨA TÊN CHỮ",
      word: COLORS[wordIdx].name,
      inkHex: COLORS[inkIdx].hex,
      options: COLORS.map((c) => ({ label: c.name, value: c.name, hex: c.hex })),
      answer: effectiveAskColor ? COLORS[inkIdx].name : COLORS[wordIdx].name,
      reverse,
    };
  }

  if (pick === 2) {
    // Speed Compare / Math
    const a = 4 + Math.floor(rng() * (8 + difficulty * 4));
    const b = 3 + Math.floor(rng() * (6 + difficulty * 2));
    const valA = a * b;
    const offset = (rng() > 0.5 ? 1 : -1) * (1 + Math.floor(rng() * Math.max(3, 10 - difficulty)));
    const valB = Math.max(1, valA + offset);
    const swap = rng() > 0.5;
    const c = 2 + Math.floor(rng() * 5);
    const d = Math.round(valB / c);
    const rightExpr = difficulty >= 3 ? `${c} × ${d} + ${valB - c * d}` : `${valB}`;
    return {
      kind: "math",
      prompt: "CHỌN PHÉP TÍNH CÓ GIÁ TRỊ LỚN HƠN",
      leftLabel: swap ? rightExpr : `${a} × ${b}`,
      rightLabel: swap ? `${a} × ${b}` : rightExpr,
      answer: swap ? (valB > valA ? "L" : "R") : valA > valB ? "L" : "R",
    };
  }

  if (pick === 3) {
    // Arrow Reflex
    const dirs: ("UP" | "DOWN" | "LEFT" | "RIGHT")[] = ["UP", "DOWN", "LEFT", "RIGHT"];
    const dir = dirs[Math.floor(rng() * dirs.length)];
    return {
      kind: "reflex",
      prompt: "NHẤN PHÍM MŨI TÊN / W A S D",
      direction: dir,
    };
  }

  // Memory Matrix
  const gridSize = difficulty >= 5 ? 5 : difficulty >= 3 ? 4 : 3;
  const total = gridSize * gridSize;
  const targetCount = Math.min(total - 2, 3 + Math.floor(difficulty * 0.8) + Math.min(3, Math.floor(wave / 6)));
  const pool = Array.from({ length: total }, (_, i) => i);
  const targets: number[] = [];
  for (let i = 0; i < targetCount; i++) {
    const idx = Math.floor(rng() * pool.length);
    targets.push(pool.splice(idx, 1)[0]);
  }
  return {
    kind: "memory",
    prompt: "GHI NHỚ & BẤM LẠI CÁC Ô PHÁT SÁNG",
    gridSize,
    targets,
  };
}

interface NeuralRushArenaProps {
  difficulty: DifficultyLevel;
  seed: number;
  isMultiplayer: boolean;
  selfPlayerId: string;
  startingHp?: number;
  timeLimitSec?: number;
  players?: RoomPlayerView[];
  onWaveUpdate?: (payload: {
    score: number;
    hp: number;
    combo: number;
    wave: number;
    avgReactionMs: number;
    accuracy: number;
  }) => void;
  onSoloFinish?: (payload: {
    score: number;
    wpm: number;
    accuracy: number;
    elapsedMs: number;
    streak: number;
  }) => void;
}

export function NeuralRushArena({
  difficulty,
  seed,
  isMultiplayer,
  selfPlayerId,
  startingHp = 100,
  timeLimitSec = 60,
  players = [],
  onWaveUpdate,
  onSoloFinish,
}: NeuralRushArenaProps) {
  const startMsRef = useRef(Date.now());
  const waveStartRef = useRef(Date.now());
  const finishedRef = useRef(false);
  const reactionsRef = useRef<number[]>([]);

  const [wave, setWave] = useState(1);
  const [score, setScore] = useState(0);
  const [hp, setHp] = useState(startingHp);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [hits, setHits] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [avgMs, setAvgMs] = useState(0);
  const [flashMsg, setFlashMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const challenge = buildChallenge(seed, wave, difficulty);
  const waveLimitMs = Math.max(1600, (4400 - difficulty * 550) + (challenge.kind === "memory" ? 3200 : 0));
  const [waveRemainingMs, setWaveRemainingMs] = useState(waveLimitMs);
  const [matchTimeLeft, setMatchTimeLeft] = useState(timeLimitSec);

  // Memory matrix state
  const [showingMemory, setShowingMemory] = useState(false);
  const [pickedTiles, setPickedTiles] = useState<number[]>([]);

  useEffect(() => {
    waveStartRef.current = Date.now();
    setWaveRemainingMs(waveLimitMs);
    setPickedTiles([]);
    if (challenge.kind === "memory") {
      setShowingMemory(true);
      const t = setTimeout(() => {
        setShowingMemory(false);
        waveStartRef.current = Date.now();
      }, 1050);
      return () => clearTimeout(t);
    } else {
      setShowingMemory(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wave, difficulty, seed]);

  const finishRun = useCallback(
    (finalScore: number, finalAcc: number, finalStreak: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      if (!isMultiplayer && onSoloFinish) {
        soundEngine.playVictory();
        onSoloFinish({
          score: finalScore,
          wpm: 0,
          accuracy: finalAcc,
          elapsedMs: Date.now() - startMsRef.current,
          streak: finalStreak,
        });
      }
    },
    [isMultiplayer, onSoloFinish]
  );

  const recordOutcome = useCallback(
    (ok: boolean) => {
      if (finishedRef.current) return;
      const reactMs = Math.max(120, Date.now() - waveStartRef.current);
      const nextAttempts = attempts + 1;
      const nextHits = hits + (ok ? 1 : 0);
      const nextAcc = Math.round((nextHits / nextAttempts) * 100);
      let nextScore = score;
      let nextHp = hp;
      let nextCombo = combo;
      let nextMaxCombo = maxCombo;

      if (ok) {
        soundEngine.playCombo(combo + 1);
        reactionsRef.current.push(reactMs);
        const avg = Math.round(
          reactionsRef.current.reduce((a, b) => a + b, 0) / reactionsRef.current.length
        );
        setAvgMs(avg);
        nextCombo += 1;
        if (nextCombo > nextMaxCombo) nextMaxCombo = nextCombo;
        const speedBonus = Math.max(0, Math.round((waveLimitMs - reactMs) / 40));
        const pts = 50 + difficulty * 18 + nextCombo * 8 + speedBonus;
        nextScore += pts;
        setFlashMsg({ text: `+${pts} (${reactMs}ms)`, ok: true });
      } else {
        soundEngine.playError();
        nextCombo = 0;
        nextHp = Math.max(0, nextHp - 22);
        setFlashMsg({ text: "TRƯỢT! -22 HP", ok: false });
      }

      setAttempts(nextAttempts);
      setHits(nextHits);
      setScore(nextScore);
      setHp(nextHp);
      setCombo(nextCombo);
      setMaxCombo(nextMaxCombo);

      const nextWave = wave + 1;
      onWaveUpdate?.({
        score: nextScore,
        hp: nextHp,
        combo: nextCombo,
        wave: nextWave,
        avgReactionMs: avgMs || reactMs,
        accuracy: nextAcc,
      });

      if (nextHp <= 0) {
        finishRun(nextScore, nextAcc, nextMaxCombo);
      } else {
        setTimeout(() => {
          setFlashMsg(null);
          setWave(nextWave);
        }, 200);
      }
    },
    [attempts, hits, score, hp, combo, maxCombo, wave, difficulty, waveLimitMs, avgMs, onWaveUpdate, finishRun]
  );

  // Timers
  useEffect(() => {
    const iv = setInterval(() => {
      if (finishedRef.current) return;
      if (isMultiplayer) {
        const left = Math.max(0, Math.ceil(timeLimitSec - (Date.now() - startMsRef.current) / 1000));
        setMatchTimeLeft(left);
      }
      if (!showingMemory) {
        setWaveRemainingMs((prev) => {
          const next = prev - 80;
          if (next <= 0) {
            recordOutcome(false);
            return waveLimitMs;
          }
          return next;
        });
      }
    }, 80);
    return () => clearInterval(iv);
  }, [isMultiplayer, timeLimitSec, showingMemory, recordOutcome, waveLimitMs]);

  // Arrow/WASD keyboard handler for Reflex waves
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (challenge.kind !== "reflex" || finishedRef.current) return;
      const map: Record<string, "UP" | "DOWN" | "LEFT" | "RIGHT"> = {
        ArrowUp: "UP",
        KeyW: "UP",
        ArrowDown: "DOWN",
        KeyS: "DOWN",
        ArrowLeft: "LEFT",
        KeyA: "LEFT",
        ArrowRight: "RIGHT",
        KeyD: "RIGHT",
      };
      const dir = map[e.code];
      if (!dir) return;
      e.preventDefault();
      recordOutcome(dir === challenge.direction);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [challenge, recordOutcome]);

  const handleMemoryTileClick = (idx: number) => {
    if (challenge.kind !== "memory" || showingMemory || pickedTiles.includes(idx)) return;
    if (!challenge.targets.includes(idx)) {
      recordOutcome(false);
      return;
    }
    soundEngine.playKey();
    const next = [...pickedTiles, idx];
    setPickedTiles(next);
    if (next.length >= challenge.targets.length) {
      recordOutcome(true);
    }
  };

  return (
    <div className="space-y-5">
      {/* Telemetry */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="avh-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>ĐỢT (WAVE)</span>
            <Brain className="h-3.5 w-3.5 text-violet-400" />
          </div>
          <div className="font-display mt-1 text-2xl font-bold text-violet-300">#{wave}</div>
        </div>
        <div className="avh-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>HP</span>
            <Heart className="h-3.5 w-3.5 text-rose-400" />
          </div>
          <div className="font-display mt-1 text-2xl font-bold text-rose-300">{hp}</div>
        </div>
        <div className="avh-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>ĐIỂM / CHUỖI</span>
            <Flame className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="font-display mt-1 text-2xl font-bold text-cyan-300">
            {score} <span className="text-sm text-amber-300">({combo}x)</span>
          </div>
        </div>
        <div className="avh-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{isMultiplayer ? "THỜI GIAN" : "PHẢN XẠ TB"}</span>
            {isMultiplayer ? <Timer className="h-3.5 w-3.5 text-emerald-400" /> : <Zap className="h-3.5 w-3.5 text-emerald-400" />}
          </div>
          <div className="font-display mt-1 text-2xl font-bold text-emerald-300">
            {isMultiplayer ? `${matchTimeLeft}s` : avgMs ? `${avgMs}ms` : "--"}
          </div>
        </div>
      </div>

      {/* Multiplayer Standings */}
      {isMultiplayer && players.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {players.map((p) => (
            <div
              key={p.playerId}
              className={`avh-card flex items-center gap-2 rounded-2xl p-2.5 ${
                p.playerId === selfPlayerId ? "border-violet-400/50" : ""
              } ${!p.isAlive ? "opacity-40 grayscale" : ""}`}
            >
              <AvatarBadge avatarId={p.avatarId} accentColor={p.accentColor} frameId={p.frameId} size="xs" />
              <div className="min-w-0 flex-1 text-xs">
                <div className="truncate font-bold text-slate-100">{p.displayName}</div>
                <div className="font-mono-code text-[11px] text-cyan-300">
                  {Math.round(p.score)} • {p.hp}HP
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Main Cognitive Stage */}
      <div className="avh-card relative overflow-hidden rounded-3xl p-6 sm:p-10 text-center">
        {/* Wave fuse bar */}
        <div className="mb-6 h-2 w-full overflow-hidden rounded-full bg-slate-900">
          <div
            className="h-full bg-gradient-to-r from-violet-500 via-cyan-400 to-emerald-400 transition-all duration-75"
            style={{ width: `${Math.max(0, Math.min(100, (waveRemainingMs / waveLimitMs) * 100))}%` }}
          />
        </div>

        <div className="text-xs font-bold uppercase tracking-widest text-violet-300">
          {challenge.prompt}
        </div>

        {flashMsg && (
          <div
            className={`animate-pop mt-2 text-sm font-bold ${
              flashMsg.ok ? "text-emerald-300" : "text-rose-400"
            }`}
          >
            {flashMsg.text}
          </div>
        )}

        {/* STROOP TRAP */}
        {challenge.kind === "stroop" && (
          <div className="mt-6 space-y-6">
            <div
              className="font-display text-6xl font-extrabold tracking-wider sm:text-7xl"
              style={{ color: challenge.inkHex }}
            >
              {challenge.word}
            </div>
            <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
              {challenge.options.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => recordOutcome(opt.value === challenge.answer)}
                  className="rounded-2xl border border-white/15 bg-slate-900/80 py-3.5 font-display text-base font-bold text-white transition hover:scale-[1.02] hover:border-cyan-400/50 active:scale-95"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* SPEED MATH COMPARE */}
        {challenge.kind === "math" && (
          <div className="mx-auto mt-8 grid max-w-lg grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => recordOutcome(challenge.answer === "L")}
              className="rounded-3xl border border-cyan-400/35 bg-cyan-500/10 py-10 font-display text-3xl font-bold text-cyan-200 transition hover:scale-[1.03] hover:bg-cyan-500/20 active:scale-95"
            >
              {challenge.leftLabel}
            </button>
            <button
              type="button"
              onClick={() => recordOutcome(challenge.answer === "R")}
              className="rounded-3xl border border-violet-400/35 bg-violet-500/10 py-10 font-display text-3xl font-bold text-violet-200 transition hover:scale-[1.03] hover:bg-violet-500/20 active:scale-95"
            >
              {challenge.rightLabel}
            </button>
          </div>
        )}

        {/* ARROW REFLEX */}
        {challenge.kind === "reflex" && (
          <div className="mt-6 flex flex-col items-center gap-6">
            <div className="flex h-28 w-28 items-center justify-center rounded-3xl border-2 border-cyan-400/60 bg-cyan-500/15 shadow-[0_0_32px_rgba(34,211,238,0.35)]">
              {challenge.direction === "UP" && <ArrowUp className="h-14 w-14 text-cyan-300" />}
              {challenge.direction === "DOWN" && <ArrowDown className="h-14 w-14 text-cyan-300" />}
              {challenge.direction === "LEFT" && <ArrowLeft className="h-14 w-14 text-cyan-300" />}
              {challenge.direction === "RIGHT" && <ArrowRight className="h-14 w-14 text-cyan-300" />}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div />
              <button
                type="button"
                onClick={() => recordOutcome(challenge.direction === "UP")}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-slate-800 hover:bg-slate-700"
              >
                <ArrowUp className="h-5 w-5" />
              </button>
              <div />
              <button
                type="button"
                onClick={() => recordOutcome(challenge.direction === "LEFT")}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-slate-800 hover:bg-slate-700"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => recordOutcome(challenge.direction === "DOWN")}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-slate-800 hover:bg-slate-700"
              >
                <ArrowDown className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => recordOutcome(challenge.direction === "RIGHT")}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-slate-800 hover:bg-slate-700"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}

        {/* MEMORY MATRIX */}
        {challenge.kind === "memory" && (
          <div className="mt-6 flex flex-col items-center">
            <div className="mb-3 text-xs font-semibold text-amber-300">
              {showingMemory ? "Ghi nhớ vị trí các ô sáng..." : `Chọn ${challenge.targets.length - pickedTiles.length} ô còn lại`}
            </div>
            <div
              className="grid gap-2"
              style={{
                gridTemplateColumns: `repeat(${challenge.gridSize}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: challenge.gridSize * challenge.gridSize }).map((_, idx) => {
                const isLit = showingMemory && challenge.targets.includes(idx);
                const isPicked = pickedTiles.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={showingMemory}
                    onClick={() => handleMemoryTileClick(idx)}
                    className={`h-13 w-13 rounded-xl border transition sm:h-15 sm:w-15 ${
                      isLit
                        ? "border-cyan-300 bg-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.65)]"
                        : isPicked
                        ? "border-emerald-300 bg-emerald-500/70"
                        : "border-white/10 bg-slate-900/90 hover:border-violet-400/50"
                    }`}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
