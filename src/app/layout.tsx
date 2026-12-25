import type { Metadata } from "next";
import "./globals.css";
import { PlayerProvider } from "@/components/PlayerContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "AVH-GAME — Đấu Trường Game Tiếng Anh & Đua Rank",
  description:
    "Chơi game Tiếng Anh siêu dễ giải thích bằng Tiếng Việt: Flash Vocab, Word Match, TypeForge, Word Bomb, Cipher Race và Neural Rush. Mời bạn bằng mã phòng 6 ký tự!",
  icons: {
    icon: "/logo-mark.png",
    apple: "/logo-mark.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Chakra+Petch:wght@500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#070B14] font-sans text-slate-100 antialiased selection:bg-cyan-400/30 selection:text-cyan-100">
        <PlayerProvider>
          <AppShell>{children}</AppShell>
        </PlayerProvider>
      </body>
    </html>
  );
}
