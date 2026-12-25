"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Plus, RefreshCw, Users } from "lucide-react";
import { GAME_LIST, GAME_REGISTRY } from "@/games/registry";
import { usePlayer } from "@/components/PlayerContext";
import type { RoomSummary } from "@/types/game";

export default function RoomsBrowserPage() {
  const router = useRouter();
  const { openCreateRoom } = usePlayer();
  const [filter, setFilter] = useState("all");
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [codeInput, setCodeInput] = useState("");

  const fetchRooms = useCallback(async () => {
    const q = filter === "all" ? "" : `?game=${filter}`;
    const res = await fetch(`/api/rooms${q}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { rooms: RoomSummary[] };
      setRooms(data.rooms || []);
    }
    setLoading(false);
  }, [filter]);

  useEffect(() => {
    void fetchRooms();
    const iv = setInterval(() => void fetchRooms(), 4000);
    return () => clearInterval(iv);
  }, [fetchRooms]);

  const handleJoinCode = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInput.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length >= 4) router.push(`/room/${clean}`);
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide text-white">
            Public Party Rooms
          </h1>
          <p className="text-sm text-slate-400">
            Jump into open lobbies or enter a friend&apos;s 6-character invite code.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <form onSubmit={handleJoinCode} className="flex gap-1.5">
            <input
              type="text"
              maxLength={6}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="CODE"
              className="font-mono-code w-28 rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-center text-sm font-bold tracking-widest text-cyan-300 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500 hover:text-slate-950"
            >
              Join
            </button>
          </form>
          <button
            type="button"
            onClick={() => openCreateRoom(filter === "all" ? "typeforge" : filter)}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-slate-950 hover:brightness-110"
          >
            <Plus className="h-4 w-4" /> Host Room
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`rounded-xl border px-3.5 py-1.5 text-xs font-bold transition ${
            filter === "all"
              ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
              : "border-white/10 bg-slate-900/60 text-slate-400 hover:text-white"
          }`}
        >
          All Games
        </button>
        {GAME_LIST.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setFilter(g.id)}
            className={`rounded-xl border px-3.5 py-1.5 text-xs font-bold transition ${
              filter === g.id
                ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                : "border-white/10 bg-slate-900/60 text-slate-400 hover:text-white"
            }`}
          >
            {g.name}
          </button>
        ))}
        <button
          type="button"
          onClick={() => void fetchRooms()}
          className="ml-auto flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300 hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {loading ? (
        <div className="avh-card rounded-3xl p-10 text-center text-sm text-slate-400">
          Loading active rooms...
        </div>
      ) : rooms.length === 0 ? (
        <div className="avh-card rounded-3xl p-12 text-center">
          <Users className="mx-auto mb-3 h-10 w-10 text-slate-600" />
          <div className="font-display text-lg font-bold text-white">No open rooms right now</div>
          <p className="mt-1 text-xs text-slate-400">Host one and share the 6-character code with your friends!</p>
          <button
            type="button"
            onClick={() => openCreateRoom("typeforge")}
            className="mt-4 rounded-xl bg-cyan-400 px-5 py-2.5 font-display text-xs font-bold uppercase text-slate-950"
          >
            Create First Room
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rooms.map((rm) => {
            const game = GAME_REGISTRY[rm.gameType];
            const waiting = rm.status === "waiting";
            return (
              <div
                key={rm.id}
                className="avh-card avh-card-interactive flex flex-col justify-between rounded-3xl p-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${game.badgeClass}`}>
                      {game.name}
                    </span>
                    <span className="font-mono-code rounded-lg border border-white/10 bg-slate-900 px-2 py-0.5 text-xs font-bold text-cyan-300">
                      {rm.code}
                    </span>
                  </div>
                  <div className="font-display text-lg font-bold text-white">{rm.name}</div>
                  <div className="flex flex-wrap gap-2 text-xs text-slate-400">
                    <span>Host: {rm.hostName}</span>
                    <span>•</span>
                    <span>Lv.{rm.difficulty}</span>
                    <span>•</span>
                    <span className="uppercase">{rm.mode}</span>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    <Users className="h-3.5 w-3.5 text-cyan-400" />
                    {rm.playerCount}/{rm.maxPlayers}
                    <span
                      className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        waiting
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      {rm.status}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => router.push(`/room/${rm.code}`)}
                    className="flex items-center gap-1 rounded-xl bg-cyan-500/20 border border-cyan-400/40 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500 hover:text-slate-950"
                  >
                    {waiting ? "Join" : "Spectate"} <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
