"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bomb,
  Brain,
  CheckCircle2,
  Coins,
  Grid3x3,
  Keyboard,
  Play,
  Plus,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { GAME_LIST } from "@/games/registry";
import { usePlayer } from "@/components/PlayerContext";
import { AvatarBadge, RankPill } from "@/components/AvatarBadge";
import type { GameType, LeaderboardEntry } from "@/types/game";

const GAME_ICONS: Record<GameType, React.ComponentType<{ className?: string }>> = {
  typeforge: Keyboard,
  word_bomb: Bomb,
  cipher_race: Grid3x3,
  neural_rush: Brain,
};

export default function HubHomePage() {
  const router = useRouter();
  const { player, openAuthModal, openCreateRoom, refreshPlayer } = usePlayer();
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [topPlayers, setTopPlayers] = useState<LeaderboardEntry[]>([]);
  const [claimingId, setClaimingId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/leaderboard?game=overall")
      .then((r) => r.json())
      .then((d: { entries?: LeaderboardEntry[] }) => {
        setTopPlayers((d.entries || []).slice(0, 5));
      })
      .catch(() => {});
  }, []);

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length < 4) {
      setJoinError("Enter a 6-character room code.");
      return;
    }
    setJoinError(null);
    router.push(`/room/${clean}`);
  };

  const handleClaimQuest = async (questId: string) => {
    setClaimingId(questId);
    const res = await fetch("/api/quests/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questId }),
    });
    setClaimingId(null);
    if (res.ok) {
      await refreshPlayer();
    }
  };

  return (
    <div className="space-y-8 animate-fade-up">
      {/* HERO */}
      <section className="avh-card relative overflow-hidden rounded-[2rem] border-cyan-500/25 p-6 sm:p-10">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-cyan-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl" />

        <div className="relative grid gap-8 lg:grid-cols-[1.25fr_0.95fr] lg:items-center">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" /> 4 English Arenas • 1 Party Code
            </div>
            <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl">
              PLAY FAST.{" "}
              <span className="bg-gradient-to-r from-cyan-400 via-sky-300 to-violet-400 bg-clip-text text-transparent">
                GRIND XP.
              </span>
              <br />
              CLAIM THE RANK.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Enter instantly with a character name — no login required. Host a{" "}
              <strong className="text-white">6-character Party Room</strong> to invite
              friends and switch between <strong className="text-cyan-300">TypeForge</strong>,{" "}
              <strong className="text-rose-300">Word Bomb</strong>,{" "}
              <strong className="text-amber-300">Cipher Race</strong>, and{" "}
              <strong className="text-violet-300">Neural Rush</strong> without leaving the lobby.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => openCreateRoom("typeforge")}
                className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-6 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-slate-950 shadow-[0_0_28px_-6px_rgba(34,211,238,0.6)] transition hover:brightness-110"
              >
                <Plus className="h-4 w-4" /> Create Party Room
              </button>
              <Link
                href="/rooms"
                className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-white transition hover:border-cyan-400/40 hover:bg-white/10"
              >
                <Users className="h-4 w-4 text-cyan-300" /> Browse Rooms
              </Link>
              {!player && (
                <button
                  type="button"
                  onClick={() => openAuthModal("guest")}
                  className="rounded-2xl border border-amber-400/35 bg-amber-500/10 px-5 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-amber-200 transition hover:bg-amber-500/20"
                >
                  Pick Character Name
                </button>
              )}
            </div>
          </div>

          {/* Join by Room Code Card */}
          <div className="rounded-3xl border border-white/10 bg-slate-950/75 p-5 sm:p-6">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Join Friends by Room Code
            </div>
            <form onSubmit={handleJoinRoom} className="mt-3 space-y-3">
              <input
                type="text"
                maxLength={6}
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
                  setJoinError(null);
                }}
                placeholder="AVH9X2"
                className="font-mono-code w-full rounded-2xl border-2 border-cyan-400/35 bg-slate-900 px-4 py-4 text-center text-3xl font-extrabold tracking-[0.28em] text-cyan-300 placeholder:text-slate-700 focus:border-cyan-400 focus:outline-none"
              />
              {joinError && <div className="text-xs font-semibold text-rose-400">{joinError}</div>}
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-cyan-500/20 border border-cyan-400/45 py-3 font-display text-sm font-bold uppercase tracking-wider text-cyan-200 transition hover:bg-cyan-500 hover:text-slate-950"
              >
                Enter Room <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {player && (
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4">
                <div className="flex items-center gap-2.5">
                  <AvatarBadge
                    avatarId={player.avatarId}
                    accentColor={player.accentColor}
                    frameId={player.frameId}
                    size="sm"
                  />
                  <div>
                    <div className="text-xs font-bold text-white">{player.displayName}</div>
                    <div className="text-[11px] text-slate-400">
                      Lv.{player.level} • {player.xp}/{player.xpNeeded} XP
                    </div>
                  </div>
                </div>
                <RankPill rank={player.globalRank} />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4 GAME ARENAS */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              Choose Your Arena
            </h2>
            <p className="text-xs text-slate-400">
              Every arena features 5 difficulty tiers (Novice → Mythic), Solo grind, and live Party Rooms.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {GAME_LIST.map((game) => {
            const Icon = GAME_ICONS[game.id];
            const stat = player?.stats?.[game.id];
            return (
              <div
                key={game.id}
                className="avh-card avh-card-interactive relative flex flex-col justify-between overflow-hidden rounded-3xl p-6"
              >
                <div
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${game.gradientClass}`}
                />
                <div className="relative space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-slate-900/90"
                        style={{ color: game.accent }}
                      >
                        <Icon className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="font-display text-xl font-bold tracking-wider text-white">
                          {game.name}
                        </h3>
                        <div className="text-xs font-medium" style={{ color: game.accent }}>
                          {game.tagline}
                        </div>
                      </div>
                    </div>
                    {stat && <RankPill rank={stat.rank} compact />}
                  </div>

                  <p className="text-sm leading-relaxed text-slate-300">{game.description}</p>

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className={`rounded-full border px-2.5 py-0.5 font-semibold ${game.badgeClass}`}>
                      {game.skillFocus}
                    </span>
                    {stat && (
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-slate-300">
                        Mastery Lv.{stat.masteryLevel} • Best {Math.round(stat.bestScore)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="relative mt-5 flex gap-2.5">
                  <Link
                    href={`/solo/${game.id}`}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-slate-900/90 py-2.5 font-display text-xs font-bold uppercase tracking-wider text-white transition hover:border-cyan-400/50 hover:text-cyan-200"
                  >
                    <Play className="h-3.5 w-3.5" /> Play Solo
                  </Link>
                  <button
                    type="button"
                    onClick={() => openCreateRoom(game.id)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-2.5 font-display text-xs font-bold uppercase tracking-wider text-slate-950 transition hover:brightness-110"
                    style={{ backgroundColor: game.accent }}
                  >
                    <Users className="h-3.5 w-3.5" /> Host Room
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* BOTTOM GRID: DAILY CONTRACTS & TOP 5 */}
      <section className="grid gap-5 lg:grid-cols-2">
        {/* Daily Contracts */}
        <div className="avh-card rounded-3xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-white">Daily Contracts</h3>
              <p className="text-xs text-slate-400">Complete objectives across arenas for bonus AVH Coins &amp; XP.</p>
            </div>
            <Coins className="h-5 w-5 text-amber-400" />
          </div>

          {!player ? (
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-6 text-center">
              <p className="text-sm text-slate-300">Create a character name to track daily contracts &amp; earn coins.</p>
              <button
                type="button"
                onClick={() => openAuthModal("guest")}
                className="mt-3 rounded-xl bg-cyan-400 px-4 py-2 font-display text-xs font-bold uppercase text-slate-950"
              >
                Start Now
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {player.quests.map((q) => {
                const done = q.progress >= q.target;
                const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
                return (
                  <div
                    key={q.questId}
                    className="rounded-2xl border border-white/10 bg-slate-950/65 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-white">{q.title}</div>
                        <div className="text-xs text-slate-400">{q.description}</div>
                      </div>
                      {q.claimed ? (
                        <span className="flex items-center gap-1 text-xs font-bold text-emerald-400">
                          <CheckCircle2 className="h-4 w-4" /> Claimed
                        </span>
                      ) : done ? (
                        <button
                          type="button"
                          disabled={claimingId === q.questId}
                          onClick={() => handleClaimQuest(q.questId)}
                          className="rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:brightness-110 disabled:opacity-50"
                        >
                          Claim +{q.rewardCoins}
                        </button>
                      ) : (
                        <span className="font-mono-code text-xs text-amber-300">
                          +{q.rewardCoins} 🪙
                        </span>
                      )}
                    </div>
                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all ${done ? "bg-emerald-400" : "bg-cyan-400"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono-code text-[11px] text-slate-400">
                        {q.progress}/{q.target}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Leaderboard Preview */}
        <div className="avh-card rounded-3xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-white">Top Ranked Players</h3>
              <p className="text-xs text-slate-400">Registered competitors climbing Global AVH Rating.</p>
            </div>
            <Link
              href="/leaderboard"
              className="flex items-center gap-1 text-xs font-bold text-cyan-300 hover:underline"
            >
              Full Board <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {topPlayers.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-6 text-center">
              <Trophy className="mx-auto mb-2 h-8 w-8 text-amber-400/60" />
              <p className="text-sm text-slate-300">Be the first registered player on the leaderboard!</p>
              <button
                type="button"
                onClick={() => openAuthModal("claim")}
                className="mt-3 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-200"
              >
                Register &amp; Claim Rank
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {topPlayers.map((entry) => (
                <div
                  key={entry.playerId}
                  className="flex items-center gap-3 rounded-2xl border border-white/5 bg-slate-950/60 p-3"
                >
                  <div className="font-display w-6 text-center text-sm font-bold text-amber-300">
                    #{entry.rankPosition}
                  </div>
                  <AvatarBadge
                    avatarId={entry.avatarId}
                    accentColor={entry.accentColor}
                    frameId={entry.frameId}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-white">{entry.displayName}</div>
                    <div className="text-[11px] text-slate-400">
                      Lv.{entry.level} • {entry.gamesWon} wins
                    </div>
                  </div>
                  <RankPill rank={entry.rank} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
