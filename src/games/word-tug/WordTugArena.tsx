"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Flame, Sparkles, Timer, Volume2 } from "lucide-react";
import { soundEngine } from "../audio";
import { speakEnglish } from "../speech";
import { generateTugQuestions } from "../data/bilingualVocab";
import { AvatarBadge } from "@/components/AvatarBadge";
import type { DifficultyLevel, RoomPlayerView, VocabItem } from "@/types/game";

interface WordTugArenaProps {
  difficulty: DifficultyLevel;
  seed: number;
  isMultiplayer: boolean;
  selfPlayerId: string;
  timeLimitSec?: number;
  players?: RoomPlayerView[];
  serverState?: Record<string, unknown>;
  onPull?: (payload: { correct: boolean; combo: number; wordEn: string }) => Promise<void>;
  onSoloFinish?: (payload: {
    score: number;
    wpm: number;
    accuracy: number;
    elapsedMs: number;
    streak: number;
    encounteredVocab: VocabItem[];
  }) => void;
}

export function WordTugArena({
  difficulty,
  seed,
  isMultiplayer,
  selfPlayerId,
  timeLimitSec = 60,
  players = [],
  serverState = {},
  onPull,
  onSoloFinish,
}: WordTugArenaProps) {
  const questions = useMemo(
    () => generateTugQuestions(seed, difficulty, 60),
    [seed, difficulty]
  );

  const startMsRef = useRef(Date.now());
  const finishedRef = useRef(false);

  const [qIdx, setQIdx] = useState(0);
  const [soloRope, setSoloRope] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [soloLog, setSoloLog] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [shake, setShake] = useState(false);
  const [timeLeft, setTimeLeft] = useState(timeLimitSec);
  const [encountered, setEncountered] = useState<VocabItem[]>([]);

  const ropePos = isMultiplayer ? Number(serverState.ropePos || 0) : soloRope;
  const blueIds = useMemo(
    () =>
      isMultiplayer && Array.isArray(serverState.teamBlueIds)
        ? (serverState.teamBlueIds as string[])
        : [selfPlayerId],
    [isMultiplayer, serverState.teamBlueIds, selfPlayerId]
  );
  const redIds = useMemo(
    () =>
      isMultiplayer && Array.isArray(serverState.teamRedIds)
        ? (serverState.teamRedIds as string[])
        : [],
    [isMultiplayer, serverState.teamRedIds]
  );
  const isBlue = blueIds.includes(selfPlayerId);
  const pullLog = isMultiplayer
    ? Array.isArray(serverState.pullLog)
      ? (serverState.pullLog as string[])
      : []
    : soloLog;

  const current = questions[qIdx % questions.length];

  const finishSolo = useCallback(
    (finalScore: number, h: number, m: number, mc: number, list: VocabItem[]) => {
      if (finishedRef.current || isMultiplayer) return;
      finishedRef.current = true;
      soundEngine.playVictory();
      const acc = h + m > 0 ? Math.round((h / (h + m)) * 100) : 100;
      onSoloFinish?.({
        score: finalScore,
        wpm: 0,
        accuracy: acc,
        elapsedMs: Math.max(2000, Date.now() - startMsRef.current),
        streak: mc,
        encounteredVocab: list.slice(0, 15),
      });
    },
    [isMultiplayer, onSoloFinish]
  );

  // Timer
  useEffect(() => {
    const iv = setInterval(() => {
      const left = Math.max(0, Math.ceil(timeLimitSec - (Date.now() - startMsRef.current) / 1000));
      setTimeLeft(left);
      if (!isMultiplayer && left <= 0 && !finishedRef.current) {
        finishSolo(score, hits, misses, maxCombo, encountered);
      }
    }, 200);
    return () => clearInterval(iv);
  }, [timeLimitSec, isMultiplayer, finishSolo, score, hits, misses, maxCombo, encountered]);

  // Solo Bot Titan pulls the exact same rope against you!
  useEffect(() => {
    if (isMultiplayer || finishedRef.current) return;
    const ms = Math.max(1500, 3600 - difficulty * 420);
    const iv = setInterval(() => {
      if (finishedRef.current) return;
      const pull = 7 + difficulty * 1.4;
      setSoloRope((prev) => {
        const next = Math.min(100, Math.round(prev + pull));
        setSoloLog((l) => [`🔴 Bot Titan kéo +${Math.round(pull)}%`, ...l].slice(0, 4));
        if (next >= 100) {
          setTimeout(() => finishSolo(score, hits, misses, maxCombo, encountered), 250);
        }
        return next;
      });
    }, ms);
    return () => clearInterval(iv);
  }, [isMultiplayer, difficulty, finishSolo, score, hits, misses, maxCombo, encountered]);

  const answerQuestion = useCallback(
    async (optIdx: number) => {
      if (finishedRef.current || !current) return;
      const ok = optIdx === current.options.findIndex((o) => o.isCorrect);
      const nextList = encountered.some((e) => e.en === current.vocab.en)
        ? encountered
        : [...encountered, current.vocab];
      setEncountered(nextList);

      let nextCombo = combo;
      let nextScore = score;
      let nextHits = hits;
      let nextMisses = misses;
      let nextMax = maxCombo;

      if (ok) {
        soundEngine.playAccept();
        nextHits += 1;
        nextCombo += 1;
        if (nextCombo > nextMax) nextMax = nextCombo;
        const overdrive = nextCombo >= 3;
        const strength = Math.min(18, (8 + Math.min(6, nextCombo)) * (overdrive ? 1.5 : 1));
        nextScore += Math.round(strength * 14);
        setFeedback({
          text: `${overdrive ? "🔥 BẠO KÍCH! " : "✓ "}Kéo ${Math.round(strength)}%! (${current.vocab.en} = ${current.vocab.vi})`,
          ok: true,
        });
        if (!isMultiplayer) {
          setSoloRope((prev) => {
            const next = Math.max(-100, Math.round(prev - strength));
            setSoloLog((l) => [`🔵 Bạn kéo +${Math.round(strength)}% (${current.vocab.en})`, ...l].slice(0, 4));
            if (next <= -100) {
              setTimeout(() => finishSolo(nextScore + 200, nextHits, nextMisses, nextMax, nextList), 250);
            }
            return next;
          });
        }
      } else {
        soundEngine.playError();
        nextMisses += 1;
        nextCombo = 0;
        setShake(true);
        setTimeout(() => setShake(false), 300);
        setFeedback({
          text: `💦 Trượt chân! Đáp án: "${current.vocab.en}" = "${current.vocab.vi}"`,
          ok: false,
        });
        if (!isMultiplayer) {
          setSoloRope((prev) => Math.min(100, prev + 6));
          setSoloLog((l) => [`💦 Bạn trượt chân! Tụt 6%`, ...l].slice(0, 4));
        }
      }

      setHits(nextHits);
      setMisses(nextMisses);
      setCombo(nextCombo);
      setMaxCombo(nextMax);
      setScore(nextScore);
      setQIdx((i) => i + 1);

      if (isMultiplayer && onPull) {
        await onPull({ correct: ok, combo: nextCombo, wordEn: current.vocab.en });
      }
    },
    [
      current,
      encountered,
      combo,
      score,
      hits,
      misses,
      maxCombo,
      isMultiplayer,
      onPull,
      finishSolo,
    ]
  );

  // Keyboard 1-4
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "1") void answerQuestion(0);
      else if (e.key === "2") void answerQuestion(1);
      else if (e.key === "3") void answerQuestion(2);
      else if (e.key === "4") void answerQuestion(3);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answerQuestion]);

  // Flag position: -100 => 6%, 0 => 50%, +100 => 94%
  const flagLeftPct = 50 + ropePos * 0.44;
  const bluePlayers = players.filter((p) => blueIds.includes(p.playerId));
  const redPlayers = players.filter((p) => redIds.includes(p.playerId));

  return (
    <div className="space-y-4">
      {/* Top Info */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-orange-400/30 bg-orange-500/10 px-4 py-2.5 text-xs text-orange-100">
        <span>
          Phe của bạn:{" "}
          <strong className={isBlue ? "text-cyan-300" : "text-rose-300"}>
            {isBlue ? "🔵 ĐỘI XANH (Kéo sang TRÁI)" : "🔴 ĐỘI ĐỎ (Kéo sang PHẢI)"}
          </strong>{" "}
          • Chuỗi 3x kích hoạt <strong>KÉO BẠO KÍCH x1.5!</strong>
        </span>
        <span className="flex items-center gap-1 rounded-lg bg-slate-950/60 px-2.5 py-1 font-mono-code font-bold text-amber-300">
          <Timer className="h-3.5 w-3.5" /> {timeLeft}s
        </span>
      </div>

      {/* SÂN KÉO CO CHUNG */}
      <div className={`avh-card overflow-hidden rounded-3xl p-5 sm:p-7 ${shake ? "animate-shake border-rose-500/60" : ""}`}>
        <div className="mb-4 flex items-center justify-between text-xs font-bold">
          <div className="flex items-center gap-2 text-cyan-300">
            <span>🔵 ĐỘI XANH</span>
            {isMultiplayer ? (
              <div className="flex -space-x-1.5">
                {bluePlayers.map((p) => (
                  <AvatarBadge key={p.playerId} avatarId={p.avatarId} accentColor={p.accentColor} size="xs" />
                ))}
              </div>
            ) : (
              <span className="rounded bg-cyan-500/20 px-2 py-0.5 text-[10px]">Bạn</span>
            )}
          </div>
          <div className="font-mono-code text-slate-300">
            {ropePos < 0
              ? `Xanh dẫn ${Math.abs(ropePos)}%`
              : ropePos > 0
              ? `Đỏ dẫn ${ropePos}%`
              : "Cân bằng!"}
          </div>
          <div className="flex items-center gap-2 text-rose-300">
            {isMultiplayer ? (
              <div className="flex -space-x-1.5">
                {redPlayers.map((p) => (
                  <AvatarBadge key={p.playerId} avatarId={p.avatarId} accentColor={p.accentColor} size="xs" />
                ))}
              </div>
            ) : (
              <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px]">🤖 Bot Titan</span>
            )}
            <span>ĐỘI ĐỎ 🔴</span>
          </div>
        </div>

        {/* Sợi dây kéo co & Lá cờ trung tâm */}
        <div className="relative h-14 overflow-hidden rounded-2xl border border-white/10 bg-slate-950/90">
          {/* Blue / Red goal zones */}
          <div className="absolute inset-y-0 left-0 w-10 border-r-2 border-cyan-400/60 bg-cyan-500/20" />
          <div className="absolute inset-y-0 right-0 w-10 border-l-2 border-rose-400/60 bg-rose-500/20" />
          {/* Center line */}
          <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white/25" />

          {/* Twisted glowing rope */}
          <div
            className="absolute left-3 right-3 top-1/2 h-3 -translate-y-1/2 rounded-full"
            style={{
              background:
                "repeating-linear-gradient(45deg, #f59e0b 0px, #f59e0b 8px, #b45309 8px, #b45309 16px)",
              boxShadow: "0 0 18px rgba(245, 158, 11, 0.45)",
            }}
          />

          {/* Sliding Center Flag */}
          <div
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-200 ease-out"
            style={{ left: `${flagLeftPct}%` }}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-amber-300 to-rose-500 text-lg shadow-[0_0_24px_rgba(251,191,36,0.9)]">
              🚩
            </div>
          </div>
        </div>

        {/* Pull feed ticker */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>{pullLog[0] || "Trả lời nhanh để giật lá cờ về phe bạn!"}</span>
          </div>
          <div className="flex items-center gap-3 font-mono-code font-bold">
            <span className={combo >= 3 ? "animate-pulse text-amber-300" : "text-slate-400"}>
              <Flame className="mr-0.5 inline h-3.5 w-3.5" />
              {combo}x {combo >= 3 && "BẠO KÍCH!"}
            </span>
            <span className="text-cyan-300">{score} đ</span>
          </div>
        </div>
      </div>

      {/* Câu hỏi kéo dây liên hoàn */}
      {current && (
        <div className="avh-card rounded-3xl p-5 sm:p-7">
          <div className="text-center">
            <div className="flex items-center justify-center gap-3">
              <h2 className="font-display text-4xl font-extrabold text-white">
                {current.vocab.en}
              </h2>
              <button
                type="button"
                onClick={() => speakEnglish(current.vocab.en)}
                className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 p-2 text-cyan-300"
                title="Nghe phát âm"
              >
                <Volume2 className="h-5 w-5" />
              </button>
            </div>
            <div className="font-mono-code mt-1 text-xs text-slate-400">
              {current.vocab.ipa} • {current.vocab.pos}
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {current.options.map((opt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => void answerQuestion(idx)}
                className="flex items-center gap-3 rounded-2xl border-2 border-white/12 bg-slate-950/80 px-4 py-4 text-left text-sm font-bold text-white transition hover:border-amber-400 hover:bg-amber-500/15 active:scale-[0.97]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 font-mono-code text-xs">
                  {idx + 1}
                </span>
                <span>{opt.label}</span>
              </button>
            ))}
          </div>

          {feedback && (
            <div
              className={`mt-4 text-center text-xs font-bold ${
                feedback.ok ? "text-emerald-300" : "text-rose-400"
              }`}
            >
              {feedback.text}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
