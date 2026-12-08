"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { useApp } from "@/context/AppContext";
import { useUi } from "@/components/ui/Dialogs";
import { DailyFortune } from "@/types";
import {
  Briefcase,
  Clock,
  Compass,
  Flame,
  History,
  Palette,
  RefreshCw,
  ScrollText,
  Sparkles,
  Sun,
  Users,
  WandSparkles,
  Zap,
} from "lucide-react";

const WISH_SUGGESTIONS = [
  "Công việc & tiến độ dự án hôm nay có suôn sẻ không?",
  "Tài lộc, hợp đồng & cơ hội mới trong hôm nay",
  "Phối hợp đồng đội & gặp gỡ đối tác hôm nay",
  "Sức khỏe, tinh thần & năng lượng trong ngày",
  "Chuyện tình cảm, gia đạo & niềm vui cá nhân",
];

const STICK_ANGLES = [-2.4, 1.8, -1.2, 2.6, -1.9, 1.3];

function getCountdownToVnMidnight(): string {
  const now = new Date();
  const vnMs = now.getTime() + 7 * 60 * 60 * 1000;
  const vnDate = new Date(vnMs);
  const nextMidnightUtc = Date.UTC(
    vnDate.getUTCFullYear(),
    vnDate.getUTCMonth(),
    vnDate.getUTCDate() + 1,
    0,
    0,
    0
  );
  const diffSec = Math.max(0, Math.floor((nextMidnightUtc - vnMs) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(
    s
  ).padStart(2, "0")}`;
}

function rollSixChopsticksClient(): Array<"Dương" | "Âm"> {
  const arr: Array<"Dương" | "Âm"> = [];
  for (let i = 0; i < 6; i++) {
    arr.push(Math.random() >= 0.5 ? "Dương" : "Âm");
  }
  return arr;
}

/**
 * Hiển thị trực quan 1 chiếc đũa tre gieo quẻ (Mặt Son Vàng = Dương, Mặt Tre Mộc = Âm)
 */
function ChopstickBar({
  side,
  index,
  animated = false,
  compact = false,
}: {
  side: "Dương" | "Âm";
  index: number;
  animated?: boolean;
  compact?: boolean;
}) {
  const isYang = side === "Dương";
  const rot = STICK_ANGLES[index % STICK_ANGLES.length];

  return (
    <div
      style={
        {
          "--stick-rot": `${rot}deg`,
          animationDelay: animated ? `${index * 105}ms` : "0ms",
          transform: !animated ? `rotate(${rot * 0.55}deg)` : undefined,
        } as React.CSSProperties
      }
      className={`flex items-center gap-2.5 ${
        animated ? "animate-chopstick-drop" : ""
      }`}
    >
      <span
        className={`text-[10px] font-extrabold w-12 text-right shrink-0 ${
          compact ? "text-white/75" : "text-[#5C3A21]/75"
        }`}
      >
        Đũa {index + 1}
      </span>

      {/* Thân đũa thuôn nhẹ từ đầu vuông chạm vàng tới mũi tròn */}
      <div
        className={`relative flex-1 ${
          compact ? "h-4" : "h-5"
        } rounded-r-full rounded-l-[4px] flex items-center overflow-hidden shadow-xs border ${
          isYang
            ? "bg-gradient-to-r from-[#9E2A2B] via-[#C43D33] to-[#E07A48] border-[#F4D03F]/75"
            : "bg-gradient-to-r from-[#6E5034] via-[#A98458] to-[#CFAF82] border-[#8A6542]/60"
        }`}
      >
        {/* Đầu đũa bọc kim nhũ khắc hoa văn */}
        <div
          className={`h-full w-6 shrink-0 flex items-center justify-center border-r ${
            isYang
              ? "bg-gradient-to-b from-[#FFE699] to-[#D49B2A] border-[#8E241F]/40 text-[#5C1916]"
              : "bg-gradient-to-b from-[#E5CFA8] to-[#B59264] border-[#5C3A21]/30 text-[#4A2F1B]"
          } text-[9px] font-black`}
        >
          {isYang ? "陽" : "陰"}
        </div>

        {/* Ký hiệu hào Âm / Dương giữa thân đũa */}
        <div className="flex-1 px-3 flex items-center justify-center gap-2">
          {isYang ? (
            <span className="h-1 w-16 sm:w-24 rounded-full bg-[#FFF4C7]/95 shadow-2xs" />
          ) : (
            <>
              <span className="h-1 w-7 sm:w-10 rounded-full bg-[#3E2613]/75" />
              <span className="h-1 w-7 sm:w-10 rounded-full bg-[#3E2613]/75" />
            </>
          )}
        </div>
      </div>

      <span
        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
          isYang
            ? "bg-[#FFF3C4] text-[#8E241F] border border-[#E6B84C]"
            : "bg-[#EFE6D8] text-[#5C3A21] border border-[#CBB494]"
        }`}
      >
        {isYang ? "Ngửa • Dương" : "Úp • Âm"}
      </span>
    </div>
  );
}

/**
 * Minh họa SVG Ống Đũa Tre Cổ Truyền
 */
function BambooChopstickCylinder({
  phase,
}: {
  phase: "idle" | "shaking" | "pouring";
}) {
  const animClass =
    phase === "shaking"
      ? "animate-oracle-shake"
      : phase === "pouring"
      ? "animate-tube-pour"
      : "animate-float-slow";

  return (
    <div className={`inline-flex flex-col items-center ${animClass}`}>
      <svg
        viewBox="0 0 140 160"
        className="w-28 h-32 sm:w-32 sm:h-36 drop-shadow-[0_12px_20px_rgba(44,24,16,0.25)]"
      >
        {/* 6 đầu đũa tre nhô lên khỏi miệng ống */}
        {phase !== "pouring" && (
          <g>
            <rect
              x="44"
              y="14"
              width="7"
              height="48"
              rx="2.5"
              transform="rotate(-9 47 50)"
              fill="#B8332A"
              stroke="#F4D03F"
              strokeWidth="1"
            />
            <rect
              x="54"
              y="9"
              width="7"
              height="52"
              rx="2.5"
              transform="rotate(-4 57 50)"
              fill="#C89F6D"
              stroke="#7A5430"
              strokeWidth="1"
            />
            <rect
              x="64"
              y="7"
              width="7"
              height="54"
              rx="2.5"
              fill="#B8332A"
              stroke="#F4D03F"
              strokeWidth="1"
            />
            <rect
              x="74"
              y="10"
              width="7"
              height="52"
              rx="2.5"
              transform="rotate(4 77 50)"
              fill="#C89F6D"
              stroke="#7A5430"
              strokeWidth="1"
            />
            <rect
              x="84"
              y="13"
              width="7"
              height="49"
              rx="2.5"
              transform="rotate(8 87 50)"
              fill="#B8332A"
              stroke="#F4D03F"
              strokeWidth="1"
            />
            <rect
              x="92"
              y="18"
              width="6.5"
              height="44"
              rx="2.5"
              transform="rotate(13 95 52)"
              fill="#D4AF37"
              stroke="#8E241F"
              strokeWidth="1"
            />
          </g>
        )}

        {/* Miệng ống tre */}
        <ellipse
          cx="70"
          cy="54"
          rx="36"
          ry="9"
          fill="#3E1E14"
          stroke="#D4A23F"
          strokeWidth="2.2"
        />

        {/* Thân ống tre sơn mài đỏ nâu đai vàng */}
        <defs>
          <linearGradient id="tubeGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#4A1F16" />
            <stop offset="35%" stopColor="#8E2A23" />
            <stop offset="70%" stopColor="#6D201A" />
            <stop offset="100%" stopColor="#3B160F" />
          </linearGradient>
        </defs>
        <path
          d="M34,54 L38,136 C38,144 102,144 102,136 L106,54 C106,62 34,62 34,54 Z"
          fill="url(#tubeGrad)"
          stroke="#C8963E"
          strokeWidth="2"
        />

        {/* Đai đồng hoa văn */}
        <path
          d="M35.5,74 Q70,81 104.5,74"
          fill="none"
          stroke="#F4D03F"
          strokeWidth="2.5"
          opacity="0.85"
        />
        <path
          d="M37,118 Q70,125 103,118"
          fill="none"
          stroke="#F4D03F"
          strokeWidth="2.5"
          opacity="0.85"
        />

        {/* Ấn tròn chữ Lộc / Quẻ ở giữa thân ống */}
        <circle
          cx="70"
          cy="97"
          r="14"
          fill="#F4D03F"
          stroke="#FFF5CC"
          strokeWidth="1.5"
        />
        <text
          x="70"
          y="102"
          textAnchor="middle"
          fontSize="14"
          fontWeight="900"
          fill="#5A1814"
        >
          卦
        </text>
      </svg>
    </div>
  );
}

export function DailyOracleView({
  onOpenMorningPopup,
}: {
  onOpenMorningPopup?: () => void;
}) {
  const { currentUser, setActiveTab } = useApp();
  const { toast } = useUi();

  const [loading, setLoading] = useState(true);
  const [wishInput, setWishInput] = useState("");
  const [wishError, setWishError] = useState(false);

  // Trạng thái nghi thức đổ đũa: idle -> shaking -> pouring
  const [castPhase, setCastPhase] = useState<"idle" | "shaking" | "pouring">(
    "idle"
  );
  const [previewSticks, setPreviewSticks] = useState<Array<"Dương" | "Âm">>([]);
  const [todayFortune, setTodayFortune] = useState<DailyFortune | null>(null);
  const [history, setHistory] = useState<
    Array<{ date: string; fortune: DailyFortune }>
  >([]);
  const [countdown, setCountdown] = useState(getCountdownToVnMidnight());

  const inputRef = useRef<HTMLInputElement | null>(null);

  const loadOracleData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/oracle", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setTodayFortune(data.todayFortune || null);
      setHistory(data.history || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOracleData();
  }, [loadOracleData]);

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown(getCountdownToVnMidnight());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  async function handleCastChopsticks(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (castPhase !== "idle") return;

    const cleanWish = wishInput.trim();
    if (!cleanWish) {
      setWishError(true);
      inputRef.current?.focus();
      toast(
        "Bạn hãy nhập điều muốn xin quẻ hôm nay trước khi xóc đổ đũa nhé!",
        "info"
      );
      return;
    }

    setWishError(false);
    const rolledSticks = rollSixChopsticksClient();
    setPreviewSticks(rolledSticks);

    // Pha 1 (0.85s): Lắc ống đũa tre
    setCastPhase("shaking");

    const apiPromise = fetch("/api/oracle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        wishTopic: cleanWish,
        chopsticks: rolledSticks,
      }),
    });

    await new Promise((r) => setTimeout(r, 850));

    // Pha 2 (1.25s): Nghiêng ống & đổ 6 chiếc đũa xòa ra chiếu lụa
    setCastPhase("pouring");

    try {
      const [res] = await Promise.all([
        apiPromise,
        new Promise((r) => setTimeout(r, 1250)),
      ]);
      const data = await res.json();

      if (!res.ok) {
        if (data.todayFortune) {
          setTodayFortune(data.todayFortune);
        }
        toast(data.error || "Không thể gieo quẻ lúc này.", "error");
        return;
      }

      setTodayFortune(data.todayFortune);
      try {
        confetti({
          particleCount: 60,
          spread: 70,
          origin: { y: 0.58 },
          colors: ["#F4D03F", "#4DC0C4", "#C43D33", "#FFFFFF"],
        });
      } catch {
        // Ignore confetti errors
      }
      toast("🥢 Đã đổ đũa lập quẻ thành công!", "success");
      loadOracleData();
    } catch {
      toast("Kết nối gián đoạn, bạn thử đổ đũa lại nhé.", "error");
    } finally {
      setCastPhase("idle");
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Thanh chuyển đổi nhanh 3 không gian Huyền học */}
      <div className="bg-white rounded-2xl border border-[#DFF0F1] p-1.5 grid grid-cols-3 gap-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab("oracle")}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl bg-gradient-to-r from-[#102848] to-[#277D8A] text-white text-[11px] sm:text-xs font-extrabold shadow-xs cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5 text-[#F4D03F] shrink-0" />
          <span className="truncate">Đổ Đũa (1/ngày)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("tarot")}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl text-[#102848]/75 hover:bg-[#F5F3FF] hover:text-[#4C1D95] text-[11px] sm:text-xs font-extrabold transition cursor-pointer"
        >
          <WandSparkles className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
          <span className="truncate">Tarot (1 bài + 5 câu)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("seer")}
          className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl text-[#102848]/75 hover:bg-[#F4FAFA] hover:text-[#102848] text-[11px] sm:text-xs font-extrabold transition cursor-pointer"
        >
          <ScrollText className="w-3.5 h-3.5 text-[#B87A28] shrink-0" />
          <span className="truncate">Thầy Bói (&lt;10 câu)</span>
        </button>
      </div>

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#102848] via-[#1B4662] to-[#277D8A] text-white rounded-3xl p-5 sm:p-6 shadow-md relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#F4D03F]/15 blur-2xl"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#F4D03F] to-amber-500 text-[#102848] flex items-center justify-center shadow-lg shrink-0 text-2xl">
              🥢
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#F4D03F]">
                <Sparkles className="w-3.5 h-3.5" />
                Nghi Thức Lục Đũa Âm Dương × 64 Quẻ Kinh Dịch
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold mt-0.5">
                Bói Quẻ Hôm Nay • {currentUser?.fullName}
              </h2>
              <p className="text-xs text-white/80 mt-0.5">
                Nhập điều bạn muốn cầu — đổ 6 chiếc đũa tre ra chiếu nhận lời
                giải ngay (1 quẻ/ngày)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenMorningPopup && (
              <button
                type="button"
                onClick={onOpenMorningPopup}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition cursor-pointer"
                title="Mở lời nhắc sức khỏe đầu ngày"
              >
                <Sun className="w-3.5 h-3.5 text-[#F4D03F]" />
                <span className="hidden sm:inline">Chào ngày mới</span>
              </button>
            )}
            <div className="px-3 py-1.5 rounded-full bg-black/20 border border-white/15 text-xs font-bold">
              Quẻ mới sau: <span className="text-[#F4D03F]">{countdown}</span>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl border border-[#DFF0F1] p-12 text-center space-y-3 shadow-xs">
          <div className="w-11 h-11 rounded-2xl bg-[#E6F7F8] text-[#4DC0C4] flex items-center justify-center mx-auto animate-spin">
            <RefreshCw className="w-5 h-5" />
          </div>
          <p className="text-xs font-bold text-[#102848]/65">
            Đang trải chiếu lụa & chuẩn bị ống đũa quẻ...
          </p>
        </div>
      ) : todayFortune ? (
        /* ==================== KẾT QUẢ QUẺ ĐŨA DUY NHẤT TRONG NGÀY ==================== */
        <div className="space-y-5">
          <div className="bg-white rounded-3xl border-2 border-[#F4D03F]/70 shadow-lg overflow-hidden">
            {/* Đầu thẻ quẻ Hoàng Kim - Xanh Navy */}
            <div className="p-6 sm:p-8 bg-gradient-to-br from-[#102848] via-[#183E59] to-[#236A78] text-white text-center relative overflow-hidden">
              {todayFortune.wishTopic && (
                <div className="mb-3">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-white/12 border border-white/20 text-xs font-semibold text-[#FFF7DA] max-w-full">
                    <span className="truncate">
                      🙏 Cầu về: <b>{todayFortune.wishTopic}</b>
                    </span>
                  </span>
                </div>
              )}

              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F4D03F] text-[#102848] text-xs font-extrabold uppercase tracking-wider shadow-sm">
                <Sparkles className="w-3.5 h-3.5" />
                Quẻ số #{todayFortune.hexagramNumber} • {todayFortune.luckTier}
              </div>

              <h3 className="text-2xl sm:text-3xl font-extrabold mt-3 text-[#FFFDF5]">
                {todayFortune.hexagramName}
              </h3>

              {todayFortune.castTimeSign && (
                <p className="text-[11px] text-white/75 mt-1 font-semibold">
                  Ứng thời khắc đổ đũa: {todayFortune.castTimeSign}
                </p>
              )}

              {/* Tượng 6 chiếc đũa tre vừa đổ ra (nếu có) */}
              {todayFortune.chopsticks && todayFortune.chopsticks.length === 6 && (
                <div className="mt-5 max-w-lg mx-auto rounded-2xl bg-black/25 backdrop-blur-xs border border-white/15 p-3.5 space-y-2 text-left">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#F4D03F] text-center mb-1">
                    🥢 Tượng 6 chiếc đũa âm dương bạn đã đổ ra hôm nay
                  </div>
                  {todayFortune.chopsticks.map((side, idx) => (
                    <ChopstickBar
                      key={idx}
                      side={side}
                      index={idx}
                      compact
                    />
                  ))}
                </div>
              )}

              {todayFortune.poem && (
                <div className="mt-5 max-w-md mx-auto rounded-2xl bg-white/10 backdrop-blur-md border border-[#F4D03F]/40 px-5 py-4">
                  <p className="text-xs sm:text-sm italic leading-relaxed whitespace-pre-line text-[#FFF6D6] font-medium">
                    {todayFortune.poem}
                  </p>
                </div>
              )}

              {/* 3 Chỉ số may mắn & Giờ đẹp */}
              <div className="mt-5 grid grid-cols-3 gap-2.5 max-w-xl mx-auto">
                <div className="rounded-2xl bg-black/20 border border-white/15 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/65 font-bold">
                    Độ cát tường
                  </div>
                  <div className="text-lg sm:text-xl font-extrabold text-[#F4D03F] mt-0.5 flex items-center justify-center gap-1">
                    <Flame className="w-4 h-4" />
                    {todayFortune.luckyScore}%
                  </div>
                </div>
                <div className="rounded-2xl bg-black/20 border border-white/15 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/65 font-bold">
                    Giờ đẹp hành sự
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-[#8AF3F7] mt-1 flex items-center justify-center gap-1">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{todayFortune.goldenHour}</span>
                  </div>
                </div>
                <div className="rounded-2xl bg-black/20 border border-white/15 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/65 font-bold">
                    Sắc màu trợ vận
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-white mt-1 flex items-center justify-center gap-1">
                    <Palette className="w-3.5 h-3.5 text-[#F4D03F] shrink-0" />
                    <span className="truncate">{todayFortune.luckyColor}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Chi tiết luận giải trực diện */}
            <div className="p-5 sm:p-7 space-y-4">
              {/* Lời giải trực tiếp cho điều người dùng vừa nhập */}
              {todayFortune.wishReading && (
                <div className="rounded-2xl bg-gradient-to-br from-[#FFFDF5] to-[#FFF6DE] border border-[#E7C97A] p-4 sm:p-5 space-y-1.5 shadow-2xs">
                  <div className="text-xs font-extrabold text-[#8E241F] uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#C88A1E]" />
                    <span>Lời giải trực tiếp cho điều bạn cầu</span>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-[#2B160E] leading-relaxed">
                    {todayFortune.wishReading}
                  </p>
                </div>
              )}

              {todayFortune.researchInsight && (
                <div className="rounded-2xl bg-[#F4FAFA] border border-[#CBE8EA] p-4 space-y-1">
                  <div className="text-xs font-extrabold text-[#0E7490] uppercase tracking-wider">
                    Căn cứ tượng đũa & thời khắc lập quẻ
                  </div>
                  <p className="text-xs sm:text-sm text-[#102848]/85 leading-relaxed">
                    {todayFortune.researchInsight}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[#DFF0F1] p-4 space-y-1.5">
                  <div className="text-xs font-extrabold text-[#102848] flex items-center gap-1.5">
                    <Briefcase className="w-4 h-4 text-[#4DC0C4]" />
                    Công việc & Mục tiêu hôm nay
                  </div>
                  <p className="text-xs sm:text-sm text-[#102848]/80 leading-relaxed">
                    {todayFortune.workFortune}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#DFF0F1] p-4 space-y-1.5">
                  <div className="text-xs font-extrabold text-[#102848] flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-amber-500" />
                    Nhân duyên & Sức khỏe
                  </div>
                  <p className="text-xs sm:text-sm text-[#102848]/80 leading-relaxed">
                    {todayFortune.connectionFortune}
                  </p>
                </div>
              </div>

              {/* Hành động nhỏ kích hoạt may mắn */}
              <div className="rounded-2xl bg-[#F4FBFB] border border-[#CBE8EA] p-4 flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#4DC0C4] text-white flex items-center justify-center shrink-0">
                  <Zap className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0E7490]">
                    Mẹo nhỏ đón lộc hôm nay (2 phút)
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-[#102848] mt-0.5">
                    {todayFortune.microAction}
                  </p>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#102848]/55 border-t border-[#EFF8F8]">
                <span>
                  Mỗi ngày chỉ đổ đũa 1 quẻ duy nhất • Lượt mới mở sau{" "}
                  <b>00:00</b> ({countdown})
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab("seer")}
                  className="font-extrabold text-[#8E241F] hover:underline cursor-pointer"
                >
                  Muốn hỏi sâu thêm? Ghé hỏi Thầy Huyền Cơ →
                </button>
              </div>
            </div>
          </div>

          {/* Nhật ký các quẻ đã gieo gần đây */}
          {history.length > 1 && (
            <div className="bg-white rounded-3xl border border-[#DFF0F1] p-5 shadow-xs space-y-3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#102848]/70 flex items-center gap-1.5">
                <History className="w-4 h-4 text-[#4DC0C4]" />
                Lịch sử các quẻ gần đây của bạn
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {history.slice(1).map((item) => (
                  <div
                    key={item.date}
                    className="p-3 rounded-2xl bg-[#F9FDFD] border border-[#DFF0F1] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-[#102848] truncate">
                        {item.fortune.hexagramName}
                      </div>
                      <div className="text-[11px] text-[#102848]/55 truncate">
                        {item.date}
                        {item.fortune.wishTopic
                          ? ` • ${item.fortune.wishTopic}`
                          : ` • Cát tường ${item.fortune.luckyScore}%`}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#FFF8DB] text-amber-800 text-[10px] font-extrabold shrink-0">
                      {item.fortune.luckTier}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ==================== MÀN NHẬP MONG CẦU & ĐỔ ĐŨA GIEO QUẺ NGAY ==================== */
        <form
          onSubmit={handleCastChopsticks}
          className="bg-white rounded-3xl border border-[#E7DAC5] shadow-sm overflow-hidden"
        >
          {/* Phần 1: Nhập điều muốn gieo quẻ */}
          <div className="p-5 sm:p-7 border-b border-[#EFE5D5] bg-gradient-to-b from-white to-[#FDFAF4] space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="daily-wish-input"
                className="text-sm sm:text-base font-extrabold text-[#102848] flex items-center gap-2"
              >
                <span>🙏 Hôm nay bạn muốn gieo quẻ về điều gì?</span>
              </label>
              <span className="text-[11px] font-bold text-[#8E241F] bg-[#FFF4DC] border border-[#E8C982] px-2.5 py-0.5 rounded-full">
                1 lượt đổ đũa / ngày
              </span>
            </div>

            <input
              ref={inputRef}
              id="daily-wish-input"
              type="text"
              value={wishInput}
              disabled={castPhase !== "idle"}
              onChange={(e) => {
                setWishInput(e.target.value);
                if (wishError && e.target.value.trim()) setWishError(false);
              }}
              placeholder="Nhập điều bạn đang mong cầu (VD: Dự án hôm nay, chốt hợp đồng, tài lộc, tình cảm, sức khỏe...)"
              className={`w-full px-4 py-3 rounded-2xl bg-white border-2 text-sm font-medium text-[#102848] placeholder:text-[#102848]/40 focus:outline-none transition disabled:opacity-60 ${
                wishError
                  ? "border-rose-400 ring-2 ring-rose-100"
                  : "border-[#DCECEE] focus:border-[#4DC0C4]"
              }`}
            />

            {/* Gợi ý chọn nhanh 1 chạm */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#102848]/55">
                Hoặc chạm chọn nhanh chủ đề gợi ý:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {WISH_SUGGESTIONS.map((s) => {
                  const selected = wishInput === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={castPhase !== "idle"}
                      onClick={() => {
                        setWishInput(s);
                        setWishError(false);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                        selected
                          ? "bg-[#102848] text-white border-[#102848]"
                          : "bg-[#F6FBFB] hover:bg-[#E6F7F8] text-[#102848]/80 border-[#DFF0F1]"
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Phần 2: Chiếu lụa & Ống đũa tre cổ truyền */}
          <div className="p-6 sm:p-8 bg-gradient-to-b from-[#FBF6EC] to-[#F4EAD6] text-center space-y-5">
            <div className="max-w-xl mx-auto rounded-3xl bg-[#FFFDF8] border-2 border-[#DEC69B] p-5 sm:p-6 shadow-inner space-y-4">
              <BambooChopstickCylinder phase={castPhase} />

              {castPhase === "pouring" && previewSticks.length === 6 ? (
                <div className="space-y-2 pt-1 text-left max-w-md mx-auto">
                  <p className="text-xs font-extrabold text-[#8E241F] text-center mb-2">
                    ✨ Sáu chiếc đũa tre đang xòa ra chiếu — đang đối chiếu 64
                    quẻ Kinh Dịch...
                  </p>
                  {previewSticks.map((side, idx) => (
                    <ChopstickBar
                      key={idx}
                      side={side}
                      index={idx}
                      animated
                    />
                  ))}
                </div>
              ) : (
                <div className="space-y-1 max-w-md mx-auto">
                  <h3 className="text-base sm:text-lg font-extrabold text-[#2B160E]">
                    {castPhase === "shaking"
                      ? "Đang xóc đều 6 chiếc đũa tre trong ống..."
                      : "Thành tâm nghĩ về điều vừa nhập rồi đổ đũa"}
                  </h3>
                  <p className="text-xs text-[#5C3A21]/80 leading-relaxed">
                    Hệ thống dựa trên <b>tượng Âm/Dương của 6 chiếc đũa đổ ra</b>{" "}
                    kết hợp <b>thời khắc Can Chi hiện tại</b> &{" "}
                    <b>điều bạn vừa nhập</b> để luận quẻ ngay lập tức.
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-center">
              <button
                type="submit"
                disabled={castPhase !== "idle"}
                className="btn-water-shimmer h-11 px-6 rounded-full bg-gradient-to-r from-[#8E241F] via-[#B43B2B] to-[#C87D28] hover:brightness-105 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-[#8E241F]/25 inline-flex items-center gap-2 transition transform active:scale-95 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4 text-[#FFF1B8]" />
                <span>
                  {castPhase === "shaking"
                    ? "Đang xóc ống đũa..."
                    : castPhase === "pouring"
                    ? "Đang luận giải tượng đũa..."
                    : "🥢 Xóc & Đổ Đũa Gieo Quẻ Ngay"}
                </span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
