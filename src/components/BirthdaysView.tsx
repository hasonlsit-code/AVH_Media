"use client";

import React, { useMemo, useState } from "react";
import confetti from "canvas-confetti";
import { useApp } from "@/context/AppContext";
import { formatRelativeTime, getSortedBirthdays } from "@/lib/birthdays";
import { BirthdayVideoStudio } from "@/components/BirthdayVideoStudio";
import { Cake, Calendar, Clock, Gift, Send, Sparkles } from "lucide-react";

export function BirthdaysView() {
  const {
    users,
    wishes,
    selectedBirthdayUserId,
    setSelectedBirthdayUserId,
    addBirthdayWish,
    publishBirthdayVideoPost,
  } = useApp();

  const [wishText, setWishText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  // Chỉ hiển thị các thành viên không ẩn ngày sinh
  const sortedBirthdays = useMemo(
    () =>
      getSortedBirthdays(
        users.filter((u) => !u.hideBirthYear && Boolean(u.birthday))
      ),
    [users]
  );

  const activeBirthday = useMemo(() => {
    if (selectedBirthdayUserId) {
      const found = sortedBirthdays.find(
        (b) => b.user.id === selectedBirthdayUserId
      );
      if (found) return found;
    }
    return sortedBirthdays[0] || null;
  }, [sortedBirthdays, selectedBirthdayUserId]);

  const canCreateVideo = Boolean(activeBirthday && activeBirthday.daysUntil <= 1);

  const targetWishes = useMemo(() => {
    if (!activeBirthday) return [];
    return wishes
      .filter((w) => w.targetUserId === activeBirthday.user.id)
      .map((w) => ({
        ...w,
        authorName: userMap.get(w.authorId)?.fullName || "Đồng nghiệp An Viet",
        authorAvatar: userMap.get(w.authorId)?.avatarUrl || "/logo-mark.png",
      }));
  }, [wishes, activeBirthday, userMap]);

  async function handleSendWish(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBirthday || !wishText.trim()) return;
    setSubmitting(true);
    try {
      await addBirthdayWish(activeBirthday.user.id, wishText);
      setWishText("");
      confetti({
        particleCount: 55,
        spread: 65,
        origin: { y: 0.7 },
        colors: ["#4DC0C4", "#102848", "#F4D03F"],
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header trang Sinh nhật */}
      <div className="bg-gradient-to-r from-[#102848] via-[#173F61] to-[#3FB7BC] text-white rounded-2xl p-5 sm:p-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F4D03F]">
            <Cake className="w-4 h-4" />
            Sinh nhật An Viet Media
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold mt-1">
            Lịch sinh nhật & Video chúc mừng
          </h2>
        </div>
        <div className="shrink-0 bg-white/15 backdrop-blur rounded-2xl px-4 py-3 text-center border border-white/20">
          <div className="text-2xl font-extrabold text-[#F4D03F]">
            {sortedBirthdays.filter((b) => b.daysUntil <= 30).length}
          </div>
          <div className="text-[11px] font-semibold text-white/85">
            Sắp tới trong 30 ngày
          </div>
        </div>
      </div>

      {/* Lịch sinh nhật */}
      <div className="bg-white rounded-2xl border border-[#DFF0F1] p-4 shadow-sm">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#102848]/55 mb-3">
          <Calendar className="w-4 h-4 text-[#4DC0C4]" />
          Lịch sinh nhật
        </div>
        {sortedBirthdays.length === 0 ? (
          <p className="text-xs text-[#102848]/60 py-6 text-center">
            Chưa có lịch sinh nhật công khai.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {sortedBirthdays.map((b) => {
              const isSelected = activeBirthday?.user.id === b.user.id;
              return (
                <button
                  key={b.user.id}
                  type="button"
                  onClick={() => setSelectedBirthdayUserId(b.user.id)}
                  className={`flex items-center gap-3 p-3 rounded-xl border text-left transition cursor-pointer ${
                    isSelected
                      ? "bg-[#E6F7F8] border-[#4DC0C4] ring-1 ring-[#4DC0C4]"
                      : "bg-[#F9FDFD] border-[#DFF0F1] hover:border-[#4DC0C4]"
                  }`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={b.user.avatarUrl}
                      alt={b.user.fullName}
                      className="w-11 h-11 rounded-full object-cover"
                    />
                    {b.daysUntil <= 1 && (
                      <span className="absolute -top-1 -right-1 text-xs bg-[#F4D03F] rounded-full px-1 shadow">
                        🎂
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold text-[#102848] truncate">
                      {b.user.fullName}
                    </div>
                    <div className="text-[11px] font-medium text-[#36A6AA] truncate">
                      {b.user.jobTitle}
                    </div>
                    <div className="text-[11px] text-[#102848]/60 truncate">
                      {b.formattedDate}
                      {b.turningAge ? ` • ${b.turningAge} tuổi` : ""}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-[11px] font-bold px-2.5 py-1 rounded-full ${
                      b.isToday
                        ? "bg-[#F4D03F] text-[#102848]"
                        : b.daysUntil === 1
                        ? "bg-[#4DC0C4] text-white"
                        : "bg-white text-[#102848]/70 border border-[#DFF0F1]"
                    }`}
                  >
                    {b.isToday
                      ? "Hôm nay!"
                      : b.daysUntil === 1
                      ? "Ngày mai"
                      : `${b.daysUntil} ngày`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Chỉ mở Studio Video Chúc Mừng khi còn <= 1 ngày đến sinh nhật */}
      {activeBirthday && (
        <div className="space-y-5">
          {canCreateVideo ? (
            <BirthdayVideoStudio
              key={activeBirthday.user.id}
              birthdayInfo={activeBirthday}
              wishes={targetWishes}
              onPublishToFeed={(videoUrl) =>
                publishBirthdayVideoPost(
                  activeBirthday.user.id,
                  undefined,
                  videoUrl
                )
              }
            />
          ) : (
            <div className="bg-white rounded-2xl border border-[#DFF0F1] p-6 text-center shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-[#E6F7F8] text-[#4DC0C4] flex items-center justify-center mx-auto mb-3">
                <Clock className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-[#102848]">
                Còn {activeBirthday.daysUntil} ngày nữa đến sinh nhật{" "}
                {activeBirthday.user.fullName} ({activeBirthday.formattedDate})
              </h3>
              <p className="text-xs text-[#102848]/65 mt-1.5">
                Trình tạo Video chúc mừng sinh nhật sẽ tự động mở khi cách sinh
                nhật 1 ngày.
              </p>
            </div>
          )}

          {/* Góc gửi lời chúc */}
          {canCreateVideo && (
            <div className="bg-white rounded-2xl border border-[#DFF0F1] p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h3 className="font-extrabold text-base text-[#102848] flex items-center gap-2">
                  <Gift className="w-5 h-5 text-[#4DC0C4]" />
                  Lời chúc dành cho {activeBirthday.user.fullName} (
                  {targetWishes.length})
                </h3>
              </div>

              <form onSubmit={handleSendWish} className="flex gap-2 mb-5">
                <input
                  type="text"
                  value={wishText}
                  onChange={(e) => setWishText(e.target.value)}
                  placeholder={`Viết lời chúc sinh nhật cho ${activeBirthday.user.fullName}...`}
                  className="flex-1 bg-[#F8FDFD] border border-[#DFF0F1] rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={submitting || !wishText.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-sm font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  Gửi lời chúc
                </button>
              </form>

              {targetWishes.length === 0 ? (
                <div className="text-center py-8 bg-[#F9FDFD] rounded-xl border border-dashed border-[#CBE5E7]">
                  <Sparkles className="w-6 h-6 text-[#4DC0C4] mx-auto mb-2" />
                  <p className="text-xs text-[#102848]/60">
                    Hãy là người đầu tiên gửi lời chúc sinh nhật cho{" "}
                    <b>{activeBirthday.user.fullName}</b>!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {targetWishes.map((w) => (
                    <div
                      key={w.id}
                      className="p-3.5 rounded-xl bg-[#F4FAFA] border border-[#E2F1F2] flex items-start gap-3"
                    >
                      <img
                        src={w.authorAvatar}
                        alt={w.authorName}
                        className="w-9 h-9 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#102848]">
                            {w.authorName}
                          </span>
                          <span className="text-[10px] text-[#102848]/45">
                            {formatRelativeTime(w.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#102848]/85 mt-1 leading-relaxed">
                          “{w.message}”
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
