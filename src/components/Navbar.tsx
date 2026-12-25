"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Coins, Gamepad2, ShieldAlert, ShoppingBag, Trophy, User, Users, Volume2, VolumeX } from "lucide-react";
import { usePlayer } from "./PlayerContext";
import { AvatarBadge } from "./AvatarBadge";

const NAV_LINKS = [
  { href: "/", label: "Sảnh Chính", icon: Gamepad2 },
  { href: "/rooms", label: "Phòng Chơi", icon: Users },
  { href: "/leaderboard", label: "Xếp Hạng", icon: Trophy },
  { href: "/shop", label: "Cửa Hàng", icon: ShoppingBag },
  { href: "/profile", label: "Hồ Sơ", icon: User },
];

export function Navbar() {
  const pathname = usePathname();
  const { player, muted, toggleMute, openAuthModal } = usePlayer();

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070B14]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Thương hiệu */}
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 font-display text-sm font-extrabold text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.4)]">
            AV
          </div>
          <div className="leading-none">
            <div className="font-display text-lg font-bold tracking-wider text-white">
              AVH-<span className="text-cyan-400">GAME</span>
            </div>
            <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
              Đấu Trường Song Ngữ
            </div>
          </div>
        </Link>

        {/* Thanh điều hướng */}
        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold tracking-wide transition ${
                  active
                    ? "border border-cyan-400/30 bg-cyan-500/15 text-cyan-300"
                    : "border border-transparent text-slate-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Khu vực phải */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleMute}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-slate-900/70 text-slate-300 hover:border-cyan-400/40 hover:text-cyan-300"
            title={muted ? "Bật âm thanh" : "Tắt âm thanh"}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {player ? (
            <>
              <div className="hidden items-center gap-1.5 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-1.5 font-mono-code text-xs font-bold text-amber-300 sm:flex">
                <Coins className="h-3.5 w-3.5" />
                {player.coins.toLocaleString()} Xu
              </div>
              {player.isGuest && (
                <button
                  type="button"
                  onClick={() => openAuthModal("claim")}
                  className="hidden items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 lg:flex"
                >
                  <ShieldAlert className="h-3.5 w-3.5" /> Lưu Tiến Trình
                </button>
              )}
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-2xl border border-white/10 bg-slate-900/70 p-1 pr-3 transition hover:border-cyan-400/40"
              >
                <AvatarBadge
                  avatarId={player.avatarId}
                  accentColor={player.accentColor}
                  frameId={player.frameId}
                  size="xs"
                />
                <div className="hidden leading-tight sm:block">
                  <div className="text-xs font-bold text-white">{player.displayName}</div>
                  <div className="text-[10px] font-medium text-cyan-300">
                    Cấp {player.level} • {player.globalRank.label}
                  </div>
                </div>
              </Link>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal("guest")}
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-slate-950 transition hover:brightness-110"
            >
              Chơi Ngay
            </button>
          )}
        </div>
      </div>

      {/* Menu di động */}
      <div className="flex items-center justify-around border-t border-white/5 px-2 py-1.5 md:hidden">
        {NAV_LINKS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                active ? "bg-cyan-500/20 text-cyan-300" : "text-slate-400"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
