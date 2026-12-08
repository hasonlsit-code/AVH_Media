"use client";

import React from "react";
import { TarotDrawnCard } from "@/types";

/**
 * Mặt lưng lá bài Tarot hoàng gia ép nhũ vàng (Sacred Astrolabe Gold Foil)
 */
export function TarotCardBack({
  className = "",
  glow = false,
}: {
  className?: string;
  glow?: boolean;
}) {
  return (
    <div
      className={`relative w-full h-full rounded-2xl overflow-hidden bg-gradient-to-br from-[#120D2B] via-[#22174A] to-[#0F1026] border-2 border-[#D4AF37]/85 select-none ${
        glow
          ? "shadow-[0_0_28px_rgba(244,208,63,0.45)]"
          : "shadow-[0_10px_25px_rgba(8,6,22,0.55)]"
      } ${className}`}
    >
      {/* Ánh nhũ kim tuyến chéo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(244,208,63,0.16),transparent_68%)]"
      />
      <svg
        viewBox="0 0 160 260"
        className="w-full h-full p-1.5"
        aria-hidden="true"
      >
        {/* Viền khung đôi cổ điển */}
        <rect
          x="6"
          y="6"
          width="148"
          height="248"
          rx="10"
          fill="none"
          stroke="#E6C15A"
          strokeWidth="1.4"
          opacity="0.85"
        />
        <rect
          x="12"
          y="12"
          width="136"
          height="236"
          rx="7"
          fill="none"
          stroke="#E6C15A"
          strokeWidth="0.8"
          strokeDasharray="3 2"
          opacity="0.65"
        />

        {/* 4 góc trăng sao */}
        <circle cx="22" cy="22" r="4" fill="none" stroke="#F4D03F" strokeWidth="1" />
        <circle cx="138" cy="22" r="4" fill="none" stroke="#F4D03F" strokeWidth="1" />
        <circle cx="22" cy="238" r="4" fill="none" stroke="#F4D03F" strokeWidth="1" />
        <circle cx="138" cy="238" r="4" fill="none" stroke="#F4D03F" strokeWidth="1" />

        {/* Vòng tròn thiên văn trung tâm */}
        <circle
          cx="80"
          cy="130"
          r="48"
          fill="none"
          stroke="#E6C15A"
          strokeWidth="1.2"
          opacity="0.85"
        />
        <circle
          cx="80"
          cy="130"
          r="38"
          fill="none"
          stroke="#F4D03F"
          strokeWidth="0.8"
          strokeDasharray="2 3"
          opacity="0.7"
        />

        {/* Ngôi sao 8 cánh thiêng (Octagram) */}
        <polygon
          points="80,76 92,118 134,130 92,142 80,184 68,142 26,130 68,118"
          fill="rgba(244,208,63,0.12)"
          stroke="#F4D03F"
          strokeWidth="1.2"
        />
        <polygon
          points="42,92 80,112 118,92 98,130 118,168 80,148 42,168 62,130"
          fill="none"
          stroke="#E6C15A"
          strokeWidth="0.9"
          opacity="0.75"
        />

        {/* Tâm trăng lưỡi liềm & mặt trời */}
        <circle cx="80" cy="130" r="14" fill="#1B133A" stroke="#F4D03F" strokeWidth="1.3" />
        <path
          d="M83,121 A9,9 0 1,0 83,139 A7,7 0 1,1 83,121 Z"
          fill="#FDE047"
        />
        <circle cx="86" cy="130" r="2.2" fill="#FFFBEB" />

        {/* Đỉnh & Đáy đối xứng */}
        <path
          d="M80,28 L85,42 L80,56 L75,42 Z"
          fill="rgba(244,208,63,0.28)"
          stroke="#F4D03F"
          strokeWidth="1"
        />
        <path
          d="M80,204 L85,218 L80,232 L75,218 Z"
          fill="rgba(244,208,63,0.28)"
          stroke="#F4D03F"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}

/**
 * Minh họa biểu tượng huyền học SVG riêng biệt cho 22 lá Major Arcana
 */
function ArcanaMotifArtwork({
  motif,
  accent,
}: {
  motif: string;
  accent: string;
}) {
  switch (motif) {
    case "sun":
      return (
        <g stroke={accent} fill="none" strokeWidth="1.8">
          <circle cx="60" cy="60" r="18" fill={`${accent}33`} />
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i * 30 * Math.PI) / 180;
            return (
              <line
                key={i}
                x1={60 + Math.cos(a) * 23}
                y1={60 + Math.sin(a) * 23}
                x2={60 + Math.cos(a) * (i % 2 === 0 ? 42 : 34)}
                y2={60 + Math.sin(a) * (i % 2 === 0 ? 42 : 34)}
              />
            );
          })}
          <circle cx="60" cy="60" r="6" fill={accent} />
        </g>
      );
    case "moon":
      return (
        <g stroke={accent} fill="none" strokeWidth="1.8">
          <circle cx="60" cy="60" r="36" strokeDasharray="3 3" opacity="0.6" />
          <path
            d="M68,28 A30,30 0 1,0 68,92 A23,23 0 1,1 68,28 Z"
            fill={`${accent}30`}
          />
          <circle cx="78" cy="48" r="2.5" fill={accent} />
          <circle cx="85" cy="62" r="1.8" fill={accent} />
          <path d="M24,96 Q60,84 96,96" opacity="0.75" />
        </g>
      );
    case "star":
      return (
        <g stroke={accent} fill="none" strokeWidth="1.7">
          <polygon
            points="60,16 68,48 100,56 68,64 60,96 52,64 20,56 52,48"
            fill={`${accent}2E`}
          />
          <circle cx="30" cy="30" r="3" fill={accent} />
          <circle cx="90" cy="30" r="3" fill={accent} />
          <circle cx="30" cy="86" r="2.5" fill={accent} />
          <circle cx="90" cy="86" r="2.5" fill={accent} />
        </g>
      );
    case "wheel":
      return (
        <g stroke={accent} fill="none" strokeWidth="1.8">
          <circle cx="60" cy="60" r="36" />
          <circle cx="60" cy="60" r="24" fill={`${accent}1F`} />
          <circle cx="60" cy="60" r="7" fill={accent} />
          <line x1="60" y1="20" x2="60" y2="100" />
          <line x1="20" y1="60" x2="100" y2="60" />
          <line x1="32" y1="32" x2="88" y2="88" />
          <line x1="88" y1="32" x2="32" y2="88" />
        </g>
      );
    case "justice":
      return (
        <g stroke={accent} fill="none" strokeWidth="1.8">
          <line x1="60" y1="20" x2="60" y2="96" />
          <line x1="42" y1="96" x2="78" y2="96" />
          <line x1="26" y1="42" x2="94" y2="42" />
          <path d="M26,42 L18,66 L34,66 Z" fill={`${accent}2B`} />
          <path d="M94,42 L86,66 L102,66 Z" fill={`${accent}2B`} />
          <polygon points="60,14 65,24 55,24" fill={accent} />
        </g>
      );
    case "lovers":
      return (
        <g stroke={accent} fill="none" strokeWidth="1.8">
          <path
            d="M60,92 C60,92 24,68 24,44 C24,31 35,24 46,28 C53,31 58,37 60,42 C62,37 67,31 74,28 C85,24 96,31 96,44 C96,68 60,92 60,92 Z"
            fill={`${accent}28`}
          />
          <circle cx="60" cy="22" r="5" fill={accent} />
        </g>
      );
    case "magician":
      return (
        <g stroke={accent} fill="none" strokeWidth="1.8">
          <path
            d="M36,34 C24,34 24,48 36,48 C48,48 72,34 84,34 C96,34 96,48 84,48 C72,48 48,34 36,34 Z"
            fill={`${accent}22`}
          />
          <line x1="60" y1="54" x2="60" y2="98" strokeWidth="2.6" />
          <polygon points="60,48 66,58 54,58" fill={accent} />
          <circle cx="36" cy="76" r="6" />
          <polygon points="84,70 91,82 77,82" />
        </g>
      );
    case "priestess":
      return (
        <g stroke={accent} fill="none" strokeWidth="1.8">
          <rect x="24" y="26" width="12" height="70" rx="3" fill={`${accent}1A`} />
          <rect x="84" y="26" width="12" height="70" rx="3" fill={`${accent}1A`} />
          <circle cx="60" cy="54" r="16" fill={`${accent}28`} />
          <path d="M44,82 Q60,68 76,82" />
        </g>
      );
    case "chariot":
      return (
        <g stroke={accent} fill="none" strokeWidth="1.8">
          <polygon
            points="60,20 92,40 84,84 60,98 36,84 28,40"
            fill={`${accent}24`}
          />
          <polygon points="60,36 66,52 82,52 69,62 74,78 60,68 46,78 51,62 38,52 54,52" fill={accent} />
        </g>
      );
    case "hermit":
      return (
        <g stroke={accent} fill="none" strokeWidth="1.8">
          <line x1="38" y1="24" x2="72" y2="24" />
          <line x1="72" y1="24" x2="72" y2="36" />
          <polygon
            points="60,36 84,36 78,78 66,78"
            fill={`${accent}28`}
          />
          <circle cx="72" cy="56" r="5" fill={accent} />
          <line x1="38" y1="24" x2="38" y2="98" strokeWidth="2.4" />
        </g>
      );
    case "tower":
      return (
        <g stroke={accent} fill="none" strokeWidth="1.8">
          <path d="M42,96 L46,42 L74,42 L78,96 Z" fill={`${accent}20`} />
          <polyline points="38,42 46,30 55,38 60,28 66,38 74,30 82,42" />
          <polyline points="94,18 72,46 84,48 64,74" strokeWidth="2.3" />
        </g>
      );
    case "world":
      return (
        <g stroke={accent} fill="none" strokeWidth="1.8">
          <ellipse cx="60" cy="60" rx="28" ry="38" strokeDasharray="5 3" />
          <ellipse cx="60" cy="60" rx="20" ry="30" fill={`${accent}22`} />
          <polygon points="60,42 74,60 60,78 46,60" fill={accent} />
        </g>
      );
    default:
      return (
        <g stroke={accent} fill="none" strokeWidth="1.8">
          <circle cx="60" cy="60" r="32" fill={`${accent}1F`} />
          <polygon
            points="60,24 88,76 32,76"
            fill={`${accent}22`}
          />
          <polygon points="60,96 88,44 32,44" />
          <circle cx="60" cy="60" r="6" fill={accent} />
        </g>
      );
  }
}

/**
 * Mặt ngửa lá bài Tarot Ẩn Chính được minh họa thủ công
 */
export function TarotCardFront({
  card,
  compact = false,
}: {
  card: TarotDrawnCard;
  compact?: boolean;
}) {
  return (
    <div
      style={{
        background: `linear-gradient(155deg, ${card.gradientFrom}, ${card.gradientTo})`,
      }}
      className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-[#E6C15A] shadow-[0_14px_34px_rgba(8,6,24,0.5)] flex flex-col justify-between p-2.5 sm:p-3 text-white select-none"
    >
      {/* Khung viền kim tuyến bên trong */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-1.5 rounded-xl border border-[#FDE68A]/45"
      />

      {/* Đầu lá bài: Số La Mã & Nhãn Xuôi / Ngược */}
      <div className="relative z-10 flex items-center justify-between gap-1 px-1">
        <span className="px-2 py-0.5 rounded-full bg-black/35 border border-[#FDE68A]/50 text-[10px] font-black tracking-widest text-[#FEF08A]">
          {card.roman}
        </span>
        <span
          className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase tracking-wider border ${
            card.isReversed
              ? "bg-rose-950/75 text-rose-200 border-rose-300/50"
              : "bg-emerald-950/70 text-emerald-200 border-emerald-300/50"
          }`}
        >
          {card.isReversed ? "Ngược" : "Xuôi"}
        </span>
      </div>

      {/* Vòm minh họa trung tâm (xoay 180 độ nếu bài Ngược chuẩn Tarot) */}
      <div className="relative z-10 flex-1 flex items-center justify-center my-1">
        <div
          className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-black/20 border border-white/20 flex items-center justify-center shadow-inner transition-transform duration-500 ${
            card.isReversed ? "rotate-180" : ""
          }`}
        >
          <svg viewBox="0 0 120 120" className="w-20 h-20 sm:w-24 sm:h-24">
            <ArcanaMotifArtwork motif={card.motif} accent={card.accentHex} />
          </svg>
        </div>
      </div>

      {/* Chân lá bài: Tên tiếng Anh & tiếng Việt */}
      <div className="relative z-10 rounded-xl bg-black/45 backdrop-blur-xs border border-[#FDE68A]/40 px-2 py-1.5 text-center">
        <div
          className={`${
            compact ? "text-[10px]" : "text-[11px] sm:text-xs"
          } font-black uppercase tracking-wider text-[#FEF08A] truncate`}
        >
          {card.nameEn}
        </div>
        <div className="text-[10px] text-white/90 font-semibold truncate mt-0.5">
          {card.nameVi}
        </div>
      </div>
    </div>
  );
}

/**
 * Thẻ Tarot Lật 3D mượt mà (Úp -> Lật mở 180 độ)
 */
export function TarotFlipCard3D({
  card,
  flipped,
  onClick,
  className = "w-38 h-60 sm:w-44 sm:h-68",
}: {
  card: TarotDrawnCard | null;
  flipped: boolean;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <div
      onClick={onClick}
      style={{ perspective: "1200px" }}
      className={`${className} ${onClick ? "cursor-pointer" : ""} group`}
    >
      <div
        style={{
          transformStyle: "preserve-3d",
          transform: flipped && card ? "rotateY(180deg)" : "rotateY(0deg)",
        }}
        className="relative w-full h-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1"
      >
        {/* Mặt úp (0 deg) */}
        <div
          style={{ backfaceVisibility: "hidden" }}
          className="absolute inset-0"
        >
          <TarotCardBack glow={!flipped} />
        </div>

        {/* Mặt ngửa (180 deg) */}
        <div
          style={{
            backfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
          }}
          className="absolute inset-0"
        >
          {card && <TarotCardFront card={card} />}
        </div>
      </div>
    </div>
  );
}
