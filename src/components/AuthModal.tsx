"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, Sparkles, User, X } from "lucide-react";
import { ACCENT_COLORS, AVATAR_CATALOG } from "@/server/shopCatalog";
import { usePlayer } from "./PlayerContext";
import { AvatarBadge } from "./AvatarBadge";

const STARTER_AVATARS = AVATAR_CATALOG.filter((a) => !a.isPremium);

export function AuthModal({
  forced = false,
  onSuccess,
}: {
  forced?: boolean;
  onSuccess?: () => void;
}) {
  const { player, authModalOpen, authModalTab, closeAuthModal, setPlayer } = usePlayer();
  const [tab, setTab] = useState<"guest" | "login" | "claim">(authModalTab);
  const [displayName, setDisplayName] = useState("");
  const [avatarId, setAvatarId] = useState("cyber-fox");
  const [accentColor, setAccentColor] = useState(ACCENT_COLORS[0]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTab(authModalTab);
    setError(null);
    if (player?.isGuest && authModalTab === "claim") {
      setDisplayName(player.displayName);
      setAvatarId(player.avatarId);
      setAccentColor(player.accentColor);
    }
  }, [authModalTab, authModalOpen, player]);

  if (!authModalOpen && !forced) return null;

  const isClaiming = Boolean(player?.isGuest) && tab === "claim";

  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (displayName.trim().length < 2) {
      setError("Tên nhân vật cần tối thiểu 2 ký tự.");
      return;
    }
    setBusy(true);
    const res = await fetch("/api/auth/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: displayName.trim(), avatarId, accentColor }),
    });
    const data = (await res.json()) as { player?: typeof player; error?: string };
    setBusy(false);
    if (!res.ok || !data.player) {
      setError(data.error || "Không thể tạo nhân vật.");
      return;
    }
    setPlayer(data.player);
    closeAuthModal();
    onSuccess?.();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = (await res.json()) as { player?: typeof player; error?: string };
    setBusy(false);
    if (!res.ok || !data.player) {
      setError(data.error || "Sai tài khoản hoặc mật khẩu.");
      return;
    }
    setPlayer(data.player);
    closeAuthModal();
    onSuccess?.();
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username,
        password,
        displayName: displayName.trim() || username.trim(),
        avatarId,
        accentColor,
        claimGuest: isClaiming,
      }),
    });
    const data = (await res.json()) as { player?: typeof player; error?: string };
    setBusy(false);
    if (!res.ok || !data.player) {
      setError(data.error || "Đăng ký thất bại.");
      return;
    }
    setPlayer(data.player);
    closeAuthModal();
    onSuccess?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="avh-card animate-pop relative w-full max-w-md rounded-3xl border-cyan-500/30 p-6">
        {!forced && (
          <button
            type="button"
            onClick={closeAuthModal}
            className="absolute right-4 top-4 rounded-xl border border-white/10 p-1.5 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="mb-4">
          <div className="font-display text-2xl font-bold tracking-wide text-white">
            AVH-<span className="text-cyan-400">GAME</span>
          </div>
          <p className="text-xs text-slate-400">
            Vào chơi ngay với tư cách Khách, hoặc đăng ký để lưu tiến trình và leo Bảng Xếp Hạng!
          </p>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-slate-950/70 p-1">
          <button
            type="button"
            onClick={() => { setTab("guest"); setError(null); }}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === "guest" ? "bg-cyan-500 text-slate-950" : "text-slate-400 hover:text-white"
            }`}
          >
            Chơi Ngay
          </button>
          <button
            type="button"
            onClick={() => { setTab("claim"); setError(null); }}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === "claim" ? "bg-amber-400 text-slate-950" : "text-slate-400 hover:text-white"
            }`}
          >
            {player?.isGuest ? "Lưu Tiến Trình" : "Đăng Ký"}
          </button>
          <button
            type="button"
            onClick={() => { setTab("login"); setError(null); }}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === "login" ? "bg-violet-400 text-slate-950" : "text-slate-400 hover:text-white"
            }`}
          >
            Đăng Nhập
          </button>
        </div>

        {tab === "guest" && (
          <form onSubmit={handleGuestSubmit} className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/60 p-3">
              <AvatarBadge avatarId={avatarId} accentColor={accentColor} size="lg" />
              <div className="flex-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Tên nhân vật
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ví dụ: SócSiêuTốc"
                  autoFocus
                  className="mt-1 w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-sm font-semibold text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Chọn Avatar
              </div>
              <div className="grid grid-cols-8 gap-1.5">
                {STARTER_AVATARS.map((av) => (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => {
                      setAvatarId(av.id);
                      setAccentColor(av.defaultColor);
                    }}
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border text-lg transition ${
                      avatarId === av.id
                        ? "scale-105 border-cyan-400 bg-cyan-500/25"
                        : "border-white/5 bg-slate-900/80 hover:border-white/25"
                    }`}
                  >
                    {av.emoji}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Màu thẻ nhân vật
              </div>
              <div className="flex gap-2">
                {ACCENT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAccentColor(hex)}
                    className={`h-6 w-6 rounded-full border-2 transition ${
                      accentColor === hex ? "scale-110 border-white" : "border-transparent"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            {error && <div className="text-xs font-semibold text-rose-400">{error}</div>}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 py-3 font-display text-sm font-bold uppercase tracking-wider text-slate-950 transition hover:brightness-110 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {busy ? "Đang tạo..." : "Vào Chơi Ngay (Khách)"}
            </button>
          </form>
        )}

        {tab === "claim" && (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            {isClaiming && player && (
              <div className="flex items-center gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3 text-xs text-amber-200">
                <ShieldCheck className="h-5 w-5 shrink-0 text-amber-300" />
                <span>
                  Giữ nguyên <strong>Cấp {player.level}</strong>, <strong>{player.coins} Xu</strong> &amp; toàn bộ vật phẩm đã cày!
                </span>
              </div>
            )}
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Tên đăng nhập (không dấu)
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="chữ cái, số, dấu _"
                className="mt-1 w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Mật khẩu
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="mt-1 w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Tên hiển thị trong game
              </label>
              <input
                type="text"
                maxLength={20}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Tên hiện trên bảng xếp hạng"
                className="mt-1 w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            {error && <div className="text-xs font-semibold text-rose-400">{error}</div>}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 py-3 font-display text-sm font-bold uppercase tracking-wider text-slate-950 transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? "Đang lưu..." : isClaiming ? "Lưu Tài Khoản & Lên Bảng Xếp Hạng" : "Tạo Tài Khoản (+350 Xu)"}
            </button>
          </form>
        )}

        {tab === "login" && (
          <form onSubmit={handleLoginSubmit} className="space-y-3.5">
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Tên đăng nhập
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-violet-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Mật khẩu
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-violet-400 focus:outline-none"
              />
            </div>
            {error && <div className="text-xs font-semibold text-rose-400">{error}</div>}
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-400 to-cyan-400 py-3 font-display text-sm font-bold uppercase tracking-wider text-slate-950 transition hover:brightness-110 disabled:opacity-50"
            >
              <User className="h-4 w-4" />
              {busy ? "Đang đăng nhập..." : "Đăng Nhập"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
