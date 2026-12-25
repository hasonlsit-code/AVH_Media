"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Bomb, Flame, Heart, Send, Sparkles } from "lucide-react";
import { soundEngine } from "../audio";
import { isValidEnglishWord } from "../data/englishDictionary";
import { lookupVietnameseMeaning } from "../data/bilingualVocab";
import { getBaseFuseMs, getMinWordLength, pickSyllable } from "../data/wordBombSyllables";
import { AvatarBadge } from "@/components/AvatarBadge";
import type { DifficultyLevel, RoomPlayerView } from "@/types/game";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

interface WordBombArenaProps {
  mode: "endless" | "elimination";
  difficulty: DifficultyLevel;
  seed: number;
  isMultiplayer: boolean;
  selfPlayerId: string;
  // Solo props
  startingHearts?: number;
  onSoloFinish?: (payload: {
    score: number;
    wpm: number;
    accuracy: number;
    elapsedMs: number;
    streak: number;
  }) => void;
  // Multiplayer props
  players?: RoomPlayerView[];
  serverState?: Record<string, unknown>;
  onSubmitMultiWord?: (word: string) => Promise<{ ok: boolean; error?: string; curse?: boolean }>;
}

export function WordBombArena({
  mode,
  difficulty,
  seed,
  isMultiplayer,
  selfPlayerId,
  startingHearts = 3,
  onSoloFinish,
  players = [],
  serverState = {},
  onSubmitMultiWord,
}: WordBombArenaProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const startTimeRef = useRef<number>(Date.now());
  const finishedRef = useRef(false);
  const lastTickSecRef = useRef<number>(-1);

  // Solo state
  const [soloRound, setSoloRound] = useState(1);
  const [soloHearts, setSoloHearts] = useState(startingHearts);
  const [soloScore, setSoloScore] = useState(0);
  const [soloCombo, setSoloCombo] = useState(0);
  const [soloMaxCombo, setSoloMaxCombo] = useState(0);
  const [soloUsedWords, setSoloUsedWords] = useState<string[]>([]);
  const [soloLetters, setSoloLetters] = useState<Set<string>>(new Set());
  const [soloFuseEnd, setSoloFuseEnd] = useState(() => Date.now() + getBaseFuseMs(difficulty, 1));
  const [soloFuseTotal, setSoloFuseTotal] = useState(() => getBaseFuseMs(difficulty, 1));
  const [soloSyllable, setSoloSyllable] = useState(() => pickSyllable(seed, 1, difficulty));

  // Shared UI state
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState<{ text: string; tone: "ok" | "err" | "curse" } | null>(null);
  const [shake, setShake] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const [submitting, setSubmitting] = useState(false);

  const isMultiTurn = isMultiplayer && String(serverState.turnPlayerId || "") === selfPlayerId;
  const activeSyllable = isMultiplayer
    ? String(serverState.currentSyllable || "IN")
    : soloSyllable;
  const minWordLen = isMultiplayer
    ? Number(serverState.minWordLength || getMinWordLength(difficulty))
    : getMinWordLength(difficulty);

  const fuseEndsAtMs = isMultiplayer
    ? serverState.fuseEndsAt
      ? new Date(String(serverState.fuseEndsAt)).getTime()
      : nowMs + 8000
    : soloFuseEnd;
  const fuseTotalMs = isMultiplayer
    ? Number(serverState.fuseMs || getBaseFuseMs(difficulty, 1))
    : soloFuseTotal;

  const remainingMs = Math.max(0, fuseEndsAtMs - nowMs);
  const fuseRatio = Math.max(0, Math.min(1, remainingMs / Math.max(1, fuseTotalMs)));
  const urgent = remainingMs < 3200;

  useEffect(() => {
    const iv = setInterval(() => {
      const n = Date.now();
      setNowMs(n);
      const secLeft = Math.ceil(Math.max(0, fuseEndsAtMs - n) / 1000);
      if (secLeft > 0 && secLeft <= 3 && secLeft !== lastTickSecRef.current) {
        lastTickSecRef.current = secLeft;
        soundEngine.playBombTick(true);
      }
    }, 80);
    return () => clearInterval(iv);
  }, [fuseEndsAtMs]);

  // Solo timeout handler
  useEffect(() => {
    if (isMultiplayer || finishedRef.current) return;
    if (remainingMs <= 0) {
      soundEngine.playBombExplode();
      setShake(true);
      setTimeout(() => setShake(false), 450);
      const nextHearts = soloHearts - 1;
      setSoloCombo(0);
      setFeedback({ text: `BÙM! Hết giờ ở cụm "${soloSyllable}"!`, tone: "err" });
      if (nextHearts <= 0) {
        finishedRef.current = true;
        setSoloHearts(0);
        onSoloFinish?.({
          score: soloScore,
          wpm: 0,
          accuracy: soloUsedWords.length > 0 ? 100 : 60,
          elapsedMs: Date.now() - startTimeRef.current,
          streak: soloMaxCombo,
        });
      } else {
        setSoloHearts(nextHearts);
        const nr = soloRound + 1;
        const fm = getBaseFuseMs(difficulty, nr);
        setSoloRound(nr);
        setSoloSyllable(pickSyllable(seed, nr, difficulty));
        setSoloFuseTotal(fm);
        setSoloFuseEnd(Date.now() + fm);
        setInput("");
        lastTickSecRef.current = -1;
      }
    }
  }, [
    remainingMs,
    isMultiplayer,
    soloHearts,
    soloSyllable,
    soloScore,
    soloUsedWords.length,
    soloMaxCombo,
    soloRound,
    difficulty,
    seed,
    onSoloFinish,
  ]);

  useEffect(() => {
    if (!isMultiplayer || isMultiTurn) {
      inputRef.current?.focus();
    }
  }, [isMultiplayer, isMultiTurn, activeSyllable]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (finishedRef.current || submitting) return;
    const word = input.trim().toLowerCase();
    if (!word) return;

    if (isMultiplayer && onSubmitMultiWord) {
      if (!isMultiTurn) return;
      setSubmitting(true);
      const res = await onSubmitMultiWord(word);
      setSubmitting(false);
      if (res.ok) {
        soundEngine.playAccept();
        const vi = lookupVietnameseMeaning(word);
        const viNote = vi ? ` (${vi.vi})` : "";
        setInput("");
        setFeedback({
          text: res.curse
            ? `${word.toUpperCase()}${viNote} — ĐÃ GỬI LỜI NGUYỀN!`
            : `Chính xác: ${word.toUpperCase()}${viNote}`,
          tone: res.curse ? "curse" : "ok",
        });
      } else {
        soundEngine.playError();
        setShake(true);
        setTimeout(() => setShake(false), 320);
        setFeedback({ text: res.error || "Từ không hợp lệ!", tone: "err" });
      }
      return;
    }

    // Solo validation
    if (!/^[a-z]+$/.test(word) || word.length < minWordLen) {
      soundEngine.playError();
      setShake(true);
      setTimeout(() => setShake(false), 280);
      setFeedback({ text: `Cần tối thiểu ${minWordLen} chữ cái Tiếng Anh.`, tone: "err" });
      return;
    }
    if (!word.includes(soloSyllable.toLowerCase())) {
      soundEngine.playError();
      setShake(true);
      setTimeout(() => setShake(false), 280);
      setFeedback({ text: `Từ phải chứa cụm "${soloSyllable}"!`, tone: "err" });
      return;
    }
    if (soloUsedWords.includes(word)) {
      soundEngine.playError();
      setShake(true);
      setTimeout(() => setShake(false), 280);
      setFeedback({ text: `Từ "${word.toUpperCase()}" đã dùng rồi!`, tone: "err" });
      return;
    }
    if (!isValidEnglishWord(word)) {
      // Fallback to full 275k English dictionary on server
      setSubmitting(true);
      let serverValid = false;
      try {
        const chk = await fetch(`/api/dictionary/check?word=${encodeURIComponent(word)}`);
        if (chk.ok) {
          const d = (await chk.json()) as { valid?: boolean };
          serverValid = Boolean(d.valid);
        }
      } catch {
        serverValid = false;
      }
      setSubmitting(false);
      if (!serverValid) {
        soundEngine.playError();
        setShake(true);
        setTimeout(() => setShake(false), 280);
        setFeedback({ text: `"${word.toUpperCase()}" chưa có trong từ điển.`, tone: "err" });
        return;
      }
    }

    // Accepted!
    const isLong = word.length >= 9;
    const pts = word.length * 15 + soloCombo * 8 + (isLong ? 60 : 0);
    soundEngine.playAccept();
    setSoloUsedWords((prev) => [word, ...prev].slice(0, 30));
    setSoloScore((s) => s + pts);
    const nextCombo = soloCombo + 1;
    setSoloCombo(nextCombo);
    if (nextCombo > soloMaxCombo) setSoloMaxCombo(nextCombo);

    const nextLetters = new Set(soloLetters);
    for (const ch of word.toUpperCase()) {
      if (ch >= "A" && ch <= "Z") nextLetters.add(ch);
    }
    let bonusNote = "";
    if (nextLetters.size >= 26) {
      nextLetters.clear();
      setSoloHearts((h) => Math.min(5, h + 1));
      setSoloScore((s) => s + 150);
      bonusNote = " • A–Z Complete! +1♥ +150pts";
      soundEngine.playLevelUp();
    }
    setSoloLetters(nextLetters);

    const nr = soloRound + 1;
    const fm = getBaseFuseMs(difficulty, nr);
    setSoloRound(nr);
    setSoloSyllable(pickSyllable(seed, nr, difficulty));
    setSoloFuseTotal(fm);
    setSoloFuseEnd(Date.now() + fm);
    setInput("");
    lastTickSecRef.current = -1;
    const vi = lookupVietnameseMeaning(word);
    setFeedback({
      text: `+${pts} đ — ${word.toUpperCase()}${vi ? ` (${vi.vi})` : ""}${isLong ? " — THƯỞNG TỪ DÀI!" : ""}${bonusNote}`,
      tone: isLong ? "curse" : "ok",
    });
  };

  const selfMultiLetters = useMemo(() => {
    if (!isMultiplayer) return soloLetters;
    const me = players.find((p) => p.playerId === selfPlayerId);
    const list = Array.isArray(me?.meta?.letters) ? (me!.meta.letters as string[]) : [];
    return new Set(list);
  }, [isMultiplayer, players, selfPlayerId, soloLetters]);

  const selfMultiHearts = useMemo(() => {
    if (!isMultiplayer) return soloHearts;
    return players.find((p) => p.playerId === selfPlayerId)?.hp ?? 0;
  }, [isMultiplayer, players, selfPlayerId, soloHearts]);

  const ringCircumference = 2 * Math.PI * 66;
  const dashOffset = ringCircumference * (1 - fuseRatio);

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="grid grid-cols-3 gap-3">
        <div className="avh-card rounded-2xl p-3.5 text-center">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Số Tim
          </div>
          <div className="mt-1 flex items-center justify-center gap-1">
            {Array.from({ length: Math.max(3, selfMultiHearts) }).map((_, i) => (
              <Heart
                key={i}
                className={`h-5 w-5 ${
                  i < selfMultiHearts
                    ? "fill-rose-500 text-rose-400"
                    : "text-slate-700"
                }`}
              />
            ))}
          </div>
        </div>
        <div className="avh-card rounded-2xl p-3.5 text-center">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Vòng
          </div>
          <div className="font-display mt-0.5 text-2xl font-bold text-amber-300">
            #{isMultiplayer ? Number(serverState.round || 1) : soloRound}
          </div>
        </div>
        <div className="avh-card rounded-2xl p-3.5 text-center">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Điểm số
          </div>
          <div className="font-display mt-0.5 text-2xl font-bold text-cyan-300">
            {isMultiplayer
              ? Math.round(players.find((p) => p.playerId === selfPlayerId)?.score || 0)
              : soloScore}
          </div>
        </div>
      </div>

      {/* Multiplayer Table */}
      {isMultiplayer && players.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {players.map((p) => {
            const holdsBomb = String(serverState.turnPlayerId || "") === p.playerId;
            return (
              <div
                key={p.playerId}
                className={`avh-card flex items-center gap-3 rounded-2xl p-3 transition ${
                  holdsBomb
                    ? "border-rose-500 bg-rose-950/30 shadow-[0_0_24px_-6px_rgba(251,113,133,0.65)]"
                    : !p.isAlive
                    ? "opacity-40 grayscale"
                    : ""
                }`}
              >
                <AvatarBadge avatarId={p.avatarId} accentColor={p.accentColor} frameId={p.frameId} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 truncate text-xs font-bold text-slate-100">
                    {p.displayName}
                    {holdsBomb && <Bomb className="h-3.5 w-3.5 shrink-0 text-rose-400 animate-pulse" />}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <Heart
                        key={idx}
                        className={`h-3 w-3 ${idx < p.hp ? "fill-rose-500 text-rose-400" : "text-slate-700"}`}
                      />
                    ))}
                    <span className="ml-auto font-mono-code text-[11px] text-cyan-300">
                      {Math.round(p.score)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Center Bomb Arena */}
      <div
        className={`avh-card relative flex flex-col items-center rounded-3xl p-6 sm:p-10 ${
          shake ? "animate-shake border-rose-500/70" : ""
        }`}
      >
        {isMultiplayer && Boolean(serverState.lastEvent) && (
          <div className="mb-4 rounded-full border border-white/10 bg-white/5 px-4 py-1 text-xs font-medium text-slate-300">
            {String(serverState.lastEvent)}
          </div>
        )}

        {/* Radial Fuse Bomb */}
        <div className={`relative flex h-44 w-44 items-center justify-center ${urgent ? "animate-bomb-pulse" : ""}`}>
          <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 156 156">
            <circle
              cx="78"
              cy="78"
              r="66"
              fill="rgba(15,23,42,0.75)"
              stroke="rgba(148,163,184,0.18)"
              strokeWidth="10"
            />
            <circle
              cx="78"
              cy="78"
              r="66"
              fill="none"
              stroke={urgent ? "#fb7185" : "#fbbf24"}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset] duration-75"
            />
          </svg>
          <div className="relative flex flex-col items-center text-center">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Phải chứa
            </span>
            <span className="font-display text-4xl font-extrabold tracking-widest text-white drop-shadow-[0_0_16px_rgba(251,113,133,0.55)]">
              {activeSyllable.toUpperCase()}
            </span>
            <span className={`font-mono-code mt-1 text-xs font-bold ${urgent ? "text-rose-400" : "text-amber-300"}`}>
              {(remainingMs / 1000).toFixed(1)}s
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400">
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">
            Tối thiểu {minWordLen} chữ cái
          </span>
          <span className="flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1 text-amber-300">
            <Flame className="h-3 w-3" /> Từ ≥ 9 chữ = Gây nguyền / Thưởng lớn!
          </span>
        </div>

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="mt-6 flex w-full max-w-md gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => {
              setInput(e.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase());
              soundEngine.playKey();
            }}
            disabled={isMultiplayer && !isMultiTurn}
            placeholder={
              isMultiplayer && !isMultiTurn
                ? "Đang chờ tới lượt bạn..."
                : `Gõ từ Tiếng Anh chứa "${activeSyllable}"...`
            }
            autoComplete="off"
            spellCheck={false}
            className="font-mono-code flex-1 rounded-2xl border border-cyan-400/35 bg-slate-950/80 px-5 py-3.5 text-center text-lg font-bold tracking-widest text-white uppercase placeholder:font-sans placeholder:text-xs placeholder:tracking-normal placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={(isMultiplayer && !isMultiTurn) || submitting}
            className="flex items-center justify-center rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 px-5 font-bold text-slate-950 transition hover:brightness-110 disabled:opacity-40"
          >
            <Send className="h-5 w-5" />
          </button>
        </form>

        {feedback && (
          <div
            className={`mt-3 text-xs font-semibold ${
              feedback.tone === "ok"
                ? "text-emerald-300"
                : feedback.tone === "curse"
                ? "text-amber-300"
                : "text-rose-400"
            }`}
          >
            {feedback.tone === "curse" && <Sparkles className="mr-1 inline h-3.5 w-3.5" />}
            {feedback.text}
          </div>
        )}
      </div>

      {/* A–Z Alphabet Grind Tracker */}
      <div className="avh-card rounded-2xl p-4">
        <div className="mb-2.5 flex items-center justify-between text-xs">
          <span className="font-semibold uppercase tracking-wider text-slate-400">
            Bảng Chữ Cái ({selfMultiLetters.size}/26)
          </span>
          <span className="text-emerald-300">Đủ A–Z được hồi +1 Tim!</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ALPHABET.map((ch) => {
            const lit = selfMultiLetters.has(ch);
            return (
              <span
                key={ch}
                className={`flex h-7 w-7 items-center justify-center rounded-lg border font-mono-code text-xs font-bold transition ${
                  lit
                    ? "border-cyan-400/60 bg-cyan-500/25 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.3)]"
                    : "border-white/5 bg-slate-900/60 text-slate-600"
                }`}
              >
                {ch}
              </span>
            );
          })}
        </div>
      </div>

      {/* Recent Words Feed */}
      {!isMultiplayer && soloUsedWords.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {soloUsedWords.slice(0, 12).map((w) => (
            <span
              key={w}
              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-mono-code text-xs text-slate-300 uppercase"
            >
              {w}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
