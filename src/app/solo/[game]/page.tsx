"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import confetti from "canvas-confetti";
import {
  ArrowLeft,
  BookOpenCheck,
  Coins,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
  Volume2,
} from "lucide-react";
import { DIFFICULTY_SPECS, GAME_REGISTRY, getDefaultMode, isValidGameType } from "@/games/registry";
import { speakEnglish } from "@/games/speech";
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
import { RankPill } from "@/components/AvatarBadge";
import type { DifficultyLevel, GameType, RewardBreakdown, VocabItem } from "@/types/game";

interface SoloRunState {
  runId: string;
  seed: number;
  mode: string;
  difficulty: DifficultyLevel;
  setup: Record<string, unknown>;
}

export default function SoloGamePage() {
  const params = useParams<{ game: string }>();
  const rawGame = String(params?.game || "flash_vocab");
  const gameType: GameType = isValidGameType(rawGame) ? rawGame : "flash_vocab";
  const meta = GAME_REGISTRY[gameType];
  const soloModes = meta.modes.filter((m) => m.supportsSolo);

  const { player, openAuthModal, openCreateRoom, setPlayer } = usePlayer();
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(1);
  const [mode, setMode] = useState(() => getDefaultMode(gameType, false));
  const [run, setRun] = useState<SoloRunState | null>(null);
  const [reward, setReward] = useState<RewardBreakdown | null>(null);
  const [vocabReview, setVocabReview] = useState<VocabItem[]>([]);
  const [starting, setStarting] = useState(false);

  const startRun = useCallback(async () => {
    if (!player) {
      openAuthModal("guest");
      return;
    }
    setStarting(true);
    setReward(null);
    setVocabReview([]);
    const res = await fetch("/api/solo/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gameType, mode, difficulty }),
    });
    const data = (await res.json()) as SoloRunState & { error?: string };
    setStarting(false);
    if (res.ok && data.runId) {
      setRun(data);
    }
  }, [player, openAuthModal, gameType, mode, difficulty]);

  const submitSolo = useCallback(
    async (payload: {
      score: number;
      wpm: number;
      accuracy: number;
      elapsedMs: number;
      charCount?: number;
      keystrokeStdDev?: number;
      streak?: number;
      encounteredVocab?: VocabItem[];
    }) => {
      if (!run) return;
      if (payload.encounteredVocab) {
        setVocabReview(payload.encounteredVocab);
      }
      const res = await fetch("/api/solo/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          runId: run.runId,
          score: payload.score,
          wpm: payload.wpm,
          accuracy: payload.accuracy,
          elapsedMs: payload.elapsedMs,
          charCount: payload.charCount,
          keystrokeStdDev: payload.keystrokeStdDev,
          streak: payload.streak,
        }),
      });
      const data = (await res.json()) as {
        reward?: RewardBreakdown;
        player?: typeof player;
      };
      if (data.reward) {
        setReward(data.reward);
        if (data.reward.leveledUp || payload.score >= 250) {
          confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
        }
      }
      if (data.player) setPlayer(data.player);
    },
    [run, setPlayer]
  );

  const stat = player?.stats?.[gameType];

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-slate-900/70 text-slate-300 hover:border-cyan-400/40"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold tracking-wider text-white sm:text-3xl">
                {meta.name}
              </h1>
              <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${meta.badgeClass}`}>
                CHƠI SOLO
              </span>
              {meta.easyRecommended && (
                <span className="rounded-full border border-emerald-400/45 bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-emerald-200">
                  Siêu dễ
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">{meta.description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {stat && <RankPill rank={stat.rank} />}
          <button
            type="button"
            onClick={() => openCreateRoom(gameType)}
            className="flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500 hover:text-slate-950"
          >
            <Users className="h-3.5 w-3.5" /> Rủ Bạn Chơi Chung
          </button>
        </div>
      </div>

      {/* Màn chuẩn bị */}
      {!run && (
        <div className="avh-card space-y-5 rounded-3xl p-6 sm:p-8">
          <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4 text-xs leading-relaxed text-emerald-200">
            <strong className="uppercase tracking-wider">Hướng dẫn cách chơi: </strong>
            {meta.howToPlay}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                Chọn chế độ
              </div>
              <div className="space-y-2">
                {soloModes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`w-full rounded-2xl border p-3.5 text-left transition ${
                      mode === m.id
                        ? "border-cyan-400 bg-cyan-500/15"
                        : "border-white/10 bg-slate-950/60 hover:border-white/25"
                    }`}
                  >
                    <div className="font-display text-sm font-bold text-white">{m.label}</div>
                    <div className="text-xs text-slate-400">{m.description}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                <span>Độ khó</span>
                <span className="text-amber-300">
                  Nhân thưởng {DIFFICULTY_SPECS.find((d) => d.level === difficulty)?.multiplier}x
                </span>
              </div>
              <div className="space-y-1.5">
                {DIFFICULTY_SPECS.map((d) => (
                  <button
                    key={d.level}
                    type="button"
                    onClick={() => setDifficulty(d.level)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                      difficulty === d.level
                        ? "border-cyan-400 bg-cyan-500/15 text-white"
                        : "border-white/10 bg-slate-950/60 text-slate-400 hover:border-white/25"
                    }`}
                  >
                    <span className="shrink-0 font-display font-bold">
                      Cấp {d.level} {d.name}
                    </span>
                    <span className="truncate text-[11px] opacity-80">{meta.difficultyNotes[d.level]}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {player && (
            <div className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-slate-950/60 p-3 text-xs text-slate-300">
              <span className="font-bold text-emerald-300">Hiệu ứng Trang bị PvE:</span>
              <span>Sát thương Boss {Math.round(player.pveBonuses.bossDmgMultiplier * 100)}%</span>
              <span>•</span>
              <span>Thưởng Xu/XP {Math.round(player.pveBonuses.rewardMultiplier * 100)}%</span>
              <span>•</span>
              <span>Khiên +{player.pveBonuses.extraHp} HP</span>
            </div>
          )}

          <button
            type="button"
            disabled={starting}
            onClick={startRun}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 py-4 font-display text-base font-bold uppercase tracking-wider text-slate-950 shadow-[0_0_28px_-6px_rgba(34,211,238,0.55)] hover:brightness-110 disabled:opacity-50"
          >
            <Play className="h-5 w-5" />
            {starting ? "Đang chuẩn bị bàn chơi..." : `Bắt Đầu ${meta.name}`}
          </button>
        </div>
      )}

      {/* Đấu trường đang chạy */}
      {run && !reward && player && (
        <div>
          {gameType === "territory_clash" && (
            <TerritoryClashArena
              key={run.runId}
              difficulty={run.difficulty}
              seed={run.seed}
              isMultiplayer={false}
              selfPlayerId={player.id}
              selfName={player.displayName}
              selfEmoji={getAvatarMeta(player.avatarId).emoji}
              selfColor={player.accentColor}
              stealEnabled={Boolean(run.setup.stealEnabled)}
              timeLimitSec={Number(run.setup.timeLimitSec || 75)}
              onSoloFinish={(p) => void submitSolo(p)}
            />
          )}

          {gameType === "word_tug" && (
            <WordTugArena
              key={run.runId}
              difficulty={run.difficulty}
              seed={run.seed}
              isMultiplayer={false}
              selfPlayerId={player.id}
              timeLimitSec={Number(run.setup.timeLimitSec || 60)}
              onSoloFinish={(p) => void submitSolo(p)}
            />
          )}

          {gameType === "flash_vocab" && (
            <FlashVocabArena
              key={run.runId}
              mode={run.mode}
              difficulty={run.difficulty}
              seed={run.seed}
              isMultiplayer={false}
              selfPlayerId={player.id}
              totalQuestions={Number(run.setup.totalQuestions || 15)}
              startingHearts={Number(run.setup.startingHearts || 3)}
              onSoloFinish={(p) => void submitSolo(p)}
            />
          )}

          {gameType === "word_match" && (
            <WordMatchArena
              key={run.runId}
              difficulty={run.difficulty}
              seed={run.seed}
              isMultiplayer={false}
              selfPlayerId={player.id}
              totalBoards={Number(run.setup.totalBoards || 3)}
              onSoloFinish={(p) => void submitSolo(p)}
            />
          )}

          {gameType === "typeforge" && (
            <TypeForgeArena
              key={run.runId}
              mode={run.mode}
              difficulty={run.difficulty}
              promptText={String(run.setup.promptText || "")}
              isMultiplayer={false}
              selfPlayerId={player.id}
              bossName={run.setup.bossName ? String(run.setup.bossName) : undefined}
              bossMaxHp={run.setup.bossMaxHp ? Number(run.setup.bossMaxHp) : undefined}
              timeLimitSec={Number(run.setup.timeLimitSec || 90)}
              pveBossDmgMult={player.pveBonuses.bossDmgMultiplier}
              onFinish={(p) => void submitSolo(p)}
              onRestartSolo={() => void startRun()}
            />
          )}

          {gameType === "word_bomb" && (
            <WordBombArena
              key={run.runId}
              mode="endless"
              difficulty={run.difficulty}
              seed={run.seed}
              isMultiplayer={false}
              selfPlayerId={player.id}
              startingHearts={Number(run.setup.startingHearts || 3)}
              onSoloFinish={(p) => void submitSolo(p)}
            />
          )}

          {gameType === "cipher_race" && (
            <CipherRaceArena
              key={run.runId}
              mode={run.mode}
              difficulty={run.difficulty}
              wordLength={Number(run.setup.wordLength || 5)}
              hardMode={Boolean(run.setup.hardMode)}
              roundTimeLimitSec={
                run.setup.roundTimeLimitSec ? Number(run.setup.roundTimeLimitSec) : null
              }
              isMultiplayer={false}
              selfPlayerId={player.id}
              totalRounds={3}
              onGuess={async (word) => {
                const res = await fetch("/api/solo/cipher-guess", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ runId: run.runId, word }),
                });
                const d = (await res.json()) as {
                  error?: string;
                  colors?: ("G" | "Y" | "B")[];
                  solved?: boolean;
                  failed?: boolean;
                  revealed?: string;
                  points?: number;
                  streak?: number;
                };
                return { ok: res.ok, ...d };
              }}
              onSoloFinish={(p) => void submitSolo(p)}
            />
          )}

          {gameType === "neural_rush" && (
            <NeuralRushArena
              key={run.runId}
              difficulty={run.difficulty}
              seed={run.seed}
              isMultiplayer={false}
              selfPlayerId={player.id}
              startingHp={Number(run.setup.startingHp || 100)}
              onSoloFinish={(p) => void submitSolo(p)}
            />
          )}
        </div>
      )}

      {/* Tổng kết phần thưởng + Sổ tay từ vựng vừa gặp */}
      {reward && (
        <div className="space-y-5">
          <div className="avh-card mx-auto max-w-lg space-y-5 rounded-3xl border-cyan-500/35 p-8 text-center">
            <Trophy className="mx-auto h-12 w-12 text-amber-400" />
            <div>
              <h2 className="font-display text-3xl font-extrabold text-white">
                {reward.leveledUp ? `LÊN CẤP! Cấp ${reward.newLevel}` : "Hoàn Thành Lượt Chơi!"}
              </h2>
              {reward.flagged && (
                <p className="mt-1 text-xs text-rose-400">
                  Cảnh báo chống gian lận: {reward.flagReason}
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-cyan-400/25 bg-cyan-500/10 p-3.5">
                <Sparkles className="mx-auto h-4 w-4 text-cyan-300" />
                <div className="font-display mt-1 text-xl font-bold text-cyan-200">
                  +{reward.xpGained}
                </div>
                <div className="text-[10px] uppercase text-slate-400">Kinh nghiệm</div>
              </div>
              <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-3.5">
                <Coins className="mx-auto h-4 w-4 text-amber-300" />
                <div className="font-display mt-1 text-xl font-bold text-amber-200">
                  +{reward.coinsGained}
                </div>
                <div className="text-[10px] uppercase text-slate-400">Xu AVH</div>
              </div>
              <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-3.5">
                <Trophy className="mx-auto h-4 w-4 text-emerald-300" />
                <div className="font-display mt-1 text-xl font-bold text-emerald-200">
                  +{reward.rpDelta}
                </div>
                <div className="text-[10px] uppercase text-slate-400">Điểm Rank</div>
              </div>
            </div>

            <div className="flex justify-center">
              <RankPill rank={reward.newRank} />
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => void startRun()}
                className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-6 py-3 font-display text-sm font-bold uppercase text-slate-950"
              >
                <RotateCcw className="h-4 w-4" /> Chơi Lại
              </button>
              <button
                type="button"
                onClick={() => { setRun(null); setReward(null); setVocabReview([]); }}
                className="rounded-2xl border border-white/15 bg-white/5 px-5 py-3 font-display text-sm font-bold uppercase text-white"
              >
                Đổi Độ Khó
              </button>
            </div>
          </div>

          {/* Sổ tay ôn nhanh từ vựng Tiếng Anh – Tiếng Việt vừa chơi */}
          {vocabReview.length > 0 && (
            <div className="avh-card rounded-3xl p-6">
              <div className="mb-4 flex items-center gap-2 font-display text-lg font-bold text-white">
                <BookOpenCheck className="h-5 w-5 text-emerald-400" />
                Sổ Tay Từ Vựng Vừa Chơi ({vocabReview.length} từ)
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {vocabReview.map((v, i) => (
                  <div
                    key={`${v.en}-${i}`}
                    className="rounded-2xl border border-white/10 bg-slate-950/70 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-display text-base font-bold text-cyan-300">
                          {v.en}
                        </span>{" "}
                        <span className="font-mono-code text-[11px] text-slate-400">
                          {v.ipa}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakEnglish(v.en)}
                        className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 p-1.5 text-emerald-300 hover:bg-emerald-500/30"
                        title="Nghe phát âm"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-1 text-xs font-bold text-emerald-300">
                      {v.vi} <span className="font-normal text-slate-500">({v.pos})</span>
                    </div>
                    <div className="mt-1.5 text-[11px] italic text-slate-300">
                      &ldquo;{v.exampleEn}&rdquo;
                    </div>
                    <div className="text-[11px] text-slate-500">→ {v.exampleVi}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
