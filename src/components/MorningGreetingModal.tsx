"use client";

import React, { useEffect, useMemo, useState } from "react";
import confetti from "canvas-confetti";
import { useApp } from "@/context/AppContext";
import { getVietnamDateKey } from "@/lib/sudoku";
import {
  CheckCircle2,
  Compass,
  Flame,
  Rocket,
  Sparkles,
  Sun,
  Target,
  Users,
  X,
} from "lucide-react";

const DAILY_BOOST_QUOTES = [
  {
    quote:
      "Một sản phẩm xuất sắc không đến từ sự vội vã, mà đến từ sự tập trung trọn vẹn vào từng khung hình nhỏ nhất hôm nay.",
    author: "Cảm hứng Sáng tạo An Viet Media",
  },
  {
    quote:
      "Hoàn thành dứt điểm 1 việc quan trọng trước buổi trưa sẽ tạo đà hứng khởi gấp đôi cho cả ngày còn lại!",
    author: "Nguyên tắc Deep Work",
  },
  {
    quote:
      "Năng lượng tích cực có tính lan tỏa — một lời chào vui vẻ đầu ngày sẽ mở ra những ý tưởng ăn ý bất ngờ cùng đồng đội.",
    author: "Văn hóa Đồng đội",
  },
  {
    quote:
      "Đừng đợi cảm hứng tới mới bắt tay làm; chính khoảnh khắc bạn bắt đầu làm sẽ đánh thức nguồn cảm hứng mạnh mẽ nhất.",
    author: "Tâm lý học Dòng chảy (Flow)",
  },
  {
    quote:
      "Mỗi ngày tiến bộ thêm 1% trong kỹ năng và sự chỉn chu, cuối năm nhìn lại bạn đã ở một tầm cao hoàn toàn mới.",
    author: "Hiệu ứng Lãi kép Năng suất",
  },
  {
    quote:
      "Giữ tâm thế nhẹ nhàng nhưng mục tiêu sắc bén — việc khó đến mấy chia nhỏ ra cũng sẽ về đích gọn gàng!",
    author: "Nhịp điệu Hiệu suất cao",
  },
];

const FOCUS_INTENTIONS = [
  {
    id: "deep_work",
    label: "Chốt gọn 1 đầu việc quan trọng nhất",
    icon: Target,
  },
  {
    id: "creative",
    label: "Bùng nổ ý tưởng & chất lượng sản phẩm",
    icon: Sparkles,
  },
  {
    id: "teamwork",
    label: "Phối hợp ăn ý, truyền lửa cùng đồng đội",
    icon: Users,
  },
  {
    id: "speed",
    label: "Tăng tốc xử lý gọn danh sách việc tồn",
    icon: Flame,
  },
];

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return "Chào buổi sáng rực rỡ";
  if (hour < 14) return "Chào buổi trưa tràn năng lượng";
  if (hour < 18) return "Chào buổi chiều bứt phá";
  return "Chào buổi tối ấm áp";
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
  const [selectedFocus, setSelectedFocus] = useState<string>("deep_work");

  const todayKey = useMemo(() => getVietnamDateKey(), []);

  useEffect(() => {
    if (!currentUser?.id) return;
    try {
      const storageKey = `avm_morning_greeting_${currentUser.id}_${todayKey}`;
      const seen = localStorage.getItem(storageKey);
      if (!seen) {
        // Mở mượt sau khi vào giao diện 450ms
        const timer = setTimeout(() => setAutoOpen(true), 450);
        return () => clearTimeout(timer);
      }
      const savedFocus = localStorage.getItem(
        `avm_daily_focus_${currentUser.id}_${todayKey}`
      );
      if (savedFocus) setSelectedFocus(savedFocus);
    } catch {
      // Ignore storage error
    }
  }, [currentUser?.id, todayKey]);

  const isOpen = forceOpen || autoOpen;
  if (!currentUser || !isOpen) return null;

  const quoteItem = (() => {
    const seed = todayKey
      .split("")
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return DAILY_BOOST_QUOTES[seed % DAILY_BOOST_QUOTES.length];
  })();

  function markSeenAndClose() {
    if (currentUser?.id) {
      try {
        localStorage.setItem(
          `avm_morning_greeting_${currentUser.id}_${todayKey}`,
          "1"
        );
        localStorage.setItem(
          `avm_daily_focus_${currentUser.id}_${todayKey}`,
          selectedFocus
        );
      } catch {
        // Ignore
      }
    }
    setAutoOpen(false);
    onCloseForce?.();
  }

  function handleStartProductiveDay() {
    try {
      confetti({
        particleCount: 45,
        spread: 60,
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
      className="fixed inset-0 z-50 bg-[#0B1E36]/65 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
      onClick={markSeenAndClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg bg-white rounded-[32px] shadow-[0_28px_80px_rgba(16,40,72,0.45)] border border-[#DFF0F1] overflow-hidden"
      >
        {/* Nút đóng góc phải */}
        <button
          type="button"
          onClick={markSeenAndClose}
          title="Đóng"
          className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-black/20 hover:bg-black/35 text-white flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Phần Nghệ Thuật Bình Minh Ngày Mới */}
        <div className="relative px-6 pt-8 pb-7 bg-gradient-to-br from-[#0F294A] via-[#1B5C72] to-[#F2994A] text-white text-center overflow-hidden">
          {/* Vầng hào quang mặt trời xoay dịu */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-56 h-56 rounded-full bg-[#F4D03F]/25 blur-2xl"
          />

          <div className="relative z-10 flex flex-col items-center">
            <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-[#FFF3B0] via-[#F4D03F] to-[#F2994A] flex items-center justify-center shadow-[0_0_35px_rgba(244,208,63,0.65)] mb-3.5">
              <Sun className="w-8 h-8 text-[#102848] animate-sun-spin" />
            </div>

            <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[11px] font-bold tracking-wide text-[#FFF7D6]">
              {getFormattedVietnameseDate()}
            </span>

            <h2 className="text-2xl sm:text-3xl font-extrabold mt-3 leading-tight">
              {getTimeGreeting()}, {firstName}!
            </h2>
            <p className="text-xs sm:text-sm text-white/85 mt-1">
              Chúc bạn một ngày làm việc hứng khởi, sáng tạo và bứt phá hiệu suất
            </p>
          </div>
        </div>

        {/* Nội dung Truyền Động Lực & Chọn Tâm Thế Hôm Nay */}
        <div className="p-6 space-y-5">
          {/* Quote truyền lửa */}
          <div className="rounded-2xl bg-gradient-to-br from-[#F4FAFA] to-[#E6F7F8]/70 border border-[#CBE8EA] p-4 text-center">
            <p className="text-xs sm:text-sm font-bold text-[#102848] leading-relaxed italic">
              “{quoteItem.quote}”
            </p>
            <span className="block text-[11px] font-semibold text-[#36A6AA] mt-1.5">
              — {quoteItem.author}
            </span>
          </div>

          {/* Chọn mục tiêu trọng tâm kích hoạt năng suất */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-[#102848] flex items-center justify-between">
              <span>🎯 Chọn tâm thế năng suất hôm nay của bạn:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {FOCUS_INTENTIONS.map((item) => {
                const Icon = item.icon;
                const active = selectedFocus === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedFocus(item.id)}
                    className={`p-3 rounded-2xl border text-left transition flex items-center gap-2.5 cursor-pointer ${
                      active
                        ? "bg-[#E6F7F8] border-[#4DC0C4] text-[#102848] ring-1 ring-[#4DC0C4] shadow-2xs"
                        : "bg-[#F9FDFD] border-[#DFF0F1] text-[#102848]/75 hover:border-[#4DC0C4]"
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        active
                          ? "bg-[#4DC0C4] text-white"
                          : "bg-white border border-[#DFF0F1] text-[#4DC0C4]"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-bold leading-snug flex-1">
                      {item.label}
                    </span>
                    {active && (
                      <CheckCircle2 className="w-4 h-4 text-[#0E7490] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2 Nút hành động: Bắt đầu ngày mới & Gieo quẻ */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleStartProductiveDay}
              className="btn-water-shimmer sm:col-span-7 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-[#4DC0C4] to-[#29969D] hover:brightness-105 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-[#4DC0C4]/30 transition cursor-pointer"
            >
              <Rocket className="w-4 h-4" />
              <span>Bắt đầu ngày mới năng suất!</span>
            </button>

            <button
              type="button"
              onClick={handleGoToOracle}
              className="sm:col-span-5 inline-flex items-center justify-center gap-1.5 py-3.5 px-4 rounded-2xl bg-[#102848] hover:bg-[#1B3F6E] text-white text-xs sm:text-sm font-extrabold shadow-sm transition cursor-pointer"
            >
              <Compass className="w-4 h-4 text-[#F4D03F]" />
              <span>Bói quẻ hôm nay</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
