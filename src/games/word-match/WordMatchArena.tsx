"use client";

import React, { useCallback, useMemo, useRef, useState } from "react";
import { Check, Flame, Sparkles, Trophy, Volume2 } from "lucide-react";
import { soundEngine } from "../audio";
import { speakEnglish } from "../speech";
import { generateWordMatchBoards } from "../data/bilingualVocab";
import { AvatarBadge } from "@/components/AvatarBadge";
import type { DifficultyLevel, RoomPlayerView, VocabItem } from "@/types/game";

interface WordMatchArenaProps {
  difficulty: DifficultyLevel;
  seed: number;
  isMultiplayer: boolean;
  selfPlayerId: string;
  totalBoards?: number;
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

export function WordMatchArena({
  difficulty,
  seed,
  isMultiplayer,
  selfPlayerId,
  totalBoards = 3,
  players = [],
  onProgress,
  onSoloFinish,
}: WordMatchArenaProps) {
  const boards = useMemo(
    () => generateWordMatchBoards(seed, difficulty, totalBoards),
    [seed, difficulty, totalBoards]
  );

  const totalPairsAllBoards = useMemo(
    () => boards.reduce((sum, b) => sum + b.items.length, 0),
    [boards]
  );

  const startMsRef = useRef(Date.now());
  const finishedRef = useRef(false);

  const [boardIdx, setBoardIdx] = useState(0);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(new Set());
  const [wrongFlash, setWrongFlash] = useState(false);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [lastNote, setLastNote] = useState<string | null>(null);

  const board = boards[boardIdx];

  const evaluatePair = useCallback(
    (leftId: string, rightId: string) => {
      if (finishedRef.current || !board) return;
      const isMatch = leftId === rightId;

      if (isMatch) {
        soundEngine.playAccept();
        const nextMatched = new Set(matchedIds);
        nextMatched.add(leftId);
        const nextHits = hits + 1;
        const nextCombo = combo + 1;
        const nextMaxCombo = Math.max(maxCombo, nextCombo);
        const pts = 70 + difficulty * 15 + nextCombo * 12;
        const nextScore = score + pts;
        const acc = Math.round((nextHits / Math.max(1, nextHits + misses)) * 100);
        const pct = Math.min(100, Math.round((nextHits / totalPairsAllBoards) * 100));

        const matchedItem = board.items.find(
          (v, idx) => `${board.boardIndex}-${idx}-${v.en}` === leftId
        );
        if (matchedItem) {
          setLastNote(`✓ ${matchedItem.en} = ${matchedItem.vi} (+${pts})`);
        }

        setMatchedIds(nextMatched);
        setSelectedLeft(null);
        setSelectedRight(null);
        setHits(nextHits);
        setCombo(nextCombo);
        setMaxCombo(nextMaxCombo);
        setScore(nextScore);

        const boardCleared = nextMatched.size >= board.items.length;
        const allCleared = boardCleared && boardIdx + 1 >= boards.length;

        if (isMultiplayer) {
          onProgress?.({
            score: nextScore,
            progressPct: pct,
            accuracy: acc,
            combo: nextCombo,
            finished: allCleared,
          });
        }

        if (allCleared) {
          finishedRef.current = true;
          soundEngine.playVictory();
          if (!isMultiplayer && onSoloFinish) {
            const seen = boards.flatMap((b) => b.items);
            onSoloFinish({
              score: nextScore,
              wpm: 0,
              accuracy: acc,
              elapsedMs: Math.max(2000, Date.now() - startMsRef.current),
              streak: nextMaxCombo,
              encounteredVocab: seen,
            });
          }
        } else if (boardCleared) {
          soundEngine.playLevelUp();
          setTimeout(() => {
            setMatchedIds(new Set());
            setBoardIdx((i) => i + 1);
            setLastNote(null);
          }, 650);
        }
      } else {
        soundEngine.playError();
        setWrongFlash(true);
        setMisses((m) => m + 1);
        setCombo(0);
        setLastNote("Chưa khớp! Thử chọn lại cặp khác nhé.");
        setTimeout(() => {
          setWrongFlash(false);
          setSelectedLeft(null);
          setSelectedRight(null);
        }, 380);
      }
    },
    [
      board,
      boards,
      boardIdx,
      matchedIds,
      hits,
      misses,
      combo,
      maxCombo,
      score,
      difficulty,
      totalPairsAllBoards,
      isMultiplayer,
      onProgress,
      onSoloFinish,
    ]
  );

  const handleLeftClick = (id: string, text: string) => {
    if (matchedIds.has(id) || wrongFlash) return;
    soundEngine.playKey();
    speakEnglish(text);
    setSelectedLeft(id);
    if (selectedRight) {
      evaluatePair(id, selectedRight);
    }
  };

  const handleRightClick = (id: string) => {
    if (matchedIds.has(id) || wrongFlash) return;
    soundEngine.playKey();
    setSelectedRight(id);
    if (selectedLeft) {
      evaluatePair(selectedLeft, id);
    }
  };

  if (!board) return null;

  const acc = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 100;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-sky-400/25 bg-sky-500/10 px-4 py-2.5 text-center text-xs font-medium text-sky-200">
        Bấm chọn 1 thẻ <strong>Tiếng Anh</strong> bên trái rồi bấm nghĩa <strong>Tiếng Việt</strong> tương ứng bên phải để ghép đôi!
      </div>

      {/* Telemetry */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="avh-card rounded-2xl p-3.5 text-center">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Bảng hiện tại
          </div>
          <div className="font-display mt-0.5 text-2xl font-bold text-white">
            {boardIdx + 1} / {boards.length}
          </div>
        </div>
        <div className="avh-card rounded-2xl p-3.5 text-center">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Chính xác
          </div>
          <div className="font-display mt-0.5 text-2xl font-bold text-emerald-300">{acc}%</div>
        </div>
        <div className="avh-card rounded-2xl p-3.5 text-center">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Chuỗi ghép
          </div>
          <div className="font-display mt-0.5 text-2xl font-bold text-amber-300">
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

      {/* Multiplayer Leaderboard Strip */}
      {isMultiplayer && players.length > 0 && (
        <div className="avh-card space-y-2 rounded-2xl p-4">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            <Trophy className="h-3.5 w-3.5 text-amber-400" /> Tiến độ phòng chơi
          </div>
          {players.map((p) => (
            <div key={p.playerId} className="flex items-center gap-2.5 text-xs">
              <AvatarBadge avatarId={p.avatarId} accentColor={p.accentColor} frameId={p.frameId} size="xs" />
              <span className={`w-28 truncate font-bold ${p.playerId === selfPlayerId ? "text-sky-300" : "text-slate-200"}`}>
                {p.displayName}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-900">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    p.playerId === selfPlayerId
                      ? "bg-gradient-to-r from-sky-400 to-emerald-400"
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

      {/* Bảng ghép đôi */}
      <div className={`avh-card rounded-3xl p-5 sm:p-7 ${wrongFlash ? "animate-shake border-rose-500/60" : ""}`}>
        {lastNote && (
          <div
            className={`mb-4 flex items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
              wrongFlash
                ? "border-rose-500/40 bg-rose-500/15 text-rose-300"
                : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
            }`}
          >
            {!wrongFlash && <Sparkles className="h-3.5 w-3.5" />}
            {lastNote}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:gap-5">
          {/* Cột Trái: Tiếng Anh */}
          <div className="space-y-2.5">
            <div className="text-center text-[11px] font-bold uppercase tracking-widest text-cyan-300">
              Tiếng Anh
            </div>
            {board.leftCards.map((card) => {
              const matched = matchedIds.has(card.id);
              const selected = selectedLeft === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={matched}
                  onClick={() => handleLeftClick(card.id, card.text)}
                  className={`flex w-full items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3.5 text-left transition active:scale-[0.98] ${
                    matched
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300/60 line-through opacity-55"
                      : selected
                      ? wrongFlash
                        ? "border-rose-500 bg-rose-500/20 text-rose-100"
                        : "border-cyan-400 bg-cyan-500/25 text-white shadow-[0_0_20px_rgba(34,211,238,0.35)]"
                      : "border-cyan-400/25 bg-slate-950/75 text-white hover:border-cyan-400/70"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold sm:text-base">{card.text}</div>
                    <div className="font-mono-code text-[10px] text-cyan-300/70">{card.ipa}</div>
                  </div>
                  {matched ? (
                    <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <Volume2 className="h-4 w-4 shrink-0 text-cyan-400/70" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Cột Phải: Tiếng Việt */}
          <div className="space-y-2.5">
            <div className="text-center text-[11px] font-bold uppercase tracking-widest text-amber-300">
              Nghĩa Tiếng Việt
            </div>
            {board.rightCards.map((card) => {
              const matched = matchedIds.has(card.id);
              const selected = selectedRight === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={matched}
                  onClick={() => handleRightClick(card.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-2xl border-2 px-4 py-3.5 text-left transition active:scale-[0.98] ${
                    matched
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300/60 line-through opacity-55"
                      : selected
                      ? wrongFlash
                        ? "border-rose-500 bg-rose-500/20 text-rose-100"
                        : "border-amber-400 bg-amber-500/25 text-white shadow-[0_0_20px_rgba(251,191,36,0.35)]"
                      : "border-amber-400/25 bg-slate-950/75 text-slate-100 hover:border-amber-400/70"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold sm:text-sm">{card.text}</div>
                    <div className="text-[10px] text-amber-300/70">{card.pos}</div>
                  </div>
                  {matched && <Check className="h-4 w-4 shrink-0 text-emerald-400" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
