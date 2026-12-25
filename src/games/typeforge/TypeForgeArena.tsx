"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bomb, Flame, RotateCcw, Shield, Skull, Swords, Timer, Trophy, Zap } from "lucide-react";
import { soundEngine } from "../audio";
import { AvatarBadge } from "@/components/AvatarBadge";
import type { DifficultyLevel, RoomPlayerView } from "@/types/game";

interface AttackItem {
  id: string;
  fromPlayerId: string;
  targetPlayerId: string;
  word: string;
  damage: number;
}

export interface TypeForgeFinishPayload {
  score: number;
  wpm: number;
  accuracy: number;
  elapsedMs: number;
  charCount: number;
  keystrokeStdDev: number;
  combo: number;
  damageDealt: number;
}

interface TypeForgeArenaProps {
  mode: string; // "race" | "battle" | "boss"
  difficulty: DifficultyLevel;
  promptText: string;
  isMultiplayer: boolean;
  selfPlayerId: string;
  players?: RoomPlayerView[];
  bossName?: string;
  bossMaxHp?: number;
  bossHp?: number;
  timeLimitSec?: number;
  attacks?: AttackItem[];
  pveBossDmgMult?: number;
  onProgress?: (payload: {
    progressPct: number;
    wpm: number;
    accuracy: number;
    combo: number;
    hp: number;
    score: number;
    damageDelta?: number;
  }) => void;
  onAttack?: (targetId: string) => void;
  onClearAttack?: (attackId: string) => void;
  onFinish: (payload: TypeForgeFinishPayload) => void;
  onRestartSolo?: () => void;
}

export function TypeForgeArena({
  mode,
  difficulty,
  promptText,
  isMultiplayer,
  selfPlayerId,
  players = [],
  bossName = "Iron Golem Mk.2",
  bossMaxHp = 1000,
  bossHp: propBossHp,
  timeLimitSec = 90,
  attacks = [],
  pveBossDmgMult = 1,
  onProgress,
  onAttack,
  onClearAttack,
  onFinish,
  onRestartSolo,
}: TypeForgeArenaProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const startTimeRef = useRef<number | null>(null);
  const intervalsRef = useRef<number[]>([]);
  const lastKeyTimeRef = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const lastSyncRef = useRef(0);
  const pendingDamageRef = useRef(0);
  const handledAttacksRef = useRef<Set<string>>(new Set());

  const [typed, setTyped] = useState("");
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [errorCount, setErrorCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [hp, setHp] = useState(100);
  const [localBossHp, setLocalBossHp] = useState(bossMaxHp);
  const [damageDealt, setDamageDealt] = useState(0);
  const [dmgPopups, setDmgPopups] = useState<{ id: number; text: string; crit: boolean }[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [shake, setShake] = useState(false);

  // Active incoming Word Bomb in Survival Battle
  const [activeBomb, setActiveBomb] = useState<AttackItem | null>(null);
  const [bombTyped, setBombTyped] = useState("");

  const effectiveBossHp = isMultiplayer && typeof propBossHp === "number" ? propBossHp : localBossHp;

  useEffect(() => {
    inputRef.current?.focus();
  }, [promptText]);

  // Pick up incoming battle attacks targeting us
  useEffect(() => {
    if (mode !== "battle" || !isMultiplayer) return;
    if (activeBomb) return;
    const incoming = attacks.find(
      (a) => a.targetPlayerId === selfPlayerId && !handledAttacksRef.current.has(a.id)
    );
    if (incoming) {
      handledAttacksRef.current.add(incoming.id);
      setActiveBomb(incoming);
      setBombTyped("");
      soundEngine.playBombTick(true);
    }
  }, [attacks, activeBomb, mode, isMultiplayer, selfPlayerId]);

  // Timer loop
  useEffect(() => {
    const t = setInterval(() => {
      if (startTimeRef.current && !finishedRef.current) {
        const secs = (Date.now() - startTimeRef.current) / 1000;
        setElapsedSec(secs);
        if (timeLimitSec > 0 && secs >= timeLimitSec) {
          finishRun();
        }
      }
    }, 150);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLimitSec]);

  const computeMetrics = useCallback(
    (nextTyped: string, nextKeys: number, nextErrors: number) => {
      const elapsedMs = startTimeRef.current ? Date.now() - startTimeRef.current : 1000;
      const mins = Math.max(elapsedMs / 60000, 1 / 60);
      let correctChars = 0;
      for (let i = 0; i < nextTyped.length; i++) {
        if (nextTyped[i] === promptText[i]) correctChars++;
      }
      const wpm = Math.min(220, Math.round(correctChars / 5 / mins));
      const accuracy =
        nextKeys > 0
          ? Math.round(((nextKeys - nextErrors) / nextKeys) * 1000) / 10
          : 100;
      const progressPct = Math.min(
        100,
        Math.round((correctChars / Math.max(1, promptText.length)) * 100)
      );
      return { wpm, accuracy: Math.max(0, Math.min(100, accuracy)), progressPct, elapsedMs, correctChars };
    },
    [promptText]
  );

  const calcStdDev = () => {
    const arr = intervalsRef.current;
    if (arr.length < 5) return 25;
    const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
    const variance = arr.reduce((a, b) => a + (b - mean) ** 2, 0) / arr.length;
    return Math.round(Math.sqrt(variance) * 10) / 10;
  };

  const finishRun = useCallback(
    (finalTyped?: string, finalKeys?: number, finalErrors?: number, finalDmg?: number) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const tVal = finalTyped ?? typed;
      const kVal = finalKeys ?? totalKeystrokes;
      const eVal = finalErrors ?? errorCount;
      const m = computeMetrics(tVal, kVal, eVal);
      const score =
        mode === "boss"
          ? Math.round((finalDmg ?? damageDealt) + m.wpm * 3)
          : Math.round(m.wpm * (m.accuracy / 100) * (10 + difficulty * 2));
      soundEngine.playVictory();
      onFinish({
        score,
        wpm: m.wpm,
        accuracy: m.accuracy,
        elapsedMs: m.elapsedMs,
        charCount: tVal.length,
        keystrokeStdDev: calcStdDev(),
        combo: maxCombo,
        damageDealt: finalDmg ?? damageDealt,
      });
    },
    [typed, totalKeystrokes, errorCount, computeMetrics, mode, damageDealt, difficulty, maxCombo, onFinish]
  );

  const spawnDmgPopup = (amount: number, crit: boolean) => {
    const id = Date.now() + Math.random();
    setDmgPopups((prev) => [...prev.slice(-4), { id, text: crit ? `CRIT -${amount}!` : `-${amount}`, crit }]);
    setTimeout(() => {
      setDmgPopups((prev) => prev.filter((p) => p.id !== id));
    }, 760);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (finishedRef.current) return;
    const value = e.target.value;

    // Handle active Word Bomb disarming in Survival Battle
    if (activeBomb) {
      const target = activeBomb.word;
      const lastChar = value[value.length - 1];
      if (value.length > bombTyped.length) {
        if (lastChar === target[bombTyped.length]) {
          soundEngine.playKey();
        } else {
          soundEngine.playError();
          setShake(true);
          setTimeout(() => setShake(false), 300);
        }
      }
      setBombTyped(value);
      if (value.trim().toLowerCase() === target.toLowerCase()) {
        soundEngine.playAccept();
        onClearAttack?.(activeBomb.id);
        setActiveBomb(null);
        setBombTyped("");
      }
      return;
    }

    const now = performance.now();
    if (!startTimeRef.current) {
      startTimeRef.current = Date.now();
    }
    if (lastKeyTimeRef.current !== null && value.length > typed.length) {
      intervalsRef.current.push(now - lastKeyTimeRef.current);
      if (intervalsRef.current.length > 200) intervalsRef.current.shift();
    }
    lastKeyTimeRef.current = now;

    let nextKeys = totalKeystrokes;
    let nextErrors = errorCount;
    let nextCombo = combo;
    let nextMaxCombo = maxCombo;
    let nextDmgTotal = damageDealt;
    let nextHp = hp;

    if (value.length > typed.length) {
      const idx = value.length - 1;
      nextKeys += 1;
      const isMatch = value[idx] === promptText[idx];
      if (isMatch) {
        soundEngine.playKey();
        nextCombo += 1;
        if (nextCombo > nextMaxCombo) nextMaxCombo = nextCombo;
        if (nextCombo > 0 && nextCombo % 15 === 0) {
          soundEngine.playCombo(nextCombo);
          // Fire Word Bomb in Survival Battle!
          if (mode === "battle" && isMultiplayer && onAttack) {
            const rivals = players.filter((p) => p.playerId !== selfPlayerId && p.isAlive);
            if (rivals.length > 0) {
              const target = rivals[Math.floor(Math.random() * rivals.length)];
              onAttack(target.playerId);
            }
          }
        }
        // Deal damage to Boss on every correct word boundary or milestone
        if (mode === "boss" && (promptText[idx] === " " || idx === promptText.length - 1 || nextCombo % 5 === 0)) {
          const crit = nextCombo >= 15 && Math.random() < 0.35;
          const rawDmg = Math.round((14 + Math.min(28, nextCombo * 0.5)) * (crit ? 1.85 : 1) * pveBossDmgMult);
          pendingDamageRef.current += rawDmg;
          nextDmgTotal += rawDmg;
          setLocalBossHp((prev) => Math.max(0, prev - rawDmg));
          soundEngine.playBossHit(crit);
          spawnDmgPopup(rawDmg, crit);
        }
      } else {
        soundEngine.playError();
        nextErrors += 1;
        nextCombo = 0;
        setShake(true);
        setTimeout(() => setShake(false), 260);
        if (mode === "battle") {
          nextHp = Math.max(0, nextHp - 3);
          setHp(nextHp);
        }
      }
    }

    setTyped(value);
    setTotalKeystrokes(nextKeys);
    setErrorCount(nextErrors);
    setCombo(nextCombo);
    setMaxCombo(nextMaxCombo);
    setDamageDealt(nextDmgTotal);

    const m = computeMetrics(value, nextKeys, nextErrors);

    // Throttled live room sync (~380ms)
    if (onProgress && Date.now() - lastSyncRef.current > 360) {
      lastSyncRef.current = Date.now();
      const dmgBatch = pendingDamageRef.current;
      pendingDamageRef.current = 0;
      onProgress({
        progressPct: m.progressPct,
        wpm: m.wpm,
        accuracy: m.accuracy,
        combo: nextCombo,
        hp: nextHp,
        score: mode === "boss" ? nextDmgTotal + m.wpm * 3 : Math.round(m.wpm * (m.accuracy / 100) * 10),
        damageDelta: dmgBatch,
      });
    }

    // Victory / completion checks
    if (mode === "battle" && nextHp <= 0) {
      finishRun(value, nextKeys, nextErrors, nextDmgTotal);
      return;
    }
    if (mode === "boss" && !isMultiplayer && localBossHp <= pendingDamageRef.current) {
      finishRun(value, nextKeys, nextErrors, nextDmgTotal);
      return;
    }
    if (value.length >= promptText.length) {
      // Flush remaining boss damage
      if (onProgress && pendingDamageRef.current > 0) {
        onProgress({
          progressPct: 100,
          wpm: m.wpm,
          accuracy: m.accuracy,
          combo: nextCombo,
          hp: nextHp,
          score: mode === "boss" ? nextDmgTotal + m.wpm * 3 : Math.round(m.wpm * (m.accuracy / 100) * 10),
          damageDelta: pendingDamageRef.current,
        });
        pendingDamageRef.current = 0;
      }
      finishRun(value, nextKeys, nextErrors, nextDmgTotal);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Tab" && !isMultiplayer && onRestartSolo) {
      e.preventDefault();
      onRestartSolo();
    }
  };

  const liveMetrics = useMemo(
    () => computeMetrics(typed, totalKeystrokes, errorCount),
    [typed, totalKeystrokes, errorCount, computeMetrics]
  );

  const timeLeft = Math.max(0, Math.ceil(timeLimitSec - elapsedSec));
  const bossPct = Math.max(0, Math.min(100, (effectiveBossHp / Math.max(1, bossMaxHp)) * 100));

  return (
    <div
      className="space-y-5"
      onClick={() => inputRef.current?.focus()}
    >
      {/* Top Telemetry Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="avh-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>TỐC ĐỘ</span>
            <Zap className="h-3.5 w-3.5 text-cyan-400" />
          </div>
          <div className="font-display mt-1 text-3xl font-bold text-cyan-300">
            {liveMetrics.wpm} <span className="text-sm font-normal text-slate-400">WPM</span>
          </div>
        </div>
        <div className="avh-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>CHÍNH XÁC</span>
            <Shield className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="font-display mt-1 text-3xl font-bold text-emerald-300">
            {liveMetrics.accuracy.toFixed(1)}%
          </div>
        </div>
        <div className="avh-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>CHUỖI ĐÚNG</span>
            <Flame className={`h-3.5 w-3.5 ${combo >= 15 ? "animate-pulse text-amber-400" : "text-slate-500"}`} />
          </div>
          <div className={`font-display mt-1 text-3xl font-bold ${combo >= 15 ? "text-amber-300" : "text-slate-100"}`}>
            {combo}x
          </div>
        </div>
        <div className="avh-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{mode === "battle" ? "MÁU (HP)" : "THỜI GIAN"}</span>
            <Timer className="h-3.5 w-3.5 text-violet-400" />
          </div>
          <div className="font-display mt-1 text-3xl font-bold text-violet-300">
            {mode === "battle" ? `${hp}HP` : `${timeLeft}s`}
          </div>
        </div>
      </div>

      {/* Boss Raid HUD */}
      {mode === "boss" && (
        <div className="avh-card relative overflow-hidden rounded-2xl border-rose-500/35 p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-rose-400/40 bg-rose-500/20">
                <Skull className="h-6 w-6 text-rose-300" />
              </div>
              <div>
                <div className="font-display text-lg font-bold tracking-wide text-rose-200">
                  {bossName}
                </div>
              <div className="text-xs text-slate-400">
                  Tổng sát thương: <span className="font-semibold text-amber-300">{damageDealt}</span>
                  {pveBossDmgMult > 1 && (
                    <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                      +{Math.round((pveBossDmgMult - 1) * 100)}% Trang bị
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="font-mono-code text-sm font-bold text-rose-300">
              {Math.max(0, Math.round(effectiveBossHp))} / {bossMaxHp} HP
            </div>
          </div>
          <div className="mt-3 h-3.5 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className="h-full bg-gradient-to-r from-rose-600 via-orange-500 to-amber-400 transition-all duration-200"
              style={{ width: `${bossPct}%` }}
            />
          </div>
          {/* Damage popups */}
          <div className="pointer-events-none absolute right-6 top-2 flex gap-2">
            {dmgPopups.map((p) => (
              <span
                key={p.id}
                className={`animate-dmg-float font-display text-lg font-bold ${
                  p.crit ? "text-amber-300" : "text-rose-300"
                }`}
              >
                {p.text}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Multiplayer Live Race Track */}
      {isMultiplayer && players.length > 0 && (
        <div className="avh-card space-y-2.5 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span className="flex items-center gap-1.5">
              {mode === "battle" ? <Swords className="h-3.5 w-3.5 text-rose-400" /> : <Trophy className="h-3.5 w-3.5 text-cyan-400" />}
              Đường đua trực tiếp
            </span>
            <span>{players.length} người chơi</span>
          </div>
          {players.map((p) => {
            const isSelf = p.playerId === selfPlayerId;
            return (
              <div key={p.playerId} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <AvatarBadge avatarId={p.avatarId} accentColor={p.accentColor} frameId={p.frameId} size="xs" />
                    <span className={`font-semibold ${isSelf ? "text-cyan-300" : "text-slate-200"}`}>
                      {p.displayName} {isSelf && "(You)"}
                    </span>
                    {mode === "battle" && (
                      <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-300">
                        {p.hp} HP
                      </span>
                    )}
                  </div>
                  <div className="font-mono-code text-slate-300">
                    {mode === "boss" ? `${Math.round(p.damageDealt)} DMG` : `${Math.round(p.wpm)} WPM`} •{" "}
                    <span className="text-cyan-300">{Math.round(p.progressPct)}%</span>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/90">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isSelf
                        ? "bg-gradient-to-r from-cyan-500 to-emerald-400"
                        : "bg-gradient-to-r from-slate-500 to-violet-400"
                    }`}
                    style={{ width: `${Math.max(2, Math.min(100, p.progressPct))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Incoming Word Bomb Alert (Survival Battle) */}
      {activeBomb && (
        <div className="animate-bomb-pulse rounded-2xl border-2 border-rose-500 bg-rose-950/70 p-4 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-rose-300">
            <Bomb className="h-4 w-4" />
            Có Bom Chữ bay tới! Gõ nhanh để phá bom
          </div>
          <div className="font-mono-code mt-2 text-2xl font-bold tracking-widest">
            {activeBomb.word.split("").map((ch, idx) => {
              const typedCh = bombTyped[idx];
              const cls =
                typedCh === undefined
                  ? "text-slate-300"
                  : typedCh.toLowerCase() === ch.toLowerCase()
                  ? "text-emerald-300"
                  : "text-rose-400 underline";
              return (
                <span key={idx} className={cls}>
                  {ch}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Prompt Typing Stage */}
      <div
        className={`avh-card relative cursor-text overflow-hidden rounded-3xl border-cyan-500/25 p-6 sm:p-8 ${
          shake ? "animate-shake border-rose-500/60" : ""
        }`}
      >
        <div className="mb-4 flex items-center justify-between text-xs text-slate-400">
          <span>
            Tiến độ:{" "}
            <strong className="text-cyan-300">{liveMetrics.progressPct}%</strong>
          </span>
          <span className="flex items-center gap-2">
            {mode === "battle" && (
              <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-0.5 text-[11px] text-amber-300">
                Chuỗi 15x bắn Bom Chữ!
              </span>
            )}
            {!isMultiplayer && onRestartSolo && (
              <button
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  onRestartSolo();
                }}
                className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-400/40 hover:text-cyan-200"
              >
                <RotateCcw className="h-3 w-3" />
                Làm lại (Tab)
              </button>
            )}
          </span>
        </div>

        <div className="font-mono-code select-none text-xl leading-relaxed tracking-wide sm:text-2xl">
          {promptText.split("").map((ch, idx) => {
            const isCurrent = idx === typed.length && !activeBomb;
            const userCh = typed[idx];
            let cls = "text-slate-500";
            if (userCh !== undefined) {
              cls =
                userCh === ch
                  ? "text-cyan-100"
                  : "rounded bg-rose-500/35 text-rose-200 underline decoration-rose-400";
            }
            return (
              <span key={idx} className={`relative ${cls}`}>
                {isCurrent && (
                  <span className="animate-caret absolute -left-[1px] top-0.5 bottom-0.5 w-[2.5px] rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
                )}
                {ch === " " && userCh !== undefined && userCh !== " " ? "·" : ch}
              </span>
            );
          })}
        </div>

        <input
          ref={inputRef}
          type="text"
          value={activeBomb ? bombTyped : typed}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onPaste={(e) => e.preventDefault()}
          onDrop={(e) => e.preventDefault()}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label="Type the prompt here"
          className="absolute inset-0 h-full w-full cursor-text opacity-0"
        />

        {typed.length === 0 && !activeBomb && (
          <div className="mt-6 flex items-center justify-center gap-2 text-xs font-medium tracking-wider text-cyan-400/80 uppercase">
            Bắt đầu gõ chữ Tiếng Anh ở trên để tính giờ
          </div>
        )}
      </div>
    </div>
  );
}
