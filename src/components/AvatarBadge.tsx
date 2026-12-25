"use client";

import { getAvatarMeta, getFrameClass, getTitleLabel } from "@/server/shopCatalog";
import type { RankInfo } from "@/types/game";

interface AvatarBadgeProps {
  avatarId: string;
  accentColor?: string;
  frameId?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_MAP = {
  xs: "w-7 h-7 text-sm rounded-lg",
  sm: "w-9 h-9 text-lg rounded-xl",
  md: "w-11 h-11 text-xl rounded-xl",
  lg: "w-14 h-14 text-2xl rounded-2xl",
  xl: "w-20 h-20 text-4xl rounded-2xl",
};

export function AvatarBadge({
  avatarId,
  accentColor,
  frameId = "frame-default",
  size = "md",
  className = "",
}: AvatarBadgeProps) {
  const meta = getAvatarMeta(avatarId);
  const bgColor = accentColor || meta.defaultColor;
  const frameClass = getFrameClass(frameId);

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center border border-white/10 select-none ${SIZE_MAP[size]} ${frameClass} ${className}`}
      style={{
        background: `radial-gradient(circle at 30% 25%, ${bgColor}55, rgba(15, 23, 42, 0.96) 78%)`,
      }}
      title={meta.label}
    >
      <span className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]">{meta.emoji}</span>
    </div>
  );
}

export function RankPill({
  rank,
  compact = false,
}: {
  rank: RankInfo;
  compact?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${rank.bgClass}`}
    >
      <span
        className="inline-block h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: rank.color }}
      />
      {compact ? rank.tier : rank.label}
      {!compact && <span className="opacity-75 font-mono-code">{rank.rp}</span>}
    </span>
  );
}

export function TitleTag({ titleId }: { titleId: string }) {
  const label = getTitleLabel(titleId);
  return (
    <span className="text-[11px] font-medium tracking-wider text-slate-400 uppercase">
      {label}
    </span>
  );
}
