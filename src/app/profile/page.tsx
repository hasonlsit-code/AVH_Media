"use client";

import React, { useEffect, useState } from "react";
import { LogOut, Save, ShieldCheck, Trophy } from "lucide-react";
import { ACCENT_COLORS, AVATAR_CATALOG } from "@/server/shopCatalog";
import { GAME_LIST, GAME_REGISTRY } from "@/games/registry";
import { usePlayer } from "@/components/PlayerContext";
import { AvatarBadge, RankPill, TitleTag } from "@/components/AvatarBadge";
import type { MatchResultView } from "@/types/game";

export default function ProfilePage() {
  const { player, setPlayer, openAuthModal, logout } = usePlayer();
  const [nameInput, setNameInput] = useState("");
  const [avatarId, setAvatarId] = useState("cyber-fox");
  const [accentColor, setAccentColor] = useState(ACCENT_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<MatchResultView[]>([]);

  useEffect(() => {
    if (player) {
      setNameInput(player.displayName);
      setAvatarId(player.avatarId);
      setAccentColor(player.accentColor);
      fetch("/api/profile/history", { cache: "no-store" })
        .then((r) => r.json())
        .then((d: { history?: MatchResultView[] }) => setHistory(d.history || []));
    }
  }, [player]);

  if (!player) {
    return (
      <div className="avh-card mx-auto max-w-md rounded-3xl p-10 text-center">
        <Trophy className="mx-auto mb-3 h-10 w-10 text-cyan-400" />
        <h1 className="font-display text-2xl font-bold text-white">No Character Yet</h1>
        <p className="mt-2 text-sm text-slate-400">
          Pick a character name to start playing, or sign in to an existing account.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuthModal("guest")}
            className="rounded-xl bg-cyan-400 px-5 py-2.5 font-display text-xs font-bold uppercase text-slate-950"
          >
            Quick Play
          </button>
          <button
            type="button"
            onClick={() => openAuthModal("login")}
            className="rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 font-display text-xs font-bold uppercase text-white"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const ownedAvatars = new Set(
    player.inventory.filter((i) => i.itemId.startsWith("avatar-")).map((i) => i.itemId.replace("avatar-", ""))
  );
  const selectableAvatars = AVATAR_CATALOG.filter((a) => !a.isPremium || ownedAvatars.has(a.id));

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const res = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: nameInput, avatarId, accentColor }),
    });
    const data = (await res.json()) as { player?: typeof player; error?: string };
    setSaving(false);
    if (res.ok && data.player) {
      setPlayer(data.player);
      setMsg("Profile saved!");
    } else {
      setMsg(data.error || "Update failed.");
    }
  };

  const xpPct = Math.min(100, Math.round((player.xp / Math.max(1, player.xpNeeded)) * 100));

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Guest Upgrade Banner */}
      {player.isGuest && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-amber-400/40 bg-amber-500/10 p-5">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-8 w-8 text-amber-300" />
            <div>
              <div className="font-display text-base font-bold text-amber-200">
                Playing as Guest — Progress lives on this browser
              </div>
              <div className="text-xs text-amber-100/80">
                Save your Lv.{player.level}, {player.coins} Coins &amp; unlock Ranked Leaderboards with a username + password.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openAuthModal("claim")}
            className="rounded-xl bg-amber-400 px-5 py-2.5 font-display text-xs font-bold uppercase text-slate-950 hover:brightness-110"
          >
            Claim Ranked Account
          </button>
        </div>
      )}

      {/* Profile Header & Editor */}
      <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
        <div className="avh-card space-y-5 rounded-3xl p-6">
          <div className="flex items-center gap-4">
            <AvatarBadge
              avatarId={player.avatarId}
              accentColor={player.accentColor}
              frameId={player.frameId}
              size="xl"
            />
            <div className="min-w-0 flex-1">
              <div className="font-display text-2xl font-bold text-white">{player.displayName}</div>
              <TitleTag titleId={player.titleId} />
              <div className="mt-2 flex flex-wrap gap-2">
                <RankPill rank={player.globalRank} />
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-bold text-slate-300">
                  {player.username ? `@${player.username}` : "Guest"}
                </span>
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs text-slate-400">
              <span>Account Level {player.level}</span>
              <span className="font-mono-code text-cyan-300">
                {player.xp} / {player.xpNeeded} XP
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-900">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-violet-400"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3">
              <div className="font-display text-xl font-bold text-white">{player.gamesPlayed}</div>
              <div className="text-[10px] uppercase text-slate-400">Matches</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3">
              <div className="font-display text-xl font-bold text-emerald-300">{player.gamesWon}</div>
              <div className="text-[10px] uppercase text-slate-400">Wins</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-3">
              <div className="font-display text-xl font-bold text-amber-300">{player.bestWinStreak}</div>
              <div className="text-[10px] uppercase text-slate-400">Best Streak</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void logout()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2.5 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
          >
            <LogOut className="h-4 w-4" /> Sign Out / Switch Character
          </button>
        </div>

        {/* Customize Character */}
        <form onSubmit={saveProfile} className="avh-card space-y-4 rounded-3xl p-6">
          <h2 className="font-display text-lg font-bold text-white">Customize Character</h2>
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Display Name
            </label>
            <input
              type="text"
              maxLength={20}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-white focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Unlocked Avatars
            </label>
            <div className="grid grid-cols-8 gap-1.5">
              {selectableAvatars.map((av) => (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => setAvatarId(av.id)}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border text-lg ${
                    avatarId === av.id
                      ? "border-cyan-400 bg-cyan-500/25"
                      : "border-white/5 bg-slate-900"
                  }`}
                >
                  {av.emoji}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Accent Glow
            </label>
            <div className="flex gap-2">
              {ACCENT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setAccentColor(hex)}
                  className={`h-7 w-7 rounded-full border-2 ${
                    accentColor === hex ? "border-white scale-110" : "border-transparent"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
          {msg && <div className="text-xs font-bold text-emerald-300">{msg}</div>}
          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 py-2.5 font-display text-xs font-bold uppercase tracking-wider text-slate-950 hover:brightness-110 disabled:opacity-50"
          >
            <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Changes"}
          </button>
        </form>
      </div>

      {/* Per-Game Mastery */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {GAME_LIST.map((g) => {
          const s = player.stats[g.id];
          return (
            <div key={g.id} className="avh-card space-y-2 rounded-2xl p-4">
              <div className="font-display text-sm font-bold" style={{ color: g.accent }}>
                {g.name}
              </div>
              <RankPill rank={s.rank} />
              <div className="pt-1 text-xs text-slate-400">
                Mastery <strong className="text-white">Lv.{s.masteryLevel}</strong> • Best{" "}
                <strong className="text-cyan-300">{Math.round(s.bestScore)}</strong>
              </div>
              <div className="text-[11px] text-slate-500">
                {s.gamesWon} wins / {s.gamesPlayed} played
              </div>
            </div>
          );
        })}
      </div>

      {/* Recent Match History */}
      <div className="avh-card overflow-hidden rounded-3xl p-6">
        <h2 className="font-display mb-4 text-lg font-bold text-white">Recent Matches</h2>
        {history.length === 0 ? (
          <div className="text-sm text-slate-500">No matches played yet. Jump into an arena!</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Arena</th>
                  <th className="py-2 pr-3">Mode</th>
                  <th className="py-2 pr-3">Place</th>
                  <th className="py-2 pr-3">Score / WPM</th>
                  <th className="py-2 pr-3">Rewards</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {history.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 pr-3 font-bold text-white">
                      {GAME_REGISTRY[m.gameType].name}
                    </td>
                    <td className="py-2.5 pr-3 uppercase text-slate-400">
                      {m.mode} Lv.{m.difficulty}
                    </td>
                    <td className="py-2.5 pr-3 font-mono-code text-amber-300">
                      #{m.placement}/{m.totalPlayers}
                    </td>
                    <td className="py-2.5 pr-3 font-mono-code text-cyan-300">
                      {m.gameType === "typeforge" ? `${Math.round(m.wpm)} WPM` : Math.round(m.score)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono-code text-emerald-300">
                      +{m.xpGained}XP · +{m.coinsGained}🪙 · {m.rpDelta >= 0 ? `+${m.rpDelta}` : m.rpDelta}RP
                    </td>
                    <td className="py-2.5 text-slate-500">
                      {new Date(m.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
