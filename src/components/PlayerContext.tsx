"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { soundEngine } from "@/games/audio";
import type { PlayerProfile } from "@/types/game";

export type AuthModalTab = "guest" | "login" | "claim";

interface PlayerContextValue {
  player: PlayerProfile | null;
  loading: boolean;
  muted: boolean;
  authModalOpen: boolean;
  authModalTab: AuthModalTab;
  createRoomOpen: boolean;
  refreshPlayer: () => Promise<void>;
  setPlayer: (p: PlayerProfile | null) => void;
  toggleMute: () => void;
  openAuthModal: (tab?: AuthModalTab) => void;
  closeAuthModal: () => void;
  openCreateRoom: (defaultGame?: string) => void;
  closeCreateRoom: () => void;
  defaultRoomGame: string;
  logout: () => Promise<void>;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [player, setPlayerState] = useState<PlayerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [muted, setMuted] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>("guest");
  const [createRoomOpen, setCreateRoomOpen] = useState(false);
  const [defaultRoomGame, setDefaultRoomGame] = useState("typeforge");

  const setPlayer = useCallback((p: PlayerProfile | null) => {
    setPlayerState(p);
    if (p?.soundPack) {
      soundEngine.setPack(p.soundPack);
    }
  }, []);

  const refreshPlayer = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { player: PlayerProfile | null };
        setPlayer(data.player);
      }
    } finally {
      setLoading(false);
    }
  }, [setPlayer]);

  useEffect(() => {
    setMuted(soundEngine.isMuted());
    void refreshPlayer();
  }, [refreshPlayer]);

  const toggleMute = useCallback(() => {
    const next = !soundEngine.isMuted();
    soundEngine.setMuted(next);
    setMuted(next);
  }, []);

  const openAuthModal = useCallback((tab: AuthModalTab = "guest") => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  const openCreateRoom = useCallback((game = "typeforge") => {
    setDefaultRoomGame(game);
    setCreateRoomOpen(true);
  }, []);

  const closeCreateRoom = useCallback(() => setCreateRoomOpen(false), []);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setPlayer(null);
  }, [setPlayer]);

  return (
    <PlayerContext.Provider
      value={{
        player,
        loading,
        muted,
        authModalOpen,
        authModalTab,
        createRoomOpen,
        refreshPlayer,
        setPlayer,
        toggleMute,
        openAuthModal,
        closeAuthModal,
        openCreateRoom,
        closeCreateRoom,
        defaultRoomGame,
        logout,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside PlayerProvider");
  return ctx;
}
