"use client";

import React from "react";
import { Navbar } from "./Navbar";
import { AuthModal } from "./AuthModal";
import { CreateRoomModal } from "./CreateRoomModal";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
      <footer className="border-t border-white/5 py-5 text-center text-[11px] text-slate-500">
        AVH-GAME • Đấu trường học từ Tiếng Anh (275.000+ từ) • Territory Clash · Word Tug · Flash Vocab · Word Match · TypeForge · Word Bomb · Cipher Race · Neural Rush
      </footer>
      <AuthModal />
      <CreateRoomModal />
    </div>
  );
}
