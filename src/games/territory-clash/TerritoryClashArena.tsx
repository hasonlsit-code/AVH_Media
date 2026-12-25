"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Crown, Lock, Sparkles, Swords, Timer, Volume2, X } from "lucide-react";
import { soundEngine } from "../audio";
import { speakEnglish } from "../speech";
import {
  BINGO_LINES,
  generateTerritoryBoard,
  type TerritoryTile,
} from "../data/bilingualVocab";
import { AvatarBadge } from "@/components/AvatarBadge";
import type { DifficultyLevel, RoomPlayerView, VocabItem } from "@/types/game";

interface TerritoryClashArenaProps {
  difficulty: DifficultyLevel;
  seed: number;
  isMultiplayer: boolean;
  selfPlayerId: string;
  selfName?: string;
  selfEmoji?: string;
  selfColor?: string;
  stealEnabled?: boolean;
  timeLimitSec?: number;
  players?: RoomPlayerView[];
  serverState?: Record<string, unknown>;
  onClaimTile?: (tileIndex: number, answerIdx: number) => Promise<{
    ok: boolean;
    error?: string;
    result?: Record<string, unknown>;
  }>;
  onSoloFinish?: (payload: {
    score: number;
    wpm: number;
    accuracy: number;
    elapsedMs: number;
    streak: number;
    encounteredVocab: VocabItem[];
  }) => void;
}

const BOT_ID = "__bot_cyber__";
const BOT_COLOR = "#fb7185";
const BOT_EMOJI = "🤖";
const BOT_NAME = "Bot Cyber";

export function TerritoryClashArena({
  difficulty,
  seed,
  isMultiplayer,
  selfPlayerId,
  selfName = "Bạn",
  selfEmoji = "🦊",
  selfColor = "#22d3ee",
  stealEnabled: propSteal,
  timeLimitSec = 75,
  players = [],
  serverState = {},
  onClaimTile,
  onSoloFinish,
}: TerritoryClashArenaProps) {
  const stealEnabled = isMultiplayer
    ? Boolean(serverState.stealEnabled)
    : propSteal ?? difficulty >= 3;

  const startMsRef = useRef(Date.now());
  const finishedRef = useRef(false);

  // Solo state (active Bot AI shares this exact board!)
  const [soloTiles, setSoloTiles] = useState<TerritoryTile[]>(() =>
    generateTerritoryBoard(seed, difficulty)
  );
  const [soloScore, setSoloScore] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [soloLines, setSoloLines] = useState<string[]>([]);
  const [soloCombo, setSoloCombo] = useState(0);
  const [soloMaxCombo, setSoloMaxCombo] = useState(0);
  const [soloHits, setSoloHits] = useState(0);
  const [soloMisses, setSoloMisses] = useState(0);
  const [soloEvent, setSoloEvent] = useState("Bàn cờ 5×5 đã mở! Nhanh tay chiếm ô Vương Miện 👑 ở giữa!");

  // Shared UI state
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [lockedTiles, setLockedTiles] = useState<Record<number, number>>({});
  const [modalFeedback, setModalFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [timeLeft, setTimeLeft] = useState(timeLimitSec);
  const [busy, setBusy] = useState(false);

  const tiles: TerritoryTile[] = useMemo(() => {
    if (isMultiplayer && Array.isArray(serverState.tiles)) {
      return serverState.tiles as TerritoryTile[];
    }
    return soloTiles;
  }, [isMultiplayer, serverState.tiles, soloTiles]);

  const activeTile = selectedIdx !== null ? tiles[selectedIdx] : null;
  const lastEvent = isMultiplayer
    ? String(serverState.lastEvent || "Bấm ô bất kỳ để chiếm lãnh thổ!")
    : soloEvent;

  const finishSolo = useCallback(
    (finalTiles: TerritoryTile[], finalScore: number, hits: number, misses: number, maxC: number) => {
      if (finishedRef.current || isMultiplayer) return;
      finishedRef.current = true;
      soundEngine.playVictory();
      const acc = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 100;
      const encountered: VocabItem[] = finalTiles.slice(0, 15).map((t) => ({
        en: t.en,
        ipa: t.ipa,
        pos: t.pos,
        vi: t.vi,
        exampleEn: t.exampleEn,
        exampleVi: t.exampleVi,
        level: difficulty,
      }));
      onSoloFinish?.({
        score: finalScore,
        wpm: 0,
        accuracy: acc,
        elapsedMs: Math.max(2000, Date.now() - startMsRef.current),
        streak: maxC,
        encounteredVocab: encountered,
      });
    },
    [isMultiplayer, difficulty, onSoloFinish]
  );

  // Match countdown timer
  useEffect(() => {
    const iv = setInterval(() => {
      const elapsed = (Date.now() - startMsRef.current) / 1000;
      const left = Math.max(0, Math.ceil(timeLimitSec - elapsed));
      setTimeLeft(left);
      if (!isMultiplayer && left <= 0 && !finishedRef.current) {
        finishSolo(soloTiles, soloScore, soloHits, soloMisses, soloMaxCombo);
      }
    }, 200);
    return () => clearInterval(iv);
  }, [timeLimitSec, isMultiplayer, finishSolo, soloTiles, soloScore, soloHits, soloMisses, soloMaxCombo]);

  // Solo Bot AI actively competes on the exact same 5x5 board!
  useEffect(() => {
    if (isMultiplayer || finishedRef.current) return;
    const intervalMs = Math.max(1900, 4400 - difficulty * 500);
    const botTimer = setInterval(() => {
      if (finishedRef.current) return;
      setSoloTiles((prev) => {
        const empty = prev.filter((t) => !t.ownerId);
        const stealable = stealEnabled
          ? prev.filter((t) => t.ownerId === selfPlayerId)
          : [];
        const candidates = empty.length > 0 ? empty : stealable;
        if (candidates.length === 0) return prev;

        // Prioritize center crown or random empty tile
        const crown = candidates.find((c) => c.isCrown);
        const pick = crown || candidates[Math.floor(Math.random() * candidates.length)];
        const next = prev.map((t) =>
          t.index === pick.index
            ? { ...t, ownerId: BOT_ID, ownerColor: BOT_COLOR, ownerEmoji: BOT_EMOJI, ownerName: BOT_NAME }
            : t
        );
        const gained = pick.isCrown ? 160 : 80;
        setBotScore((s) => s + gained);
        setSoloEvent(`${BOT_EMOJI} ${BOT_NAME} vừa chiếm "${pick.en}" (${pick.vi})!`);
        if (!stealEnabled && next.every((t) => Boolean(t.ownerId))) {
          setTimeout(() => finishSolo(next, soloScore, soloHits, soloMisses, soloMaxCombo), 400);
        }
        return next;
      });
    }, intervalMs);
    return () => clearInterval(botTimer);
  }, [isMultiplayer, difficulty, stealEnabled, selfPlayerId, finishSolo, soloScore, soloHits, soloMisses, soloMaxCombo]);

  const handleOpenTile = (tile: TerritoryTile) => {
    if (finishedRef.current) return;
    if (tile.ownerId === selfPlayerId) return;
    if (tile.ownerId && !stealEnabled) return;
    const lockUntil = lockedTiles[tile.index] || 0;
    if (Date.now() < lockUntil) return;
    soundEngine.playKey();
    speakEnglish(tile.en);
    setModalFeedback(null);
    setSelectedIdx(tile.index);
  };

  const handleAnswer = useCallback(
    async (optIdx: number) => {
      if (!activeTile || busy || finishedRef.current) return;
      setBusy(true);

      if (isMultiplayer && onClaimTile) {
        const res = await onClaimTile(activeTile.index, optIdx);
        setBusy(false);
        if (res.ok) {
          soundEngine.playAccept();
          const bingo = Number(res.result?.bingoCount || 0);
          if (bingo > 0) soundEngine.playLevelUp();
          setSelectedIdx(null);
          setModalFeedback(null);
        } else {
          soundEngine.playError();
          setLockedTiles((m) => ({ ...m, [activeTile.index]: Date.now() + 2000 }));
          setModalFeedback({ text: res.error || "Sai rồi! Ô tạm khóa 2 giây.", ok: false });
          setTimeout(() => {
            setSelectedIdx(null);
            setModalFeedback(null);
          }, 950);
        }
        return;
      }

      // Solo answer vs Bot
      setBusy(false);
      if (optIdx !== activeTile.correctIdx) {
        soundEngine.playError();
        setSoloMisses((m) => m + 1);
        setSoloCombo(0);
        setLockedTiles((m) => ({ ...m, [activeTile.index]: Date.now() + 2000 }));
        setModalFeedback({
          text: `Sai rồi! "${activeTile.en}" = "${activeTile.vi}". Khóa ô 2 giây!`,
          ok: false,
        });
        setTimeout(() => {
          setSelectedIdx(null);
          setModalFeedback(null);
        }, 1000);
        return;
      }

      // Claim tile!
      soundEngine.playAccept();
      const wasStolen = activeTile.ownerId === BOT_ID;
      const nextTiles = soloTiles.map((t) =>
        t.index === activeTile.index
          ? { ...t, ownerId: selfPlayerId, ownerColor: selfColor, ownerEmoji: selfEmoji, ownerName: selfName }
          : t
      );
      let gained = activeTile.isCrown ? 160 : 80;
      if (wasStolen) gained += 40;
      const nextLines = [...soloLines];
      let hitBingo = false;
      for (let li = 0; li < BINGO_LINES.length; li++) {
        const key = `${selfPlayerId}-${li}`;
        if (nextLines.includes(key)) continue;
        if (BINGO_LINES[li].every((idx) => nextTiles[idx].ownerId === selfPlayerId)) {
          nextLines.push(key);
          gained += 250;
          hitBingo = true;
        }
      }
      if (hitBingo) soundEngine.playLevelUp();

      const nextScore = soloScore + gained;
      const nextHits = soloHits + 1;
      const nextCombo = soloCombo + 1;
      const nextMax = Math.max(soloMaxCombo, nextCombo);

      setSoloTiles(nextTiles);
      setSoloLines(nextLines);
      setSoloScore(nextScore);
      setSoloHits(nextHits);
      setSoloCombo(nextCombo);
      setSoloMaxCombo(nextMax);
      setSoloEvent(
        hitBingo
          ? `🎉 BINGO! Bạn vừa nối 5 ô (+250 đ)!`
          : wasStolen
          ? `⚔️ Bạn cướp ô "${activeTile.en}" (${activeTile.vi}) từ ${BOT_NAME}!`
          : `${selfEmoji} Bạn chiếm "${activeTile.en}" = ${activeTile.vi} (+${gained})`
      );
      setSelectedIdx(null);
      setModalFeedback(null);

      if (!stealEnabled && nextTiles.every((t) => Boolean(t.ownerId))) {
        finishSolo(nextTiles, nextScore, nextHits, soloMisses, nextMax);
      }
    },
    [
      activeTile,
      busy,
      isMultiplayer,
      onClaimTile,
      soloTiles,
      selfPlayerId,
      selfColor,
      selfEmoji,
      selfName,
      soloLines,
      soloScore,
      soloHits,
      soloMisses,
      soloCombo,
      soloMaxCombo,
      stealEnabled,
      finishSolo,
    ]
  );

  // Keyboard 1-4 inside answer popup
  useEffect(() => {
    if (!activeTile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedIdx(null);
      else if (e.key === "1") void handleAnswer(0);
      else if (e.key === "2") void handleAnswer(1);
      else if (e.key === "3") void handleAnswer(2);
      else if (e.key === "4") void handleAnswer(3);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeTile, handleAnswer]);

  const ownerCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tiles) {
      if (t.ownerId) map.set(t.ownerId, (map.get(t.ownerId) || 0) + 1);
    }
    return map;
  }, [tiles]);

  return (
    <div className="space-y-4">
      {/* Hướng dẫn & sự kiện trực tiếp */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-fuchsia-400/30 bg-fuchsia-500/10 px-4 py-2.5 text-xs text-fuchsia-100">
        <span className="flex items-center gap-1.5 font-semibold">
          <Swords className="h-4 w-4 text-fuchsia-300" />
          {stealEnabled
            ? "Cả phòng cùng bấm 1 bàn cờ! Chế độ CƯỚP Ô đang bật (bấm ô đối thủ để cướp)."
            : "Cả phòng cùng bấm 1 bàn cờ! Không cần chờ lượt — ô giữa 👑 nhân đôi điểm!"}
        </span>
        <span className="flex items-center gap-1 rounded-lg bg-slate-950/60 px-2.5 py-1 font-mono-code font-bold text-amber-300">
          <Timer className="h-3.5 w-3.5" /> {timeLeft}s
        </span>
      </div>

      {/* Bảng điểm trực tiếp */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {isMultiplayer ? (
          players.map((p) => (
            <div
              key={p.playerId}
              className="avh-card flex items-center gap-2.5 rounded-2xl p-3"
              style={{ borderColor: `${p.accentColor}55` }}
            >
              <AvatarBadge avatarId={p.avatarId} accentColor={p.accentColor} frameId={p.frameId} size="sm" />
              <div className="min-w-0 flex-1 text-xs">
                <div className="truncate font-bold text-white">{p.displayName}</div>
                <div className="font-mono-code text-[11px] text-cyan-300">
                  {ownerCounts.get(p.playerId) || 0} ô • {Math.round(p.score)}đ
                </div>
              </div>
            </div>
          ))
        ) : (
          <>
            <div className="avh-card flex items-center gap-2.5 rounded-2xl border-cyan-400/50 p-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/20 text-lg">
                {selfEmoji}
              </div>
              <div className="text-xs">
                <div className="font-bold text-cyan-200">{selfName} (Bạn)</div>
                <div className="font-mono-code text-cyan-300">
                  {ownerCounts.get(selfPlayerId) || 0} ô • {soloScore}đ
                </div>
              </div>
            </div>
            <div className="avh-card flex items-center gap-2.5 rounded-2xl border-rose-400/50 p-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/20 text-lg">
                {BOT_EMOJI}
              </div>
              <div className="text-xs">
                <div className="font-bold text-rose-200">{BOT_NAME}</div>
                <div className="font-mono-code text-rose-300">
                  {ownerCounts.get(BOT_ID) || 0} ô • {botScore}đ
                </div>
              </div>
            </div>
            <div className="avh-card flex flex-col justify-center rounded-2xl p-3 text-center">
              <div className="text-[10px] uppercase text-slate-400">Chuỗi đúng</div>
              <div className="font-display text-xl font-bold text-amber-300">{soloCombo}x</div>
            </div>
            <div className="avh-card flex flex-col justify-center rounded-2xl p-3 text-center">
              <div className="text-[10px] uppercase text-slate-400">Bingo 5 ô</div>
              <div className="font-display text-xl font-bold text-emerald-300">{soloLines.length}</div>
            </div>
          </>
        )}
      </div>

      {/* Sự kiện mới nhất */}
      <div className="rounded-xl border border-white/10 bg-slate-950/75 px-4 py-2 text-center text-xs font-semibold text-slate-200">
        <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-amber-400" />
        {lastEvent}
      </div>

      {/* BÀN CỜ CHUNG 5x5 */}
      <div className="avh-card rounded-3xl p-3 sm:p-5">
        <div className="grid grid-cols-5 gap-2 sm:gap-2.5">
          {tiles.map((tile) => {
            const isMine = tile.ownerId === selfPlayerId;
            const isTaken = Boolean(tile.ownerId);
            const isLocked = Date.now() < (lockedTiles[tile.index] || 0);
            const canClick = !isMine && (!isTaken || stealEnabled) && !isLocked;

            return (
              <button
                key={tile.index}
                type="button"
                disabled={!canClick}
                onClick={() => handleOpenTile(tile)}
                className={`relative flex min-h-[72px] flex-col items-center justify-center rounded-2xl border-2 p-2 text-center transition active:scale-95 sm:min-h-[86px] ${
                  isLocked
                    ? "border-rose-500/50 bg-rose-950/50 opacity-70"
                    : isTaken
                    ? "text-white shadow-lg"
                    : tile.isCrown
                    ? "border-amber-400/70 bg-amber-500/15 hover:scale-[1.03] hover:bg-amber-500/25"
                    : "border-white/15 bg-slate-950/80 hover:scale-[1.03] hover:border-cyan-400/70 hover:bg-cyan-500/10"
                }`}
                style={
                  isTaken
                    ? {
                        borderColor: tile.ownerColor || "#22d3ee",
                        backgroundColor: `${tile.ownerColor || "#22d3ee"}33`,
                      }
                    : undefined
                }
              >
                {tile.isCrown && (
                  <Crown className="absolute right-1.5 top-1.5 h-3.5 w-3.5 text-amber-300" />
                )}
                {isLocked && (
                  <Lock className="absolute left-1.5 top-1.5 h-3.5 w-3.5 text-rose-400" />
                )}
                {isTaken && tile.ownerEmoji && (
                  <span className="mb-0.5 text-base leading-none">{tile.ownerEmoji}</span>
                )}
                <span className="font-display break-words text-[11px] font-bold leading-tight text-white sm:text-xs">
                  {tile.en}
                </span>
                {isTaken && (
                  <span className="mt-0.5 hidden max-w-full truncate text-[9px] text-white/80 sm:block">
                    {tile.vi}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Popup chọn nhanh nghĩa Tiếng Việt của ô */}
      {activeTile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="avh-card animate-pop relative w-full max-w-md rounded-3xl border-cyan-400/40 p-6">
            <button
              type="button"
              onClick={() => setSelectedIdx(null)}
              className="absolute right-4 top-4 rounded-xl border border-white/10 p-1.5 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                {activeTile.isCrown
                  ? "👑 Ô VƯƠNG MIỆN (x2 ĐIỂM)"
                  : activeTile.ownerId
                  ? "⚔️ CƯỚP Ô ĐỐI THỦ (+40 THƯỞNG)"
                  : "CHIẾM Ô ĐẤT"}
              </div>
              <div className="mt-2 flex items-center justify-center gap-2">
                <h3 className="font-display text-3xl font-extrabold text-white">
                  {activeTile.en}
                </h3>
                <button
                  type="button"
                  onClick={() => speakEnglish(activeTile.en)}
                  className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 p-2 text-cyan-300"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>
              <div className="font-mono-code text-xs text-slate-400">
                {activeTile.ipa} • {activeTile.pos}
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              {activeTile.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAnswer(idx)}
                  className="flex w-full items-center gap-3 rounded-2xl border-2 border-white/12 bg-slate-950/80 px-4 py-3 text-left text-sm font-bold text-white transition hover:border-cyan-400 hover:bg-cyan-500/15 active:scale-[0.98]"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 font-mono-code text-xs">
                    {idx + 1}
                  </span>
                  <span>{opt}</span>
                </button>
              ))}
            </div>

            {modalFeedback && (
              <div
                className={`mt-4 text-center text-xs font-bold ${
                  modalFeedback.ok ? "text-emerald-300" : "text-rose-400"
                }`}
              >
                {modalFeedback.text}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
