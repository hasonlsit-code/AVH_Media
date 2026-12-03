"use client";

import React, { useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { getBirthdayInfo } from "@/lib/birthdays";
import { ProfileSettingsModal } from "@/components/ProfileSettingsModal";
import { makeDmRoomKey } from "@/types";
import {
  Briefcase,
  Cake,
  Edit3,
  MessageSquare,
  Shield,
  User,
  Users,
} from "lucide-react";

export function MembersView() {
  const {
    currentUser,
    users,
    searchQuery,
    setActiveTab,
    setActiveChatRoom,
    setSelectedBirthdayUserId,
    openUserProfile,
  } = useApp();

  const [editing, setEditing] = useState(false);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.jobTitle.toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery]);

  function startDm(targetUserId: string) {
    if (!currentUser) return;
    setActiveChatRoom(makeDmRoomKey(currentUser.id, targetUserId));
    setActiveTab("chat");
  }

  return (
    <div className="space-y-5">
      {/* Header danh bạ */}
      <div className="bg-white rounded-2xl border border-[#DFF0F1] p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E6F7F8] flex items-center justify-center text-[#4DC0C4]">
            <Users className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-extrabold text-[#102848]">
            Thành viên ({filteredUsers.length})
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setEditing(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#102848] hover:bg-[#1C3E6B] text-white text-sm font-bold shadow-sm transition cursor-pointer"
        >
          <Edit3 className="w-4 h-4" />
          Chỉnh sửa hồ sơ
        </button>
      </div>

      {/* Grid thành viên */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredUsers.map((member) => {
          const isMe = member.id === currentUser?.id;
          // Ẩn ngày sinh và đếm ngược hoàn toàn với người khác khi user bật ẩn ngày sinh
          const showBirthday = isMe || !member.hideBirthYear;
          const bday = showBirthday ? getBirthdayInfo(member) : null;
          // Chỉ hiện nút tạo Video Sinh nhật khi còn <= 1 ngày đến sinh nhật (và không ẩn)
          const canShowBirthdayAction = Boolean(
            bday && !member.hideBirthYear && bday.daysUntil <= 1
          );
          // Người dùng thường không xem được trạng thái hoạt động của Admin
          const showOnlineDot =
            member.isOnline &&
            (member.role !== "admin" || currentUser?.role === "admin");

          return (
            <div
              key={member.id}
              className="bg-white rounded-2xl border border-[#DFF0F1] p-5 shadow-sm hover:border-[#4DC0C4] transition flex flex-col justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <button
                  type="button"
                  onClick={() => openUserProfile(member.id)}
                  className="relative shrink-0 cursor-pointer"
                >
                  <img
                    src={member.avatarUrl}
                    alt={member.fullName}
                    className="w-16 h-16 rounded-2xl object-cover ring-2 ring-[#E6F7F8]"
                  />
                  {showOnlineDot && (
                    <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 ring-2 ring-white" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => openUserProfile(member.id)}
                      className="font-bold text-base text-[#102848] hover:text-[#36A6AA] transition cursor-pointer text-left"
                    >
                      {member.fullName}
                    </button>
                    {member.role === "admin" && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#102848] text-white">
                        <Shield className="w-3 h-3" /> Admin
                      </span>
                    )}
                    {isMe && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E6F7F8] text-[#102848]">
                        Bạn
                      </span>
                    )}
                  </div>

                  <div className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#36A6AA]">
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>{member.jobTitle}</span>
                  </div>

                  {bday && (
                    <div className="mt-2 flex">
                      <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-[#F4FAFA] text-[#102848]">
                        <Cake className="w-3.5 h-3.5 text-[#4DC0C4]" />
                        <span>
                          <b>{bday.formattedDate}</b>
                          {bday.isToday
                            ? " • Hôm nay"
                            : ` • Còn ${bday.daysUntil} ngày`}
                          {isMe && member.hideBirthYear ? " (Đang ẩn)" : ""}
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-[#EFF8F8]">
                <button
                  type="button"
                  onClick={() => openUserProfile(member.id)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFF0F1] hover:border-[#4DC0C4] text-[#102848] text-xs font-semibold transition cursor-pointer"
                >
                  <User className="w-3.5 h-3.5 text-[#4DC0C4]" />
                  Trang cá nhân
                </button>

                {!isMe ? (
                  <button
                    type="button"
                    onClick={() => startDm(member.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold transition cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Nhắn tin
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#E6F7F8] hover:bg-[#4DC0C4] text-[#102848] hover:text-white text-xs font-bold transition cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Sửa hồ sơ
                  </button>
                )}

                {canShowBirthdayAction && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBirthdayUserId(member.id);
                      setActiveTab("birthdays");
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#F4D03F] hover:bg-[#f6da64] text-[#102848] text-xs font-bold transition cursor-pointer"
                  >
                    <Cake className="w-3.5 h-3.5" />
                    Sinh nhật
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <ProfileSettingsModal
        open={editing}
        initialSection="profile"
        onClose={() => setEditing(false)}
      />
    </div>
  );
}
