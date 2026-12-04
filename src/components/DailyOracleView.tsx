"use client";

import React, { useCallback, useEffect, useState } from "react";
import confetti from "canvas-confetti";
import { useApp } from "@/context/AppContext";
import { useUi } from "@/components/ui/Dialogs";
import { DailyFortune, OracleProfile, OracleQuestion } from "@/types";
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Briefcase,
  CheckCircle2,
  Clock,
  Compass,
  Flame,
  History,
  Palette,
  RefreshCw,
  ScrollText,
  Sparkles,
  Sun,
  UserCheck,
  Users,
  Zap,
} from "lucide-react";

const CHRONOTYPE_OPTIONS = [
  "🌅 Sáng sớm minh mẫn (Chim sơn ca)",
  "☀️ Ban ngày ổn định, đều nhịp",
  "🌇 Chiều muộn bùng nổ năng lượng",
  "🌙 Đêm khuya thăng hoa sáng tạo (Cú đêm)",
];

const WORK_STYLE_OPTIONS = [
  "🎨 Sáng tạo bay bổng & giàu cảm hứng",
  "📐 Logic, kế hoạch & chỉn chu chi tiết",
  "🤝 Kết nối con người & truyền năng lượng",
  "⚡ Tốc độ, quyết đoán & thực chiến",
];

const PRIORITY_OPTIONS = [
  "🚀 Bứt phá kỹ năng & sự nghiệp",
  "💎 Tài lộc, dự án lớn & cơ hội mới",
  "🌿 Cân bằng tinh thần & sức khỏe bền bỉ",
  "💛 Gắn kết đồng đội & các mối quan hệ",
];

const TRAIT_OPTIONS = [
  "🧘 Hướng nội sâu sắc — quan sát tinh tế",
  "🌟 Hướng ngoại nhiệt huyết — lan tỏa niềm vui",
  "⚖️ Linh hoạt cân bằng (Ambivert)",
];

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

export function DailyOracleView({
  onOpenMorningPopup,
}: {
  onOpenMorningPopup?: () => void;
}) {
  const { currentUser, setActiveTab } = useApp();
  const { toast } = useUi();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<OracleProfile | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);

  // State form hồ sơ 1 lần
  const [chronotype, setChronotype] = useState(CHRONOTYPE_OPTIONS[0]);
  const [workStyle, setWorkStyle] = useState(WORK_STYLE_OPTIONS[0]);
  const [corePriority, setCorePriority] = useState(PRIORITY_OPTIONS[0]);
  const [energyTrait, setEnergyTrait] = useState(TRAIT_OPTIONS[2]);
  const [savingProfile, setSavingProfile] = useState(false);

  // State câu hỏi dẫn dắt trong ngày & kết quả quẻ
  const [questions, setQuestions] = useState<OracleQuestion[]>([]);
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>(
    {}
  );
  const [casting, setCasting] = useState(false);
  const [todayFortune, setTodayFortune] = useState<DailyFortune | null>(null);
  const [history, setHistory] = useState<
    Array<{ date: string; fortune: DailyFortune }>
  >([]);
  const [countdown, setCountdown] = useState(getCountdownToVnMidnight());

  const loadOracleData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/oracle", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.profile) {
        setProfile(data.profile);
        setChronotype(data.profile.chronotype || CHRONOTYPE_OPTIONS[0]);
        setWorkStyle(data.profile.workStyle || WORK_STYLE_OPTIONS[0]);
        setCorePriority(data.profile.corePriority || PRIORITY_OPTIONS[0]);
        setEnergyTrait(data.profile.energyTrait || TRAIT_OPTIONS[2]);
      }
      setQuestions(data.todayQuestions || []);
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

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/oracle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_profile",
          chronotype,
          workStyle,
          corePriority,
          energyTrait,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Không thể lưu hồ sơ năng lượng.", "error");
        return;
      }
      setProfile(data.profile);
      if (data.todayQuestions?.length) {
        setQuestions(data.todayQuestions);
      }
      setEditingProfile(false);
      setStepIdx(0);
      toast(
        "Đã lưu hồ sơ bản sắc! Hệ thống đã ghi nhớ cho tất cả các ngày sau.",
        "success"
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleCastFortune() {
    if (casting || questions.length < 3) return;
    const answersPayload = questions.map((q, idx) => ({
      question: q.question,
      answer: selectedAnswers[idx] || "",
    }));
    if (answersPayload.some((a) => !a.answer)) {
      toast("Vui lòng chọn câu trả lời cho cả 3 câu hỏi dẫn dắt.", "error");
      return;
    }

    setCasting(true);
    try {
      // Giữ nhịp lắc ống xăm tối thiểu 1.2s để tạo nghi thức hồi hộp đẹp mắt
      const [res] = await Promise.all([
        fetch("/api/oracle", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "cast", answers: answersPayload }),
        }),
        new Promise((r) => setTimeout(r, 1250)),
      ]);
      const data = await res.json();
      if (!res.ok) {
        if (data.todayFortune) setTodayFortune(data.todayFortune);
        toast(data.error || "Không thể gieo quẻ lúc này.", "error");
        return;
      }
      setTodayFortune(data.todayFortune);
      try {
        confetti({
          particleCount: 65,
          spread: 70,
          origin: { y: 0.6 },
          colors: ["#F4D03F", "#4DC0C4", "#FF8C42", "#FFFFFF"],
        });
      } catch {
        // Ignore confetti errors
      }
      toast("🔮 Quẻ lành hôm nay của bạn đã ứng hiện!", "success");
      loadOracleData();
    } finally {
      setCasting(false);
    }
  }

  const showProfileSetup = !loading && (!profile || editingProfile);
  const allAnswered =
    questions.length >= 3 &&
    questions.every((_, idx) => Boolean(selectedAnswers[idx]));

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Thanh chuyển đổi nhanh: Bói Quẻ Mỗi Ngày <-> Nói Chuyện Với Thầy Bói */}
      <div className="bg-white rounded-2xl border border-[#DFF0F1] p-1.5 flex items-center gap-1.5 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab("oracle")}
          className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-gradient-to-r from-[#102848] to-[#277D8A] text-white text-xs sm:text-sm font-extrabold shadow-xs cursor-pointer"
        >
          <Compass className="w-4 h-4 text-[#F4D03F]" />
          <span>Bói Quẻ Mỗi Ngày (1 quẻ)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("seer")}
          className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-[#102848]/75 hover:bg-[#F4FAFA] hover:text-[#102848] text-xs sm:text-sm font-extrabold transition cursor-pointer"
        >
          <ScrollText className="w-4 h-4 text-[#B87A28]" />
          <span>Nói Chuyện Với Thầy Bói (&lt;10 câu)</span>
        </button>
      </div>

      {/* Header Banner Bói Quẻ Mỗi Ngày */}
      <div className="bg-gradient-to-r from-[#102848] via-[#194560] to-[#277D8A] text-white rounded-3xl p-5 sm:p-6 shadow-md relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#F4D03F]/15 blur-2xl"
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-[#F4D03F] to-amber-500 text-[#102848] flex items-center justify-center shadow-lg shrink-0">
              <Compass className="w-7 h-7" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#F4D03F]">
                <Sparkles className="w-3.5 h-3.5" />
                Tâm Lý Học Ứng Dụng × Kinh Dịch Hiện Đại
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold mt-0.5">
                Bói Quẻ Mỗi Ngày • {currentUser?.fullName}
              </h2>
              <p className="text-xs text-white/75 mt-0.5">
                Mỗi ngày 1 quẻ duy nhất — dẫn lối năng lượng & cảm hứng làm việc
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenMorningPopup && (
              <button
                type="button"
                onClick={onOpenMorningPopup}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition cursor-pointer"
                title="Mở thiệp chào ngày mới"
              >
                <Sun className="w-4 h-4 text-[#F4D03F]" />
                <span className="hidden sm:inline">Chào ngày mới</span>
              </button>
            )}
            <div className="px-3.5 py-2 rounded-xl bg-black/20 border border-white/15 text-xs font-bold">
              Quẻ mới sau: <span className="text-[#F4D03F]">{countdown}</span>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl border border-[#DFF0F1] p-12 text-center space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-[#E6F7F8] text-[#4DC0C4] flex items-center justify-center mx-auto animate-spin">
            <RefreshCw className="w-6 h-6" />
          </div>
          <p className="text-xs font-bold text-[#102848]/65">
            Đang kết nối thiên cơ & chuẩn bị câu hỏi trong ngày...
          </p>
        </div>
      ) : showProfileSetup ? (
        /* ==================== BƯỚC 0: THU THẬP HỒ SƠ GỐC (CHỈ 1 LẦN DUY NHẤT) ==================== */
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-3xl border border-[#DFF0F1] shadow-sm overflow-hidden"
        >
          <div className="px-6 py-5 bg-[#F6FBFB] border-b border-[#DFF0F1] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#E6F7F8] text-[#0E7490] flex items-center justify-center">
                <UserCheck className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#102848]">
                  Khởi tạo Hồ sơ Bản sắc Năng lượng (Chỉ hỏi 1 lần)
                </h3>
                <p className="text-xs text-[#102848]/60">
                  Hệ thống lưu vào dữ liệu cá nhân để cá nhân hóa các câu hỏi &
                  quẻ hằng ngày cho riêng bạn
                </p>
              </div>
            </div>
            {profile && (
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="text-xs font-bold text-[#102848]/60 hover:text-[#102848] cursor-pointer"
              >
                Hủy sửa
              </button>
            )}
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* 1. Nhịp sinh học */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#102848]">
                  1. Nhịp năng lượng sinh học (Chronotype) của bạn?
                </label>
                <div className="space-y-1.5">
                  {CHRONOTYPE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setChronotype(opt)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-xs font-bold transition cursor-pointer ${
                        chronotype === opt
                          ? "bg-[#E6F7F8] border-[#4DC0C4] text-[#102848] ring-1 ring-[#4DC0C4]"
                          : "bg-[#F9FDFD] border-[#DFF0F1] text-[#102848]/75 hover:border-[#4DC0C4]"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Phong cách làm việc */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#102848]">
                  2. Phong cách làm việc tự nhiên nhất của bạn?
                </label>
                <div className="space-y-1.5">
                  {WORK_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setWorkStyle(opt)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-xs font-bold transition cursor-pointer ${
                        workStyle === opt
                          ? "bg-[#E6F7F8] border-[#4DC0C4] text-[#102848] ring-1 ring-[#4DC0C4]"
                          : "bg-[#F9FDFD] border-[#DFF0F1] text-[#102848]/75 hover:border-[#4DC0C4]"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Ưu tiên giai đoạn này */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#102848]">
                  3. Điều bạn đang ưu tiên hướng tới nhất hiện tại?
                </label>
                <div className="space-y-1.5">
                  {PRIORITY_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setCorePriority(opt)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-xs font-bold transition cursor-pointer ${
                        corePriority === opt
                          ? "bg-[#E6F7F8] border-[#4DC0C4] text-[#102848] ring-1 ring-[#4DC0C4]"
                          : "bg-[#F9FDFD] border-[#DFF0F1] text-[#102848]/75 hover:border-[#4DC0C4]"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. Xu hướng năng lượng */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-[#102848]">
                  4. Tần số giao tiếp & tái tạo năng lượng của bạn?
                </label>
                <div className="space-y-1.5">
                  {TRAIT_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setEnergyTrait(opt)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-xs font-bold transition cursor-pointer ${
                        energyTrait === opt
                          ? "bg-[#E6F7F8] border-[#4DC0C4] text-[#102848] ring-1 ring-[#4DC0C4]"
                          : "bg-[#F9FDFD] border-[#DFF0F1] text-[#102848]/75 hover:border-[#4DC0C4]"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-sm font-extrabold shadow-md cursor-pointer disabled:opacity-50"
              >
                <span>
                  {savingProfile
                    ? "Đang lưu & tạo câu hỏi AI..."
                    : "Lưu hồ sơ & Tiếp tục bói quẻ"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      ) : todayFortune ? (
        /* ==================== KẾT QUẢ LÁ QUẺ ĐỘC BẢN TRONG NGÀY ==================== */
        <div className="space-y-5">
          <div className="bg-white rounded-3xl border-2 border-[#F4D03F]/70 shadow-lg overflow-hidden">
            {/* Đầu thẻ quẻ Hoàng Kim - Xanh Navy */}
            <div className="p-6 sm:p-8 bg-gradient-to-br from-[#102848] via-[#183E59] to-[#236A78] text-white text-center relative overflow-hidden">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#F4D03F] text-[#102848] text-xs font-extrabold uppercase tracking-wider shadow-sm">
                <Sparkles className="w-3.5 h-3.5" />
                Quẻ số #{todayFortune.hexagramNumber} • {todayFortune.luckTier}
              </div>

              <h3 className="text-2xl sm:text-3xl font-extrabold mt-3 text-[#FFFDF5]">
                {todayFortune.hexagramName}
              </h3>

              {todayFortune.poem && (
                <div className="mt-5 max-w-md mx-auto rounded-2xl bg-white/10 backdrop-blur-md border border-[#F4D03F]/40 px-5 py-4">
                  <p className="text-xs sm:text-sm italic leading-relaxed whitespace-pre-line text-[#FFF6D6] font-medium">
                    {todayFortune.poem}
                  </p>
                </div>
              )}

              {/* 3 Chỉ số may mắn & Giờ vàng */}
              <div className="mt-5 grid grid-cols-3 gap-2.5 max-w-xl mx-auto">
                <div className="rounded-2xl bg-black/20 border border-white/15 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/65 font-bold">
                    Chỉ số vượng khí
                  </div>
                  <div className="text-lg sm:text-xl font-extrabold text-[#F4D03F] mt-0.5 flex items-center justify-center gap-1">
                    <Flame className="w-4 h-4" />
                    {todayFortune.luckyScore}%
                  </div>
                </div>
                <div className="rounded-2xl bg-black/20 border border-white/15 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/65 font-bold">
                    Giờ vàng năng suất
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-[#8AF3F7] mt-1 flex items-center justify-center gap-1">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{todayFortune.goldenHour}</span>
                  </div>
                </div>
                <div className="rounded-2xl bg-black/20 border border-white/15 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-white/65 font-bold">
                    Sắc màu hợp mệnh
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-white mt-1 flex items-center justify-center gap-1">
                    <Palette className="w-3.5 h-3.5 text-[#F4D03F] shrink-0" />
                    <span className="truncate">{todayFortune.luckyColor}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Chi tiết luận giải */}
            <div className="p-5 sm:p-7 space-y-4">
              {todayFortune.researchInsight && (
                <div className="rounded-2xl bg-[#F4FAFA] border border-[#CBE8EA] p-4 flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-[#E6F7F8] text-[#0E7490] flex items-center justify-center shrink-0 mt-0.5">
                    <Brain className="w-5 h-5" />
                  </span>
                  <div>
                    <div className="text-xs font-extrabold text-[#0E7490] uppercase tracking-wider">
                      Góc nhìn Tâm lý học & Nhịp sinh học hôm nay
                    </div>
                    <p className="text-xs sm:text-sm text-[#102848]/85 mt-1 leading-relaxed">
                      {todayFortune.researchInsight}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[#DFF0F1] p-4 space-y-1.5">
                  <div className="text-xs font-extrabold text-[#102848] flex items-center gap-1.5">
                    <Briefcase className="w-4 h-4 text-[#4DC0C4]" />
                    Công việc & Sáng tạo
                  </div>
                  <p className="text-xs sm:text-sm text-[#102848]/80 leading-relaxed">
                    {todayFortune.workFortune}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#DFF0F1] p-4 space-y-1.5">
                  <div className="text-xs font-extrabold text-[#102848] flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-amber-500" />
                    Đồng đội & Cảm xúc
                  </div>
                  <p className="text-xs sm:text-sm text-[#102848]/80 leading-relaxed">
                    {todayFortune.connectionFortune}
                  </p>
                </div>
              </div>

              {/* Micro-action kích hoạt may mắn */}
              <div className="rounded-2xl bg-gradient-to-r from-[#FFFDF2] to-[#FFF6D6] border border-[#F4D03F]/70 p-4 flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#F4D03F] text-[#102848] flex items-center justify-center shrink-0">
                  <Zap className="w-5 h-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
                    Chìa khóa kích hoạt ngày mới (2 phút)
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-[#102848] mt-0.5">
                    {todayFortune.microAction}
                  </p>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#102848]/55 border-t border-[#EFF8F8]">
                <span>
                  Bạn đã nhận quẻ duy nhất hôm nay • Lượt gieo quẻ mới mở sau{" "}
                  <b>00:00</b> ({countdown})
                </span>
                <button
                  type="button"
                  onClick={() => setEditingProfile(true)}
                  className="font-bold text-[#36A6AA] hover:underline cursor-pointer"
                >
                  Cập nhật hồ sơ gốc (áp dụng từ ngày mai)
                </button>
              </div>
            </div>
          </div>

          {/* Nhật ký các quẻ đã gieo gần đây */}
          {history.length > 1 && (
            <div className="bg-white rounded-3xl border border-[#DFF0F1] p-5 shadow-xs space-y-3">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#102848]/70 flex items-center gap-1.5">
                <History className="w-4 h-4 text-[#4DC0C4]" />
                Hành trình quẻ gần đây của bạn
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
                      <div className="text-[11px] text-[#102848]/55">
                        Ngày {item.date} • Vượng khí {item.fortune.luckyScore}%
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
        /* ==================== BƯỚC 1: 3 CÂU HỎI DẪN DẮT TRONG NGÀY & LẮC QUẺ ==================== */
        <div className="bg-white rounded-3xl border border-[#DFF0F1] shadow-sm overflow-hidden">
          <div className="px-6 py-4 bg-[#F6FBFB] border-b border-[#DFF0F1] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Brain className="w-4 h-4 text-[#4DC0C4]" />
              <span className="text-xs font-extrabold text-[#102848]">
                Khảo sát tần số tâm thức hôm nay ({Math.min(stepIdx + 1, 3)} /{" "}
                {questions.length || 3})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setEditingProfile(true)}
              className="text-[11px] font-bold text-[#36A6AA] hover:underline cursor-pointer"
            >
              Sửa hồ sơ gốc
            </button>
          </div>

          {/* Thanh tiến độ 3 bước */}
          <div className="px-6 pt-5">
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((i) => {
                const done = Boolean(selectedAnswers[i]);
                const active = stepIdx === i;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setStepIdx(i)}
                    className={`h-2 rounded-full transition cursor-pointer ${
                      active
                        ? "bg-[#4DC0C4]"
                        : done
                        ? "bg-[#F4D03F]"
                        : "bg-[#E6F3F4]"
                    }`}
                    title={`Câu ${i + 1}`}
                  />
                );
              })}
            </div>
          </div>

          {questions[stepIdx] && !allAnswered ? (
            <div className="p-6 space-y-5">
              <div>
                <span className="inline-block px-3 py-1 rounded-full bg-[#E6F7F8] text-[#0E7490] text-[11px] font-extrabold">
                  {questions[stepIdx].pillar}
                </span>
                <h3 className="text-base sm:text-lg font-extrabold text-[#102848] mt-2.5 leading-snug">
                  {questions[stepIdx].question}
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {questions[stepIdx].options.map((opt) => {
                  const chosen = selectedAnswers[stepIdx] === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setSelectedAnswers((prev) => ({
                          ...prev,
                          [stepIdx]: opt,
                        }));
                        if (stepIdx < questions.length - 1) {
                          setTimeout(() => setStepIdx(stepIdx + 1), 180);
                        }
                      }}
                      className={`p-4 rounded-2xl border-2 text-left text-xs sm:text-sm font-bold transition flex items-center justify-between gap-3 cursor-pointer ${
                        chosen
                          ? "bg-[#E6F7F8] border-[#4DC0C4] text-[#102848] shadow-xs"
                          : "bg-[#F9FDFD] border-[#DFF0F1] text-[#102848]/85 hover:border-[#4DC0C4] hover:bg-white"
                      }`}
                    >
                      <span>{opt}</span>
                      {chosen && (
                        <CheckCircle2 className="w-4 h-4 text-[#0E7490] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {stepIdx > 0 && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#102848]/60 hover:text-[#102848] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Câu trước
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* Đã trả lời đủ 3 câu -> Màn Lắc Ống Xăm Gieo Quẻ */
            <div className="p-6 sm:p-8 text-center space-y-5">
              <div
                className={`w-24 h-24 rounded-3xl bg-gradient-to-br from-[#102848] via-[#1C5168] to-[#F4D03F] text-white flex items-center justify-center mx-auto shadow-xl ${
                  casting ? "animate-oracle-shake" : "animate-float-slow"
                }`}
              >
                <span className="text-4xl" aria-hidden="true">
                  🎋
                </span>
              </div>

              <div className="max-w-md mx-auto space-y-1.5">
                <h3 className="text-lg sm:text-xl font-extrabold text-[#102848]">
                  {casting
                    ? "Đang lắc ống xăm & luận giải thiên cơ..."
                    : "Tâm thức đã hội tụ đủ 3 tầng năng lượng!"}
                </h3>
                <p className="text-xs text-[#102848]/65 leading-relaxed">
                  Hít một hơi thật sâu và bấm nút bên dưới để mở lá quẻ duy nhất
                  dành riêng cho bạn trong ngày hôm nay.
                </p>
              </div>

              {/* Tóm tắt 3 lựa chọn vừa chọn (có thể bấm sửa nhanh) */}
              <div className="max-w-lg mx-auto bg-[#F8FCFC] border border-[#DFF0F1] rounded-2xl p-3 text-left space-y-1.5">
                {questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-[#102848]/80 truncate">
                      <b>Câu {idx + 1}:</b> {selectedAnswers[idx]}
                    </span>
                    <button
                      type="button"
                      disabled={casting}
                      onClick={() => {
                        setSelectedAnswers((prev) => {
                          const copy = { ...prev };
                          delete copy[idx];
                          return copy;
                        });
                        setStepIdx(idx);
                      }}
                      className="text-[11px] font-bold text-[#36A6AA] hover:underline shrink-0 cursor-pointer"
                    >
                      Đổi
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={casting}
                onClick={handleCastFortune}
                className="btn-water-shimmer inline-flex items-center justify-center gap-2 px-8 py-4 rounded-2xl bg-gradient-to-r from-[#102848] via-[#1E5B70] to-[#4DC0C4] text-white text-sm font-extrabold shadow-lg transition transform hover:scale-[1.02] cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4 text-[#F4D03F]" />
                <span>
                  {casting ? "Đang luận giải quẻ..." : "🔮 Gieo Quẻ Hôm Nay"}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
