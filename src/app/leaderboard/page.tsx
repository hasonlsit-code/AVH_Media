"use client";

import React, { useEffect, useState } from "react";
import { Crown, ShieldCheck, Trophy } from "lucide-react";
import { GAME_LIST } from "@/games/registry";
import { usePlayer } from "@/components/PlayerContext";
import { AvatarBadge, RankPill, TitleTag } from "@/components/AvatarBadge";
import type { LeaderboardEntry } from "@/types/game";

export default function LeaderboardPage() {
  const { player, openAuthModal } = usePlayer();
  const [tab, setTab] = useState("overall");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/leaderboard?game=${tab}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d: { entries?: LeaderboardEntry[] }) => {
        setEntries(d.entries || []);
      })
      .finally(() => setLoading(false));
  }, [tab]);

  const top3 = entries.slice(0, 3);

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide text-white">
            Bảng Xếp Hạng Rank
          </h1>
          <p className="text-sm text-slate-400">
            Xếp hạng tổng hợp và bảng xếp hạng riêng cho từng game. Đồng → Thách Đấu.
          </p>
        </div>
        {player?.isGuest && (
          <button
            type="button"
            onClick={() => openAuthModal("claim")}
            className="flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
          >
            <ShieldCheck className="h-4 w-4" /> Đăng Ký Để Lên Bảng Xếp Hạng
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("overall")}
          className={`rounded-xl border px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
            tab === "overall"
              ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
              : "border-white/10 bg-slate-900/60 text-slate-400 hover:text-white"
          }`}
        >
          Tổng Hợp AVH
        </button>
        {GAME_LIST.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setTab(g.id)}
            className={`rounded-xl border px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
              tab === g.id
                ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                : "border-white/10 bg-slate-900/60 text-slate-400 hover:text-white"
            }`}
          >
            {g.name}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="avh-card rounded-3xl p-10 text-center text-sm text-slate-400">
          Đang tải bảng xếp hạng...
        </div>
      ) : entries.length === 0 ? (
        <div className="avh-card rounded-3xl p-12 text-center">
          <Trophy className="mx-auto mb-3 h-10 w-10 text-amber-400/60" />
          <div className="font-display text-lg font-bold text-white">Chưa có ai trên bảng xếp hạng này</div>
          <p className="mt-1 text-xs text-slate-400">
            Hãy lưu tiến trình khách sang tài khoản đăng ký để chiếm giữ vị trí Top #1!
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            {top3.map((e, i) => (
              <div
                key={e.playerId}
                className={`avh-card flex flex-col items-center rounded-3xl p-6 text-center ${
                  i === 0 ? "border-amber-400/50 bg-amber-500/5" : ""
                }`}
              >
                <div className="mb-2 flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-amber-300">
                  {i === 0 && <Crown className="h-4 w-4" />} Hạng #{e.rankPosition}
                </div>
                <AvatarBadge
                  avatarId={e.avatarId}
                  accentColor={e.accentColor}
                  frameId={e.frameId}
                  size="lg"
                />
                <div className="font-display mt-3 text-lg font-bold text-white">{e.displayName}</div>
                <TitleTag titleId={e.titleId} />
                <div className="mt-3">
                  <RankPill rank={e.rank} />
                </div>
                <div className="mt-3 text-xs text-slate-400">
                  Cấp {e.level} • {e.gamesWon} thắng • {e.gamesPlayed} trận
                </div>
              </div>
            ))}
          </div>

          <div className="avh-card overflow-hidden rounded-3xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/10 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Người chơi</th>
                    <th className="px-4 py-3">Bậc Rank</th>
                    <th className="px-4 py-3">{tab === "overall" ? "Cấp độ" : "Kỷ lục"}</th>
                    <th className="px-4 py-3">Thắng / Trận</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {entries.map((e) => (
                    <tr
                      key={e.playerId}
                      className={`hover:bg-white/[0.03] ${
                        player?.id === e.playerId ? "bg-cyan-500/10" : ""
                      }`}
                    >
                      <td className="font-display px-4 py-3 font-bold text-slate-300">
                        #{e.rankPosition}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <AvatarBadge
                            avatarId={e.avatarId}
                            accentColor={e.accentColor}
                            frameId={e.frameId}
                            size="sm"
                          />
                          <div>
                            <div className="font-bold text-white">{e.displayName}</div>
                            <TitleTag titleId={e.titleId} />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <RankPill rank={e.rank} />
                      </td>
                      <td className="font-mono-code px-4 py-3 text-cyan-300">
                        {tab === "overall" ? `Cấp ${e.level}` : Math.round(e.bestScore)}
                      </td>
                      <td className="font-mono-code px-4 py-3 text-xs text-slate-400">
                        {e.gamesWon} / {e.gamesPlayed}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
