"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Globe, Lock, Plus, Users, X } from "lucide-react";
import { DIFFICULTY_SPECS, GAME_LIST, GAME_REGISTRY, getDefaultMode } from "@/games/registry";
import { usePlayer } from "./PlayerContext";
import type { DifficultyLevel, GameType } from "@/types/game";

export function CreateRoomModal() {
  const router = useRouter();
  const { player, createRoomOpen, closeCreateRoom, defaultRoomGame, openAuthModal } = usePlayer();
  const [gameType, setGameType] = useState<GameType>(
    (defaultRoomGame as GameType) || "flash_vocab"
  );
  const [mode, setMode] = useState(() => getDefaultMode(gameType, true));
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(1);
  const [isPublic, setIsPublic] = useState(true);
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [roomName, setRoomName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (createRoomOpen && defaultRoomGame && defaultRoomGame in GAME_REGISTRY) {
      const gt = defaultRoomGame as GameType;
      setGameType(gt);
      setMode(getDefaultMode(gt, true));
    }
  }, [createRoomOpen, defaultRoomGame]);

  if (!createRoomOpen) return null;

  const entry = GAME_REGISTRY[gameType];
  const multiModes = entry.modes.filter((m) => m.supportsMultiplayer);

  const handleSelectGame = (gt: GameType) => {
    setGameType(gt);
    setMode(getDefaultMode(gt, true));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!player) {
      closeCreateRoom();
      openAuthModal("guest");
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: roomName.trim() || undefined,
        gameType,
        mode,
        difficulty,
        isPublic,
        maxPlayers,
      }),
    });
    const data = (await res.json()) as { room?: { code: string }; error?: string };
    setBusy(false);
    if (!res.ok || !data.room) {
      setError(data.error || "Không thể tạo phòng.");
      return;
    }
    closeCreateRoom();
    router.push(`/room/${data.room.code}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="avh-card animate-pop relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border-cyan-500/30 p-6">
        <button
          type="button"
          onClick={closeCreateRoom}
          className="absolute right-4 top-4 rounded-xl border border-white/10 p-1.5 text-slate-400 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="font-display text-2xl font-bold text-white">
          Tạo Phòng Chơi Mới
        </h2>
        <p className="text-xs text-slate-400">
          Chỉ 1 mã phòng 6 ký tự — cả nhóm có thể đổi qua lại cả 8 game ngay trong sảnh chờ.
        </p>

        <form onSubmit={handleCreate} className="mt-5 space-y-4">
          {/* Chọn game */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {GAME_LIST.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => handleSelectGame(g.id)}
                className={`rounded-2xl border p-3 text-left transition ${
                  gameType === g.id
                    ? "border-cyan-400 bg-cyan-500/15"
                    : "border-white/10 bg-slate-950/60 hover:border-white/25"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="font-display text-xs font-bold text-white">{g.name}</div>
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
                <div className="mt-0.5 text-[10px] text-slate-400">{g.tagline}</div>
              </button>
            ))}
          </div>

          {/* Chế độ & Tên phòng */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Chế độ chơi
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
              >
                {multiModes.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Tên phòng (tùy chọn)
              </label>
              <input
                type="text"
                maxLength={32}
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder="Phòng vui cùng bạn bè"
                className="mt-1 w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Cấp độ khó */}
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Độ khó</span>
              <span className="normal-case text-cyan-300">{entry.difficultyNotes[difficulty]}</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {DIFFICULTY_SPECS.map((d) => (
                <button
                  key={d.level}
                  type="button"
                  onClick={() => setDifficulty(d.level)}
                  className={`rounded-xl border py-2 text-center transition ${
                    difficulty === d.level
                      ? "border-cyan-400 bg-cyan-500/20 text-white"
                      : "border-white/10 bg-slate-950/60 text-slate-400 hover:border-white/25"
                  }`}
                >
                  <div className="font-display text-xs font-bold">Cấp {d.level}</div>
                  <div className="text-[10px] opacity-80">{d.name}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Hiển thị & Số người */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsPublic(true)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  isPublic
                    ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-300"
                    : "border-white/10 bg-slate-950/60 text-slate-400"
                }`}
              >
                <Globe className="h-3.5 w-3.5" /> Công khai
              </button>
              <button
                type="button"
                onClick={() => setIsPublic(false)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                  !isPublic
                    ? "border-amber-400/60 bg-amber-500/15 text-amber-300"
                    : "border-white/10 bg-slate-950/60 text-slate-400"
                }`}
              >
                <Lock className="h-3.5 w-3.5" /> Chỉ mời qua mã
              </button>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Users className="h-4 w-4" />
              <select
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(Number(e.target.value))}
                className="rounded-xl border border-white/15 bg-slate-900 px-2.5 py-1.5 text-white"
              >
                {[2, 4, 6, 8].map((n) => (
                  <option key={n} value={n}>
                    Tối đa {n} người
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && <div className="text-xs font-semibold text-rose-400">{error}</div>}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-400 py-3 font-display text-sm font-bold uppercase tracking-wider text-slate-950 transition hover:brightness-110 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {busy ? "Đang tạo phòng..." : "Tạo Phòng & Vào Sảnh Chờ"}
          </button>
        </form>
      </div>
    </div>
  );
}
