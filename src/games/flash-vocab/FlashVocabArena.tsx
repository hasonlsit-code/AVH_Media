"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Flame, Heart, Trophy, Volume2, XCircle } from "lucide-react";
import { soundEngine } from "../audio";
import { speakEnglish } from "../speech";
import { generateFlashVocabQuestions } from "../data/bilingualVocab";
import { AvatarBadge } from "@/components/AvatarBadge";
import type { DifficultyLevel, RoomPlayerView, VocabItem } from "@/types/game";

interface FlashVocabArenaProps {
  mode: string; // "sprint" | "survival"
  difficulty: DifficultyLevel;
  seed: number;
  isMultiplayer: boolean;
  selfPlayerId: string;
  totalQuestions?: number;
  startingHearts?: number;
  players?: RoomPlayerView[];
  onProgress?: (payload: {
    score: number;
    progressPct: number;
    accuracy: number;
    combo: number;
    finished?: boolean;
  }) => void;
  onSoloFinish?: (payload: {
    score: number;
    wpm: number;
    accuracy: number;
    elapsedMs: number;
    streak: number;
    encounteredVocab: VocabItem[];
  }) => void;
}

export function FlashVocabArena({
  mode,
  difficulty,
  seed,
  isMultiplayer,
  selfPlayerId,
  totalQuestions = 15,
  startingHearts = 3,
  players = [],
  onProgress,
  onSoloFinish,
}: FlashVocabArenaProps) {
  const isSurvival = !isMultiplayer && mode === "survival";
  const questionCount = isSurvival ? 30 : totalQuestions;
  const questions = useMemo(
    () => generateFlashVocabQuestions(seed, difficulty, questionCount),
    [seed, difficulty, questionCount]
  );

  const startMsRef = useRef(Date.now());
  const qStartRef = useRef(Date.now());
  const autoNextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishedRef = useRef(false);

  const [index, setIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [hearts, setHearts] = useState(startingHearts);
  const [encountered, setEncountered] = useState<VocabItem[]>([]);

  const current = questions[index];

  // Auto-speak English word when a new en2vi question appears
  useEffect(() => {
    qStartRef.current = Date.now();
    if (current && current.direction === "en2vi") {
      speakEnglish(current.vocab.en);
    }
    return () => {
      if (autoNextTimerRef.current) clearTimeout(autoNextTimerRef.current);
    };
  }, [current]);

  const finishMatch = useCallback(
    (finalScore: number, finalCorrect: number, finalAnswered: number, finalMaxCombo: number, list: VocabItem[]) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const acc = finalAnswered > 0 ? Math.round((finalCorrect / finalAnswered) * 100) : 100;
      soundEngine.playVictory();
      if (isMultiplayer) {
        onProgress?.({
          score: finalScore,
          progressPct: 100,
          accuracy: acc,
          combo: finalMaxCombo,
          finished: true,
        });
      } else {
        onSoloFinish?.({
          score: finalScore,
          wpm: 0,
          accuracy: acc,
          elapsedMs: Math.max(1800, Date.now() - startMsRef.current),
          streak: finalMaxCombo,
          encounteredVocab: list,
        });
      }
    },
    [isMultiplayer, onProgress, onSoloFinish]
  );

  const goNext = useCallback(() => {
    if (autoNextTimerRef.current) {
      clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    if (finishedRef.current) return;
    if (isSurvival && hearts <= 0) {
      finishMatch(score, correctCount, answeredCount, maxCombo, encountered);
      return;
    }
    if (index + 1 >= questions.length) {
      finishMatch(score, correctCount, answeredCount, maxCombo, encountered);
      return;
    }
    setSelectedIdx(null);
    setIndex((i) => i + 1);
  }, [isSurvival, hearts, index, questions.length, finishMatch, score, correctCount, answeredCount, maxCombo, encountered]);

  const pickOption = useCallback(
    (optIdx: number) => {
      if (selectedIdx !== null || !current || finishedRef.current) return;
      setSelectedIdx(optIdx);
      const isRight = current.options[optIdx]?.isCorrect;
      const responseMs = Date.now() - qStartRef.current;

      const nextAnswered = answeredCount + 1;
      const nextCorrect = correctCount + (isRight ? 1 : 0);
      const nextList = [...encountered, current.vocab];
      let nextScore = score;
      let nextCombo = combo;
      let nextMaxCombo = maxCombo;
      let nextHearts = hearts;

      if (isRight) {
        soundEngine.playAccept();
        nextCombo += 1;
        if (nextCombo > nextMaxCombo) nextMaxCombo = nextCombo;
        const speedBonus = Math.max(0, Math.round((7000 - responseMs) / 140));
        const pts = 60 + difficulty * 18 + nextCombo * 10 + speedBonus;
        nextScore += pts;
        if (current.direction === "vi2en") {
          speakEnglish(current.vocab.en);
        }
      } else {
        soundEngine.playError();
        nextCombo = 0;
        if (isSurvival) nextHearts = Math.max(0, nextHearts - 1);
        speakEnglish(current.vocab.en);
      }

      setAnsweredCount(nextAnswered);
      setCorrectCount(nextCorrect);
      setScore(nextScore);
      setCombo(nextCombo);
      setMaxCombo(nextMaxCombo);
      setHearts(nextHearts);
      setEncountered(nextList);

      const pct = Math.min(100, Math.round((nextAnswered / questions.length) * 100));
      const acc = Math.round((nextCorrect / nextAnswered) * 100);
      const endedNow = (isSurvival && nextHearts <= 0) || nextAnswered >= questions.length;

      if (isMultiplayer) {
        onProgress?.({
          score: nextScore,
          progressPct: pct,
          accuracy: acc,
          combo: nextCombo,
          finished: endedNow,
        });
      }

      autoNextTimerRef.current = setTimeout(() => {
        if (endedNow) {
          finishMatch(nextScore, nextCorrect, nextAnswered, nextMaxCombo, nextList);
        } else {
          setSelectedIdx(null);
          setIndex((i) => i + 1);
        }
      }, isRight ? 1050 : 1850);
    },
    [
      selectedIdx,
      current,
      answeredCount,
      correctCount,
      encountered,
      score,
      combo,
      maxCombo,
      hearts,
      difficulty,
      isSurvival,
      questions.length,
      isMultiplayer,
      onProgress,
      finishMatch,
    ]
  );

  // Keyboard shortcuts 1/2/3/4 & Enter/Space
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (finishedRef.current) return;
      if (selectedIdx === null) {
        if (e.key === "1") pickOption(0);
        else if (e.key === "2") pickOption(1);
        else if (e.key === "3") pickOption(2);
        else if (e.key === "4") pickOption(3);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedIdx, pickOption, goNext]);

  if (!current) return null;

  const progressPct = Math.round((answeredCount / questions.length) * 100);
  const acc = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 100;

  return (
    <div className="space-y-5">
      {/* Thanh hướng dẫn rõ ràng bằng Tiếng Việt */}
      <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-2.5 text-center text-xs font-medium text-emerald-200">
        {current.direction === "en2vi"
          ? "Chọn nghĩa Tiếng Việt đúng nhất cho từ Tiếng Anh bên dưới (hoặc bấm phím 1 – 4)!"
          : "Thử thách nâng cao: Chọn từ Tiếng Anh tương ứng với nghĩa Tiếng Việt bên dưới!"}
      </div>

      {/* Telemetry */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="avh-card rounded-2xl p-3.5 text-center">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Tiến độ
          </div>
          <div className="font-display mt-0.5 text-2xl font-bold text-white">
            {index + 1}/{questions.length}
          </div>
        </div>
        <div className="avh-card rounded-2xl p-3.5 text-center">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {isSurvival ? "Tim còn lại" : "Chính xác"}
          </div>
          {isSurvival ? (
            <div className="mt-1 flex justify-center gap-1">
              {Array.from({ length: Math.max(3, startingHearts) }).map((_, i) => (
                <Heart
                  key={i}
                  className={`h-5 w-5 ${i < hearts ? "fill-rose-500 text-rose-400" : "text-slate-700"}`}
                />
              ))}
            </div>
          ) : (
            <div className="font-display mt-0.5 text-2xl font-bold text-emerald-300">{acc}%</div>
          )}
        </div>
        <div className="avh-card rounded-2xl p-3.5 text-center">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Chuỗi đúng
          </div>
          <div className={`font-display mt-0.5 text-2xl font-bold ${combo >= 3 ? "text-amber-300" : "text-slate-200"}`}>
            <Flame className="mr-1 inline h-5 w-5 text-amber-400" />
            {combo}x
          </div>
        </div>
        <div className="avh-card rounded-2xl p-3.5 text-center">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Điểm số
          </div>
          <div className="font-display mt-0.5 text-2xl font-bold text-cyan-300">{score}</div>
        </div>
      </div>

      {/* Thanh tiến độ đối thủ khi chơi phòng */}
      {isMultiplayer && players.length > 0 && (
        <div className="avh-card space-y-2 rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            <Trophy className="h-3.5 w-3.5 text-amber-400" /> Xếp hạng trực tiếp
          </div>
          {players.map((p) => (
            <div key={p.playerId} className="flex items-center gap-2.5 text-xs">
              <AvatarBadge avatarId={p.avatarId} accentColor={p.accentColor} frameId={p.frameId} size="xs" />
              <span className={`w-28 truncate font-bold ${p.playerId === selfPlayerId ? "text-emerald-300" : "text-slate-200"}`}>
                {p.displayName}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-900">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    p.playerId === selfPlayerId
                      ? "bg-gradient-to-r from-emerald-400 to-cyan-400"
                      : "bg-slate-500"
                  }`}
                  style={{ width: `${Math.max(3, Math.round(p.progressPct))}%` }}
                />
              </div>
              <span className="w-16 text-right font-mono-code font-bold text-cyan-300">
                {Math.round(p.score)} đ
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Thẻ câu hỏi chính */}
      <div className="avh-card rounded-3xl p-6 sm:p-8">
        <div className="mb-5 h-2 w-full overflow-hidden rounded-full bg-slate-900">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="text-center">
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-300">
            {current.vocab.pos}
          </span>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <h2 className="font-display text-4xl font-extrabold tracking-wide text-white sm:text-5xl">
              {current.promptText}
            </h2>
            {current.direction === "en2vi" && (
              <button
                type="button"
                onClick={() => speakEnglish(current.vocab.en)}
                className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300 transition hover:bg-emerald-500/30"
                title="Nghe phát âm Tiếng Anh"
              >
                <Volume2 className="h-5 w-5" />
              </button>
            )}
          </div>

          {current.direction === "en2vi" && (
            <div className="font-mono-code mt-2 text-sm text-cyan-300/90">
              {current.vocab.ipa}
            </div>
          )}
        </div>

        {/* 4 Đáp án siêu rõ */}
        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          {current.options.map((opt, idx) => {
            const revealed = selectedIdx !== null;
            const chosen = selectedIdx === idx;
            let cls =
              "border-white/12 bg-slate-950/75 text-slate-100 hover:border-emerald-400/60 hover:bg-emerald-500/10";
            if (revealed) {
              if (opt.isCorrect) {
                cls = "border-emerald-400 bg-emerald-500/25 text-emerald-100 shadow-[0_0_20px_rgba(52,211,153,0.3)]";
              } else if (chosen && !opt.isCorrect) {
                cls = "border-rose-500 bg-rose-500/25 text-rose-200 animate-shake";
              } else {
                cls = "border-white/5 bg-slate-950/40 text-slate-500 opacity-60";
              }
            }
            return (
              <button
                key={idx}
                type="button"
                disabled={revealed}
                onClick={() => pickOption(idx)}
                className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-4 text-left text-sm font-bold transition active:scale-[0.98] sm:text-base ${cls}`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 font-mono-code text-xs text-slate-200">
                  {idx + 1}
                </span>
                <span className="flex-1">{opt.label}</span>
                {revealed && opt.isCorrect && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-300" />}
                {revealed && chosen && !opt.isCorrect && <XCircle className="h-5 w-5 shrink-0 text-rose-400" />}
              </button>
            );
          })}
        </div>

        {/* Giải thích Tiếng Việt + Câu ví dụ song ngữ ngay sau khi chọn */}
        {selectedIdx !== null && (
          <div className="animate-fade-up mt-6 rounded-2xl border border-cyan-400/25 bg-slate-950/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-cyan-300">
                <span className="text-white">{current.vocab.en}</span>{" "}
                <span className="font-mono-code text-xs text-slate-400">{current.vocab.ipa}</span>
                {" — "}
                <span className="text-emerald-300">{current.vocab.vi}</span>
              </div>
              <button
                type="button"
                onClick={goNext}
                className="flex items-center gap-1 rounded-xl bg-cyan-400/20 px-3 py-1 text-xs font-bold text-cyan-200 hover:bg-cyan-400/35"
              >
                Câu tiếp <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-2 text-xs text-slate-200">
              <button
                type="button"
                onClick={() => speakEnglish(current.vocab.exampleEn)}
                className="mr-1.5 inline-flex items-center text-cyan-400 hover:text-cyan-200"
                title="Nghe câu ví dụ"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
              <span className="italic">&ldquo;{current.vocab.exampleEn}&rdquo;</span>
            </div>
            <div className="mt-1 text-xs text-slate-400">
              → {current.vocab.exampleVi}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
