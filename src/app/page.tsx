"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bomb,
  BookOpenCheck,
  Brain,
  CheckCircle2,
  Coins,
  Grid3x3,
  Keyboard,
  Layers,
  Map as MapIcon,
  Play,
  Plus,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import { GAME_LIST } from "@/games/registry";
import { usePlayer } from "@/components/PlayerContext";
import { AvatarBadge, RankPill } from "@/components/AvatarBadge";
import type { GameType, LeaderboardEntry } from "@/types/game";

const GAME_ICONS: Record<GameType, React.ComponentType<{ className?: string }>> = {
  territory_clash: MapIcon,
  word_tug: Swords,
  flash_vocab: BookOpenCheck,
  word_match: Layers,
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
      setJoinError("Nhập mã phòng gồm 6 ký tự nhé.");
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
        <div className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl" />

        <div className="relative grid gap-8 lg:grid-cols-[1.25fr_0.95fr] lg:items-center">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" /> 8 Game Tiếng Anh • Từ Điển 275.000+ Từ • Giải Thích Tiếng Việt
            </div>
            <h1 className="font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-white sm:text-5xl">
              CHƠI VUI DỄ HIỂU.{" "}
              <span className="bg-gradient-to-r from-emerald-400 via-cyan-300 to-violet-400 bg-clip-text text-transparent">
                CÀY TỪ VỰNG.
              </span>
              <br />
              LEO RANK CÙNG BẠN BÈ.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Vào chơi ngay chỉ bằng <strong className="text-white">Tên nhân vật</strong> — không bắt buộc đăng nhập.
              Mới thử? Bắt đầu với 2 game cực dễ{" "}
              <strong className="text-emerald-300">FLASH VOCAB</strong> (trắc nghiệm có phát âm 🔊) và{" "}
              <strong className="text-sky-300">WORD MATCH</strong> (ghép đôi Anh – Việt),
              rồi đổi sang 4 đấu trường tốc độ bất cứ lúc nào ngay trong cùng 1 mã phòng!
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/solo/flash_vocab"
                className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-6 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-slate-950 shadow-[0_0_28px_-6px_rgba(52,211,153,0.6)] transition hover:brightness-110"
              >
                <Play className="h-4 w-4" /> Chơi Thử Game Siêu Dễ
              </Link>
              <button
                type="button"
                onClick={() => openCreateRoom("flash_vocab")}
                className="flex items-center gap-2 rounded-2xl border border-cyan-400/40 bg-cyan-500/15 px-5 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-cyan-200 transition hover:bg-cyan-500 hover:text-slate-950"
              >
                <Plus className="h-4 w-4" /> Tạo Phòng Mời Bạn
              </button>
              {!player && (
                <button
                  type="button"
                  onClick={() => openAuthModal("guest")}
                  className="rounded-2xl border border-amber-400/35 bg-amber-500/10 px-5 py-3.5 font-display text-sm font-bold uppercase tracking-wider text-amber-200 transition hover:bg-amber-500/20"
                >
                  Đặt Tên Nhân Vật
                </button>
              )}
            </div>
          </div>

          {/* Nhập mã phòng */}
          <div className="rounded-3xl border border-white/10 bg-slate-950/75 p-5 sm:p-6">
            <div className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Vào Phòng Bạn Bè Bằng Mã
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
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-cyan-400/45 bg-cyan-500/20 py-3 font-display text-sm font-bold uppercase tracking-wider text-cyan-200 transition hover:bg-cyan-500 hover:text-slate-950"
              >
                Vào Phòng Ngay <ArrowRight className="h-4 w-4" />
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
                      Cấp {player.level} • {player.xp}/{player.xpNeeded} XP
                    </div>
                  </div>
                </div>
                <RankPill rank={player.globalRank} />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* DANH SÁCH 6 GAME */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-wide text-white">
            Chọn Đấu Trường Của Bạn
          </h2>
          <p className="text-xs text-slate-400">
            Mỗi game đều có 5 cấp độ (Tập Sự → Huyền Thoại), chơi Solo cày cuốc hoặc đấu phòng nhiều người.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {GAME_LIST.map((game) => {
            const Icon = GAME_ICONS[game.id];
            const stat = player?.stats?.[game.id];
            return (
              <div
                key={game.id}
                className={`avh-card avh-card-interactive relative flex flex-col justify-between overflow-hidden rounded-3xl p-6 ${
                  game.easyRecommended ? "border-emerald-400/35" : ""
                }`}
              >
                <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${game.gradientClass}`} />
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
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-xl font-bold tracking-wider text-white">
                            {game.name}
                          </h3>
                          {game.coopHighlight ? (
                            <span className="rounded-full border border-fuchsia-400/50 bg-fuchsia-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-fuchsia-200">
                              Cùng thao tác • Hot
                            </span>
                          ) : game.easyRecommended ? (
                            <span className="rounded-full border border-emerald-400/45 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-200">
                              Siêu dễ • Đề xuất
                            </span>
                          ) : null}
                        </div>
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
                        Thông thạo Cấp {stat.masteryLevel} • Kỷ lục {Math.round(stat.bestScore)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="relative mt-5 flex gap-2.5">
                  <Link
                    href={`/solo/${game.id}`}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-slate-900/90 py-2.5 font-display text-xs font-bold uppercase tracking-wider text-white transition hover:border-cyan-400/50 hover:text-cyan-200"
                  >
                    <Play className="h-3.5 w-3.5" /> Chơi Solo
                  </Link>
                  <button
                    type="button"
                    onClick={() => openCreateRoom(game.id)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-2.5 font-display text-xs font-bold uppercase tracking-wider text-slate-950 transition hover:brightness-110"
                    style={{ backgroundColor: game.accent }}
                  >
                    <Users className="h-3.5 w-3.5" /> Tạo Phòng
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* NHIỆM VỤ NGÀY & BẢNG XẾP HẠNG */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="avh-card rounded-3xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-white">Nhiệm Vụ Hằng Ngày</h3>
              <p className="text-xs text-slate-400">Hoàn thành mục tiêu để nhận thưởng Xu AVH &amp; kinh nghiệm XP.</p>
            </div>
            <Coins className="h-5 w-5 text-amber-400" />
          </div>

          {!player ? (
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-6 text-center">
              <p className="text-sm text-slate-300">Đặt tên nhân vật để theo dõi nhiệm vụ ngày và tích lũy Xu.</p>
              <button
                type="button"
                onClick={() => openAuthModal("guest")}
                className="mt-3 rounded-xl bg-cyan-400 px-4 py-2 font-display text-xs font-bold uppercase text-slate-950"
              >
                Bắt Đầu Ngay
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
                          <CheckCircle2 className="h-4 w-4" /> Đã nhận
                        </span>
                      ) : done ? (
                        <button
                          type="button"
                          disabled={claimingId === q.questId}
                          onClick={() => handleClaimQuest(q.questId)}
                          className="rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:brightness-110 disabled:opacity-50"
                        >
                          Nhận +{q.rewardCoins}
                        </button>
                      ) : (
                        <span className="font-mono-code text-xs text-amber-300">
                          +{q.rewardCoins} Xu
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

        <div className="avh-card rounded-3xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-white">Top Cao Thủ Toàn Server</h3>
              <p className="text-xs text-slate-400">Bảng vinh danh người chơi đã lưu tài khoản.</p>
            </div>
            <Link
              href="/leaderboard"
              className="flex items-center gap-1 text-xs font-bold text-cyan-300 hover:underline"
            >
              Xem đầy đủ <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {topPlayers.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-slate-950/60 p-6 text-center">
              <Trophy className="mx-auto mb-2 h-8 w-8 text-amber-400/60" />
              <p className="text-sm text-slate-300">Hãy là người đầu tiên ghi danh lên Bảng Xếp Hạng!</p>
              <button
                type="button"
                onClick={() => openAuthModal("claim")}
                className="mt-3 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-200"
              >
                Đăng Ký &amp; Ghi Danh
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
                      Cấp {entry.level} • {entry.gamesWon} thắng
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
