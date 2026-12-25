"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import confetti from "canvas-confetti";
import { ArrowLeft, Coins, Play, RotateCcw, Sparkles, Trophy, Users } from "lucide-react";
import { DIFFICULTY_SPECS, GAME_REGISTRY, getDefaultMode, isValidGameType } from "@/games/registry";
import { TypeForgeArena } from "@/games/typeforge/TypeForgeArena";
import { WordBombArena } from "@/games/word-bomb/WordBombArena";
import { CipherRaceArena } from "@/games/cipher-race/CipherRaceArena";
import { NeuralRushArena } from "@/games/neural-rush/NeuralRushArena";
import { usePlayer } from "@/components/PlayerContext";
import { RankPill } from "@/components/AvatarBadge";
import type { DifficultyLevel, GameType, RewardBreakdown } from "@/types/game";

interface SoloRunState {
  runId: string;
  seed: number;
  mode: string;
  difficulty: DifficultyLevel;
  setup: Record<string, unknown>;
}

export default function SoloGamePage() {
  const params = useParams<{ game: string }>();
  const rawGame = String(params?.game || "typeforge");
  const gameType: GameType = isValidGameType(rawGame) ? rawGame : "typeforge";
  const meta = GAME_REGISTRY[gameType];
  const soloModes = meta.modes.filter((m) => m.supportsSolo);

  const { player, openAuthModal, openCreateRoom, setPlayer } = usePlayer();
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(2);
  const [mode, setMode] = useState(() => getDefaultMode(gameType, false));
  const [run, setRun] = useState<SoloRunState | null>(null);
  const [reward, setReward] = useState<RewardBreakdown | null>(null);
  const [starting, setStarting] = useState(false);

  const startRun = useCallback(async () => {
    if (!player) {
      openAuthModal("guest");
      return;
    }
    setStarting(true);
    setReward(null);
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
    }) => {
      if (!run) return;
      const res = await fetch("/api/solo/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ runId: run.runId, ...payload }),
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
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-bold tracking-wider text-white sm:text-3xl">
                {meta.name}
              </h1>
              <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${meta.badgeClass}`}>
                SOLO GRIND
              </span>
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
            <Users className="h-3.5 w-3.5" /> Play With Friends
          </button>
        </div>
      </div>

      {/* Setup Card when idle */}
      {!run && (
        <div className="avh-card space-y-5 rounded-3xl p-6 sm:p-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                Select Mode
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
                <span>Difficulty Tier</span>
                <span className="text-amber-300">
                  {DIFFICULTY_SPECS.find((d) => d.level === difficulty)?.multiplier}x Rewards
                </span>
              </div>
              <div className="space-y-1.5">
                {DIFFICULTY_SPECS.map((d) => (
                  <button
                    key={d.level}
                    type="button"
                    onClick={() => setDifficulty(d.level)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                      difficulty === d.level
                        ? "border-cyan-400 bg-cyan-500/15 text-white"
                        : "border-white/10 bg-slate-950/60 text-slate-400 hover:border-white/25"
                    }`}
                  >
                    <span className="font-display font-bold">
                      Lv.{d.level} {d.name}
                    </span>
                    <span className="text-[11px] opacity-80">{meta.difficultyNotes[d.level]}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {player && (
            <div className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-slate-950/60 p-3 text-xs text-slate-300">
              <span className="font-bold text-emerald-300">Active PvE Boosts:</span>
              <span>Boss DMG {Math.round(player.pveBonuses.bossDmgMultiplier * 100)}%</span>
              <span>•</span>
              <span>Coins/XP {Math.round(player.pveBonuses.rewardMultiplier * 100)}%</span>
              <span>•</span>
              <span>Bonus Shield +{player.pveBonuses.extraHp} HP</span>
            </div>
          )}

          <button
            type="button"
            disabled={starting}
            onClick={startRun}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 py-4 font-display text-base font-bold uppercase tracking-wider text-slate-950 shadow-[0_0_28px_-6px_rgba(34,211,238,0.55)] hover:brightness-110 disabled:opacity-50"
          >
            <Play className="h-5 w-5" />
            {starting ? "Generating Arena..." : `Launch ${meta.name}`}
          </button>
        </div>
      )}

      {/* Active Solo Arena */}
      {run && !reward && player && (
        <div>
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

      {/* Reward Summary Card */}
      {reward && (
        <div className="avh-card mx-auto max-w-lg space-y-5 rounded-3xl border-cyan-500/35 p-8 text-center">
          <Trophy className="mx-auto h-12 w-12 text-amber-400" />
          <div>
            <h2 className="font-display text-3xl font-extrabold text-white">
              {reward.leveledUp ? `LEVEL UP! Lv.${reward.newLevel}` : "Run Complete!"}
            </h2>
            {reward.flagged && (
              <p className="mt-1 text-xs text-rose-400">
                Anti-cheat note: {reward.flagReason} (Minimal rewards granted)
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-cyan-400/25 bg-cyan-500/10 p-3.5">
              <Sparkles className="mx-auto h-4 w-4 text-cyan-300" />
              <div className="font-display mt-1 text-xl font-bold text-cyan-200">
                +{reward.xpGained}
              </div>
              <div className="text-[10px] uppercase text-slate-400">XP</div>
            </div>
            <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-3.5">
              <Coins className="mx-auto h-4 w-4 text-amber-300" />
              <div className="font-display mt-1 text-xl font-bold text-amber-200">
                +{reward.coinsGained}
              </div>
              <div className="text-[10px] uppercase text-slate-400">Coins</div>
            </div>
            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-3.5">
              <Trophy className="mx-auto h-4 w-4 text-emerald-300" />
              <div className="font-display mt-1 text-xl font-bold text-emerald-200">
                +{reward.rpDelta}
              </div>
              <div className="text-[10px] uppercase text-slate-400">Rank RP</div>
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
              <RotateCcw className="h-4 w-4" /> Play Again
            </button>
            <button
              type="button"
              onClick={() => { setRun(null); setReward(null); }}
              className="rounded-2xl border border-white/15 bg-white/5 px-5 py-3 font-display text-sm font-bold uppercase text-white"
            >
              Change Difficulty
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
