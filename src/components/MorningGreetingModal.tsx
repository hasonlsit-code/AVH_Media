"use client";

import React, { useEffect, useMemo, useState } from "react";
import confetti from "canvas-confetti";
import { useApp } from "@/context/AppContext";
import { NoelSnowCap } from "@/components/NoelDecorations";
import { getVietnamDateKey } from "@/lib/sudoku";
import {
  Compass,
  Droplets,
  HeartPulse,
  Sparkles,
  Sun,
  Utensils,
  X,
} from "lucide-react";

const DAILY_HEALTH_REMINDERS = [
  {
    quote:
      "Dù công việc bận rộn đến mấy cũng đừng bỏ bữa sáng hay ăn trưa qua loa nhé — nhớ ăn uống đúng giờ, đủ chất và uống đủ nước ấm để cơ thể luôn khỏe khoắn suốt cả ngày!",
    author: "Góc Chăm Sóc Sức Khỏe An Viet",
  },
  {
    quote:
      "Một chiếc bụng ấm mới nuôi dưỡng được tinh thần minh mẫn! Đừng mải chạy việc mà quên ăn uống đàng hoàng, bổ sung trái cây và nghỉ mắt nhẹ nhàng giữa giờ bạn nhé.",
    author: "Nhắn Nhủ Yêu Thương Đầu Ngày",
  },
  {
    quote:
      "Công việc quan trọng thật đấy, nhưng sức khỏe của bạn luôn quý giá hơn nhiều. Hôm nay nhớ ăn đúng bữa, hạn chế uống cà phê khi bụng đói và giữ cơ thể thật dẻo dai nhé!",
    author: "Góc Chăm Sóc Sức Khỏe An Viet",
  },
  {
    quote:
      "Chăm chút từng đầu việc cũng đừng quên chăm sóc chính mình: ăn sáng đầy đủ, ăn trưa đúng giờ, uống từng ngụm nước ấm và vươn vai thư giãn vai gáy sau mỗi giờ ngồi máy nhé!",
    author: "Nhịp Sống Khỏe An Viet Media",
  },
  {
    quote:
      "Năng lượng bền bỉ nhất luôn bắt đầu từ một cơ thể được chăm sóc tốt — hôm nay nhớ ăn uống đủ dinh dưỡng, đừng để bụng đói làm việc quá sức bạn nhé!",
    author: "Góc Chăm Sóc Sức Khỏe An Viet",
  },
];

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return "Chào buổi sáng rực rỡ";
  if (hour < 14) return "Chào buổi trưa ấm áp";
  if (hour < 18) return "Chào buổi chiều dịu nắng";
  return "Chào buổi tối bình yên";
}

function getFormattedVietnameseDate(): string {
  const now = new Date();
  const days = [
    "Chủ Nhật",
    "Thứ Hai",
    "Thứ Ba",
    "Thứ Tư",
    "Thứ Năm",
    "Thứ Sáu",
    "Thứ Bảy",
  ];
  const d = String(now.getDate()).padStart(2, "0");
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const y = now.getFullYear();
  return `${days[now.getDay()]}, ngày ${d}/${m}/${y}`;
}

export function MorningGreetingModal({
  forceOpen = false,
  onCloseForce,
}: {
  forceOpen?: boolean;
  onCloseForce?: () => void;
}) {
  const { currentUser, setActiveTab } = useApp();
  const [autoOpen, setAutoOpen] = useState(false);

  const todayKey = useMemo(() => getVietnamDateKey(), []);

  useEffect(() => {
    if (!currentUser?.id) return;
    try {
      const storageKey = `avm_morning_greeting_${currentUser.id}_${todayKey}`;
      const seen = localStorage.getItem(storageKey);
      if (!seen) {
        const timer = setTimeout(() => setAutoOpen(true), 420);
        return () => clearTimeout(timer);
      }
    } catch {
      // Ignore storage error
    }
  }, [currentUser?.id, todayKey]);

  const isOpen = forceOpen || autoOpen;
  if (!currentUser || !isOpen) return null;

  const healthItem = (() => {
    const seed = todayKey
      .split("")
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return DAILY_HEALTH_REMINDERS[seed % DAILY_HEALTH_REMINDERS.length];
  })();

  function markSeenAndClose() {
    if (currentUser?.id) {
      try {
        localStorage.setItem(
          `avm_morning_greeting_${currentUser.id}_${todayKey}`,
          "1"
        );
      } catch {
        // Ignore
      }
    }
    setAutoOpen(false);
    onCloseForce?.();
  }

  function handleStartDay() {
    try {
      confetti({
        particleCount: 36,
        spread: 55,
        origin: { y: 0.65 },
        colors: ["#4DC0C4", "#F4D03F", "#102848"],
      });
    } catch {
      // Ignore
    }
    markSeenAndClose();
  }

  function handleGoToOracle() {
    markSeenAndClose();
    setActiveTab("oracle");
  }

  const firstName =
    currentUser.fullName.trim().split(/\s+/).slice(-1)[0] ||
    currentUser.fullName;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A1B30]/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
      onClick={markSeenAndClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[420px] bg-white rounded-[28px] shadow-[0_26px_70px_-10px_rgba(16,40,72,0.45)] border border-white/80 overflow-hidden animate-[popIn_220ms_cubic-bezier(0.16,1,0.3,1)]"
      >
        {/* Nút đóng tinh gọn */}
        <button
          type="button"
          onClick={markSeenAndClose}
          title="Đóng"
          className="absolute top-3.5 right-3.5 z-20 w-7 h-7 rounded-full bg-white/15 hover:bg-white/30 backdrop-blur-md text-white flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        {/* Bầu trời mùa Giáng Sinh ấm áp & lớp tuyết đọng trên đỉnh thẻ */}
        <div className="relative px-6 pt-8 pb-10 bg-gradient-to-br from-[#10294A] via-[#1B5C6E] to-[#991B24] text-white text-center overflow-hidden">
          <NoelSnowCap variant="darkGlass" icicles />
          {/* Hào quang nắng sớm phân lớp */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-14 left-1/2 -translate-x-1/2 w-52 h-52 rounded-full bg-[#FFE694]/30 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 -right-8 w-36 h-36 rounded-full bg-[#F4D03F]/25 blur-xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-6 left-8 w-1.5 h-1.5 rounded-full bg-white/60"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-12 right-12 w-1 h-1 rounded-full bg-[#FFF3B0]/80"
          />

          <div className="relative z-10 flex flex-col items-center">
            {/* Mặt trời phát sáng 2 lớp */}
            <div className="relative mb-3 flex items-center justify-center">
              <span className="absolute w-16 h-16 rounded-full bg-[#F4D03F]/25 animate-pulse" />
              <div className="relative w-13 h-13 rounded-full bg-gradient-to-br from-[#FFF8C9] via-[#F4D03F] to-[#F0933E] flex items-center justify-center shadow-[0_0_28px_rgba(244,208,63,0.6)] ring-2 ring-white/35">
                <Sun className="w-6 h-6 text-[#102848] animate-sun-spin" />
              </div>
            </div>

            <span className="px-3 py-0.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[10.5px] font-bold tracking-wide text-[#FFF9DF]">
              {getFormattedVietnameseDate()}
            </span>

            <h2 className="text-xl sm:text-[23px] font-extrabold mt-2.5 leading-snug tracking-tight drop-shadow-2xs">
              {getTimeGreeting()}, {firstName}!
            </h2>
            <p className="text-xs text-white/85 mt-1 max-w-[300px] leading-relaxed">
              Chúc bạn một ngày làm việc thật êm xuôi, nhiều cảm hứng và tràn
              đầy sinh lực
            </p>
          </div>

          {/* Sóng mây bo cong nối mượt xuống thân thẻ */}
          <svg
            viewBox="0 0 420 34"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute bottom-0 inset-x-0 w-full h-6 text-white fill-current pointer-events-none"
          >
            <path d="M0,18 C95,38 190,-4 295,18 C350,29 390,22 420,12 L420,34 L0,34 Z" />
          </svg>
        </div>

        {/* Thân thẻ: Lời nhắc nhở ăn uống & sức khỏe + Nút bấm nhỏ gọn */}
        <div className="px-5 pt-2 pb-5 space-y-4 bg-white">
          <div className="relative rounded-2xl bg-gradient-to-br from-[#F4FBFB] via-[#FAFEFD] to-[#FFF9EC] border border-[#D8EEF0] p-4 shadow-2xs">
            <div className="flex items-center justify-center gap-1.5 mb-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E6F7F8] text-[#0E7490] text-[10px] font-extrabold uppercase tracking-wider">
                <HeartPulse className="w-3 h-3 text-rose-500" />
                Nhắc nhở sức khỏe mỗi ngày
              </span>
            </div>

            <p className="text-xs sm:text-[13px] font-semibold text-[#102848]/90 leading-relaxed text-center">
              “{healthItem.quote}”
            </p>

            {/* 3 chip nhỏ xinh nhắc ăn uống - uống nước - giữ sức khỏe */}
            <div className="mt-3 pt-2.5 border-t border-[#E6F3F4] flex flex-wrap items-center justify-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#E2F1F2] text-[10px] font-bold text-[#102848]/75">
                <Utensils className="w-2.5 h-2.5 text-amber-500" />
                Ăn đúng bữa
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#E2F1F2] text-[10px] font-bold text-[#102848]/75">
                <Droplets className="w-2.5 h-2.5 text-[#36A6AA]" />
                Uống đủ nước ấm
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#E2F1F2] text-[10px] font-bold text-[#102848]/75">
                🌿 Nghỉ mắt giữa giờ
              </span>
            </div>
          </div>

          {/* Hai nút hành động nhỏ gọn, thanh lịch trên cùng 1 hàng */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-0.5">
            <button
              type="button"
              onClick={handleStartDay}
              className="btn-water-shimmer h-9 px-4 rounded-full bg-gradient-to-r from-[#1A8D95] to-[#3DC0C5] hover:brightness-105 text-white text-xs font-bold shadow-sm shadow-[#3DC0C5]/30 inline-flex items-center gap-1.5 transition transform active:scale-95 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FFF4B8]" />
              <span>Bắt đầu ngày mới</span>
            </button>

            <button
              type="button"
              onClick={handleGoToOracle}
              className="h-9 px-4 rounded-full bg-[#102848] hover:bg-[#193B68] text-white text-xs font-bold shadow-2xs inline-flex items-center gap-1.5 transition transform active:scale-95 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-[#F4D03F]" />
              <span>Gieo quẻ hôm nay</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
