import type { Metadata } from "next";
import "./globals.css";
import { PlayerProvider } from "@/components/PlayerContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "AVH-GAME — Competitive Multiplayer Arcade & Ranked Hub",
  description:
    "Play fast English-focused multiplayer games with 6-character room codes: TypeForge, Word Bomb, Cipher Race, and Neural Rush. Grind XP, earn coins, and climb Ranked.",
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
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap"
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
