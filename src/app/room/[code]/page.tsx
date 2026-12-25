"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import confetti from "canvas-confetti";
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  RotateCcw,
  Send,
  Share2,
  Trophy,
  Users,
} from "lucide-react";
import {
  DIFFICULTY_SPECS,
  GAME_LIST,
  GAME_REGISTRY,
  getDefaultMode,
} from "@/games/registry";
import { soundEngine } from "@/games/audio";
import { TerritoryClashArena } from "@/games/territory-clash/TerritoryClashArena";
import { WordTugArena } from "@/games/word-tug/WordTugArena";
import { FlashVocabArena } from "@/games/flash-vocab/FlashVocabArena";
import { WordMatchArena } from "@/games/word-match/WordMatchArena";
import { getAvatarMeta } from "@/server/shopCatalog";
import { TypeForgeArena } from "@/games/typeforge/TypeForgeArena";
import { WordBombArena } from "@/games/word-bomb/WordBombArena";
import { CipherRaceArena } from "@/games/cipher-race/CipherRaceArena";
import { NeuralRushArena } from "@/games/neural-rush/NeuralRushArena";
import { usePlayer } from "@/components/PlayerContext";
import { AvatarBadge, RankPill, TitleTag } from "@/components/AvatarBadge";
import { AuthModal } from "@/components/AuthModal";
import type { DifficultyLevel, GameType, RoomDetail } from "@/types/game";

const QUICK_EMOTES = ["🔥 Hay quá!", "🚀 Sẵn sàng!", "😅 Khó ghê!", "😎 Chơi lại!"];

export default function PartyRoomPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = String(params?.code || "").toUpperCase();
  const { player, loading: playerLoading, refreshPlayer } = usePlayer();

  const [room, setRoom] = useState<RoomDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);
  const [copiedType, setCopiedType] = useState<"code" | "link" | null>(null);
  const [chatText, setChatText] = useState("");
  const [countdownNum, setCountdownNum] = useState<number | null>(null);
  const prevStatusRef = useRef<string | null>(null);
  const lastCountRef = useRef<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const joinAndSync = useCallback(async () => {
    if (!player || !code) return;
    const res = await fetch(`/api/rooms/${code}/join`, { method: "POST" });
    const data = (await res.json()) as { room?: RoomDetail; error?: string };
    if (!res.ok || !data.room) {
      setError(data.error || "Không tìm thấy phòng.");
      return;
    }
    setRoom(data.room);
    setJoined(true);
    setError(null);
  }, [player, code]);

  useEffect(() => {
    if (!playerLoading && player && !joined) {
      void joinAndSync();
    }
  }, [playerLoading, player, joined, joinAndSync]);

  useEffect(() => {
    if (!code) return;
    let active = true;
    const pollMs =
      room?.status === "playing" || room?.status === "countdown" ? 300 : 1200;
    const iv = setInterval(async () => {
      if (!active) return;
      const res = await fetch(`/api/rooms/${code}/state`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { room?: RoomDetail };
      if (data.room && active) {
        setRoom(data.room);
      }
    }, pollMs);
    return () => {
      active = false;
      clearInterval(iv);
    };
  }, [code, room?.status]);

  useEffect(() => {
    if (!room || room.status !== "countdown" || !room.countdownEndsAt) {
      setCountdownNum(null);
      lastCountRef.current = null;
      return;
    }
    const target = new Date(room.countdownEndsAt).getTime();
    const tick = () => {
      const left = Math.ceil((target - Date.now()) / 1000);
      setCountdownNum(Math.max(0, left));
      if (left !== lastCountRef.current && left >= 0 && left <= 3) {
        lastCountRef.current = left;
        soundEngine.playCountdown(left === 0);
      }
    };
    tick();
    const iv = setInterval(tick, 120);
    return () => clearInterval(iv);
  }, [room?.status, room?.countdownEndsAt]);

  useEffect(() => {
    if (!room) return;
    if (prevStatusRef.current !== "finished" && room.status === "finished") {
      soundEngine.playVictory();
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      void refreshPlayer();
    }
    prevStatusRef.current = room.status;
  }, [room?.status, refreshPlayer]);

  const sendAction = useCallback(
    async (payload: Record<string, unknown>) => {
      const res = await fetch(`/api/rooms/${code}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        result?: Record<string, unknown>;
        room?: RoomDetail;
      };
      if (data.room) setRoom(data.room);
      return data;
    },
    [code]
  );

  const handleSettings = async (patch: Record<string, unknown>) => {
    const res = await fetch(`/api/rooms/${code}/settings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = (await res.json()) as { room?: RoomDetail };
    if (data.room) setRoom(data.room);
  };

  const handleToggleReady = async () => {
    const res = await fetch(`/api/rooms/${code}/ready`, { method: "POST" });
    const data = (await res.json()) as { room?: RoomDetail };
    if (data.room) setRoom(data.room);
  };

  const handleStart = async () => {
    const res = await fetch(`/api/rooms/${code}/start`, { method: "POST" });
    const data = (await res.json()) as { room?: RoomDetail; error?: string };
    if (data.room) setRoom(data.room);
    else if (data.error) setError(data.error);
  };

  const handleRematch = async () => {
    const res = await fetch(`/api/rooms/${code}/rematch`, { method: "POST" });
    const data = (await res.json()) as { room?: RoomDetail };
    if (data.room) setRoom(data.room);
  };

  const handleLeave = async () => {
    await fetch(`/api/rooms/${code}/leave`, { method: "POST" });
    router.push("/rooms");
  };

  const handleSendChat = async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setChatText("");
    await fetch(`/api/rooms/${code}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: clean }),
    });
    const st = await fetch(`/api/rooms/${code}/state`, { cache: "no-store" });
    if (st.ok) {
      const d = (await st.json()) as { room?: RoomDetail };
      if (d.room) setRoom(d.room);
    }
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const copyText = (kind: "code" | "link") => {
    const value =
      kind === "code"
        ? code
        : typeof window !== "undefined"
        ? `${window.location.origin}/room/${code}`
        : code;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedType(kind);
    setTimeout(() => setCopiedType(null), 1600);
  };

  if (!playerLoading && !player) {
    return (
      <div className="py-12 text-center">
        <h2 className="font-display text-2xl font-bold text-white">
          Bạn được mời vào phòng{" "}
          <span className="font-mono-code text-cyan-400">{code}</span>
        </h2>
        <p className="mt-1 text-sm text-slate-400">Đặt tên nhân vật để vào thẳng phòng chờ cùng bạn bè!</p>
        <AuthModal forced onSuccess={() => void joinAndSync()} />
      </div>
    );
  }

  if (error && !room) {
    return (
      <div className="avh-card mx-auto max-w-md rounded-3xl p-8 text-center">
        <div className="font-display text-2xl font-bold text-rose-300">Không thể vào phòng</div>
        <p className="mt-2 text-sm text-slate-400">{error}</p>
        <button
          type="button"
          onClick={() => router.push("/rooms")}
          className="mt-5 rounded-xl bg-cyan-400 px-5 py-2.5 font-display text-xs font-bold uppercase text-slate-950"
        >
          Về Danh Sách Phòng
        </button>
      </div>
    );
  }

  if (!room || !player) {
    return (
      <div className="avh-card rounded-3xl p-12 text-center text-sm text-slate-400">
        Đang kết nối phòng chơi {code}...
      </div>
    );
  }

  const isHost = room.hostPlayerId === player.id;
  const selfPlayer = room.players.find((p) => p.playerId === player.id);
  const gameMeta = GAME_REGISTRY[room.gameType];
  const multiModes = gameMeta.modes.filter((m) => m.supportsMultiplayer);

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header phòng */}
      <div className="avh-card flex flex-wrap items-center justify-between gap-4 rounded-3xl px-5 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${gameMeta.badgeClass}`}>
              {gameMeta.name}
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-300">
              Cấp {room.difficulty} • {gameMeta.tagline}
            </span>
          </div>
          <h1 className="font-display mt-1 text-xl font-bold text-white">{room.name}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => copyText("code")}
            className="flex items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-2 font-mono-code text-sm font-extrabold tracking-widest text-cyan-300 hover:bg-cyan-500/25"
          >
            {room.code}
            {copiedType === "code" ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => copyText("link")}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-slate-200 hover:border-cyan-400/40"
          >
            <Share2 className="h-3.5 w-3.5" />
            {copiedType === "link" ? "Đã chép link!" : "Chép link mời"}
          </button>
          <button
            type="button"
            onClick={handleLeave}
            className="flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5" /> Rời phòng
          </button>
        </div>
      </div>

      {/* Đếm ngược */}
      {room.status === "countdown" && (
        <div className="avh-card flex flex-col items-center justify-center rounded-3xl py-24 text-center">
          <div className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-300">
            {gameMeta.name} — {gameMeta.tagline}
          </div>
          <div className="font-display animate-pop mt-3 text-8xl font-extrabold text-white drop-shadow-[0_0_32px_rgba(34,211,238,0.65)]">
            {countdownNum && countdownNum > 0 ? countdownNum : "BẮT ĐẦU!"}
          </div>
        </div>
      )}

      {/* Sảnh chờ */}
      {room.status === "waiting" && (
        <div className="grid gap-5 lg:grid-cols-[1.3fr_0.9fr]">
          <div className="space-y-5">
            <div className="avh-card space-y-4 rounded-3xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-sm font-bold uppercase tracking-wider text-slate-200">
                  {isHost ? "Đổi Game & Cài Đặt (Chủ phòng)" : "Cấu hình trận đấu"}
                </span>
                <span className="text-xs text-cyan-300">
                  {gameMeta.difficultyNotes[room.difficulty]}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {GAME_LIST.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      handleSettings({
                        gameType: g.id as GameType,
                        mode: getDefaultMode(g.id, true),
                      })
                    }
                    className={`rounded-2xl border p-3 text-left transition ${
                      room.gameType === g.id
                        ? "border-cyan-400 bg-cyan-500/20 text-white"
                        : "border-white/10 bg-slate-950/60 text-slate-400"
                    } ${isHost ? "hover:border-white/30" : "cursor-default opacity-80"}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display text-xs font-bold">{g.name}</span>
                      {g.coopHighlight ? (
                        <span className="rounded bg-fuchsia-500/25 px-1.5 py-0.5 text-[9px] font-bold text-fuchsia-200">
                          CHUNG
                        </span>
                      ) : g.easyRecommended ? (
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                          DỄ
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 text-[10px] opacity-80">{g.tagline}</div>
                  </button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-wrap gap-1.5">
                  {multiModes.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => handleSettings({ mode: m.id })}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                        room.mode === m.id
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                          : "border-white/10 bg-slate-950/60 text-slate-400"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1">
                  {DIFFICULTY_SPECS.map((d) => (
                    <button
                      key={d.level}
                      type="button"
                      disabled={!isHost}
                      onClick={() => handleSettings({ difficulty: d.level as DifficultyLevel })}
                      className={`flex-1 rounded-xl border py-1.5 text-[11px] font-bold ${
                        room.difficulty === d.level
                          ? "border-amber-400 bg-amber-500/20 text-amber-200"
                          : "border-white/10 bg-slate-950/60 text-slate-400"
                      }`}
                    >
                      C{d.level}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-300">
                <strong className="text-emerald-300">Cách chơi: </strong>
                {gameMeta.howToPlay}
              </div>
            </div>

            <div className="avh-card rounded-3xl p-5">
              <div className="mb-3 flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-slate-200">
                <Users className="h-4 w-4 text-cyan-400" />
                Thành viên ({room.players.length}/{room.maxPlayers})
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {room.players.map((p) => (
                  <div
                    key={p.playerId}
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/70 p-3"
                  >
                    <AvatarBadge
                      avatarId={p.avatarId}
                      accentColor={p.accentColor}
                      frameId={p.frameId}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-white">
                          {p.displayName}
                        </span>
                        {p.playerId === room.hostPlayerId && (
                          <Crown className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        )}
                      </div>
                      <TitleTag titleId={p.titleId} />
                      <div className="mt-1">
                        <RankPill rank={p.rank} compact />
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                        p.isReady || p.playerId === room.hostPlayerId
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {p.playerId === room.hostPlayerId ? "CHỦ PHÒNG" : p.isReady ? "SẴN SÀNG" : "ĐANG CHỜ"}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                {isHost ? (
                  <button
                    type="button"
                    onClick={handleStart}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-slate-950 shadow-[0_0_24px_-6px_rgba(34,211,238,0.65)] hover:brightness-110"
                  >
                    <Play className="h-4 w-4" /> Bắt Đầu Trận ({room.players.length} người)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleToggleReady}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-2xl py-3.5 font-display text-sm font-bold uppercase tracking-wider transition ${
                      selfPlayer?.isReady
                        ? "border border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                        : "bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950"
                    }`}
                  >
                    <Check className="h-4 w-4" />
                    {selfPlayer?.isReady ? "Đã Sẵn Sàng (Bấm để hủy)" : "Sẵn Sàng"}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Chat phòng chờ */}
          <div className="avh-card flex h-[470px] flex-col rounded-3xl p-5">
            <div className="mb-3 font-display text-sm font-bold uppercase tracking-wider text-slate-200">
              Trò Chuyện Phòng Chờ
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto pr-1">
              {room.chat.length === 0 && (
                <div className="py-10 text-center text-xs text-slate-500">
                  Nhắn lời chào hoặc thả nhanh cảm xúc!
                </div>
              )}
              {room.chat.map((m) => (
                <div key={m.id} className="rounded-xl bg-slate-950/70 px-3 py-2 text-xs">
                  <span className="font-bold text-cyan-300">{m.displayName}: </span>
                  <span className="text-slate-200">{m.message}</span>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {QUICK_EMOTES.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => void handleSendChat(em)}
                  className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-semibold text-slate-300 hover:border-cyan-400/40"
                >
                  {em}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendChat(chatText);
              }}
              className="mt-2 flex gap-2"
            >
              <input
                type="text"
                maxLength={160}
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Nhập tin nhắn..."
                className="flex-1 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                className="flex items-center justify-center rounded-xl bg-cyan-400 px-3 text-slate-950"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ĐANG CHƠI */}
      {room.status === "playing" && (
        <div>
          {room.gameType === "territory_clash" && (
            <TerritoryClashArena
              difficulty={room.difficulty}
              seed={room.roundSeed}
              isMultiplayer
              selfPlayerId={player.id}
              selfName={player.displayName}
              selfEmoji={getAvatarMeta(player.avatarId).emoji}
              selfColor={player.accentColor}
              timeLimitSec={Number(room.state.timeLimitSec || 75)}
              players={room.players}
              serverState={room.state}
              onClaimTile={async (tileIndex, answerIdx) => {
                const res = await sendAction({ type: "claim_tile", tileIndex, answerIdx });
                return { ok: res.ok, error: res.error, result: res.result };
              }}
            />
          )}

          {room.gameType === "word_tug" && (
            <WordTugArena
              difficulty={room.difficulty}
              seed={room.roundSeed}
              isMultiplayer
              selfPlayerId={player.id}
              timeLimitSec={Number(room.state.timeLimitSec || 60)}
              players={room.players}
              serverState={room.state}
              onPull={async (payload) => {
                await sendAction({ type: "tug_pull", ...payload });
              }}
            />
          )}

          {room.gameType === "flash_vocab" && (
            <FlashVocabArena
              mode="sprint"
              difficulty={room.difficulty}
              seed={room.roundSeed}
              isMultiplayer
              selfPlayerId={player.id}
              totalQuestions={Number(room.state.totalQuestions || 15)}
              players={room.players}
              onProgress={(p) => void sendAction({ type: "quiz_progress", ...p })}
            />
          )}

          {room.gameType === "word_match" && (
            <WordMatchArena
              difficulty={room.difficulty}
              seed={room.roundSeed}
              isMultiplayer
              selfPlayerId={player.id}
              totalBoards={Number(room.state.totalBoards || 3)}
              players={room.players}
              onProgress={(p) => void sendAction({ type: "match_progress", ...p })}
            />
          )}

          {room.gameType === "typeforge" && (
            <TypeForgeArena
              mode={room.mode}
              difficulty={room.difficulty}
              promptText={String(room.state.promptText || "")}
              isMultiplayer
              selfPlayerId={player.id}
              players={room.players}
              bossName={room.state.bossName ? String(room.state.bossName) : undefined}
              bossMaxHp={room.state.bossMaxHp ? Number(room.state.bossMaxHp) : undefined}
              bossHp={room.state.bossHp ? Number(room.state.bossHp) : undefined}
              timeLimitSec={Number(room.state.timeLimitSec || 90)}
              attacks={Array.isArray(room.state.attacks) ? (room.state.attacks as never[]) : []}
              pveBossDmgMult={room.mode === "boss" ? player.pveBonuses.bossDmgMultiplier : 1}
              onProgress={(p) => void sendAction({ type: "progress", ...p })}
              onAttack={(targetPlayerId) => void sendAction({ type: "attack", targetPlayerId })}
              onClearAttack={(attackId) => void sendAction({ type: "clear_attack", attackId })}
              onFinish={(p) => void sendAction({ type: "finish", progressPct: 100, ...p })}
            />
          )}

          {room.gameType === "word_bomb" && (
            <WordBombArena
              mode="elimination"
              difficulty={room.difficulty}
              seed={room.roundSeed}
              isMultiplayer
              selfPlayerId={player.id}
              players={room.players}
              serverState={room.state}
              onSubmitMultiWord={async (word) => {
                const res = await sendAction({ type: "submit_word", word });
                return {
                  ok: res.ok,
                  error: res.error,
                  curse: Boolean(res.result?.curse),
                };
              }}
            />
          )}

          {room.gameType === "cipher_race" && (
            <CipherRaceArena
              mode="sprint"
              difficulty={room.difficulty}
              wordLength={Number(room.state.wordLength || 5)}
              hardMode={Boolean(room.state.hardMode)}
              roundTimeLimitSec={room.difficulty === 5 ? 45 : null}
              isMultiplayer
              selfPlayerId={player.id}
              players={room.players}
              totalRounds={Number(room.state.totalRounds || 3)}
              onGuess={async (word) => {
                const res = await sendAction({ type: "guess", word });
                return {
                  ok: res.ok,
                  error: res.error,
                  colors: res.result?.colors as ("G" | "Y" | "B")[] | undefined,
                  solved: Boolean(res.result?.solved),
                  failed: Boolean(res.result?.failed),
                  revealed: res.result?.revealed ? String(res.result.revealed) : undefined,
                };
              }}
            />
          )}

          {room.gameType === "neural_rush" && (
            <NeuralRushArena
              difficulty={room.difficulty}
              seed={room.roundSeed}
              isMultiplayer
              selfPlayerId={player.id}
              timeLimitSec={Number(room.state.timeLimitSec || 60)}
              players={room.players}
              onWaveUpdate={(p) => void sendAction({ type: "wave_update", ...p })}
            />
          )}
        </div>
      )}

      {/* KẾT THÚC */}
      {room.status === "finished" && (
        <div className="avh-card space-y-6 rounded-3xl p-6 sm:p-8">
          <div className="text-center">
            <Trophy className="mx-auto h-12 w-12 text-amber-400" />
            <h2 className="font-display mt-2 text-3xl font-extrabold text-white">
              Kết Thúc Trận Đấu!
            </h2>
            <p className="text-xs text-slate-400">
              {gameMeta.name} • Cấp độ {room.difficulty}
            </p>
            {room.gameType === "word_tug" && (
              <div className="mt-3 inline-block rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-1.5 font-display text-sm font-bold text-amber-200">
                {Number(room.state.ropePos || 0) < 0
                  ? "🔵 ĐỘI XANH CHIẾN THẮNG!"
                  : Number(room.state.ropePos || 0) > 0
                  ? "🔴 ĐỘI ĐỎ CHIẾN THẮNG!"
                  : "🤝 HÒA NHAU!"}
              </div>
            )}
            {Array.isArray(room.state.revealedSecrets) && (
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {(room.state.revealedSecrets as string[]).map((w, idx) => (
                  <span
                    key={idx}
                    className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-3 py-1 font-mono-code text-xs font-bold text-amber-200"
                  >
                    Vòng {idx + 1}: {w}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            {[...room.players]
              .sort((a, b) => (a.placement || 99) - (b.placement || 99))
              .map((p) => {
                const rw = room.rewardsByPlayer?.[p.playerId];
                return (
                  <div
                    key={p.playerId}
                    className={`flex flex-wrap items-center gap-4 rounded-2xl border p-4 ${
                      p.placement === 1
                        ? "border-amber-400/50 bg-amber-500/10"
                        : "border-white/10 bg-slate-950/70"
                    }`}
                  >
                    <div className="font-display w-8 text-center text-2xl font-extrabold text-amber-300">
                      #{p.placement || "-"}
                    </div>
                    <AvatarBadge
                      avatarId={p.avatarId}
                      accentColor={p.accentColor}
                      frameId={p.frameId}
                      size="md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-white">{p.displayName}</div>
                      <div className="font-mono-code text-xs text-slate-400">
                        {room.gameType === "typeforge"
                          ? `${Math.round(p.wpm)} WPM • Chính xác ${p.accuracy.toFixed(1)}%`
                          : `Điểm: ${Math.round(p.score)}`}
                      </div>
                    </div>
                    {rw && (
                      <div className="flex flex-wrap gap-2 font-mono-code text-xs font-bold">
                        <span className="rounded-lg bg-cyan-500/15 px-2.5 py-1 text-cyan-300">
                          +{rw.xpGained} XP
                        </span>
                        <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-amber-300">
                          +{rw.coinsGained} Xu
                        </span>
                        <span
                          className={`rounded-lg px-2.5 py-1 ${
                            rw.rpDelta >= 0
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-rose-500/15 text-rose-300"
                          }`}
                        >
                          {rw.rpDelta >= 0 ? `+${rw.rpDelta}` : rw.rpDelta} RP
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            {isHost ? (
              <>
                <button
                  type="button"
                  onClick={handleStart}
                  className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-6 py-3 font-display text-sm font-bold uppercase tracking-wider text-slate-950"
                >
                  <RotateCcw className="h-4 w-4" /> Đấu Lại Ngay
                </button>
                <button
                  type="button"
                  onClick={handleRematch}
                  className="rounded-2xl border border-white/15 bg-white/5 px-6 py-3 font-display text-sm font-bold uppercase tracking-wider text-white hover:border-cyan-400/40"
                >
                  Về Phòng Chờ (Đổi Game)
                </button>
              </>
            ) : (
              <div className="text-xs text-slate-400">Đang chờ chủ phòng bấm đấu lại hoặc đổi game...</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
