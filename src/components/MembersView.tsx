"use client";

import React, { useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { getBirthdayInfo } from "@/lib/birthdays";
import { uploadMediaFile } from "@/lib/upload";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import { makeDmRoomKey } from "@/types";
import {
  Briefcase,
  Cake,
  Camera,
  Check,
  Edit3,
  MessageSquare,
  Shield,
  Users,
  X,
} from "lucide-react";

export function MembersView() {
  const {
    currentUser,
    users,
    searchQuery,
    updateMyProfile,
    setActiveTab,
    setActiveChatRoom,
    setSelectedBirthdayUserId,
  } = useApp();

  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(currentUser?.fullName || "");
  const [jobTitle, setJobTitle] = useState(currentUser?.jobTitle || "");
  const [birthday, setBirthday] = useState(currentUser?.birthday || "");
  const [hideBirthYear, setHideBirthYear] = useState(
    Boolean(currentUser?.hideBirthYear)
  );
  const [bio, setBio] = useState(currentUser?.bio || "");
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const avatarFileRef = useRef<HTMLInputElement | null>(null);
  const [avatarUploading, setAvatarUploading] = useState<number | null>(null);
  const { toast } = useUi();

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

  function openEditModal() {
    if (!currentUser) return;
    setFullName(currentUser.fullName);
    setJobTitle(currentUser.jobTitle);
    setBirthday(currentUser.birthday);
    setHideBirthYear(Boolean(currentUser.hideBirthYear));
    setBio(currentUser.bio);
    setAvatarUrl(currentUser.avatarUrl);
    setCurrentPassword("");
    setNewPassword("");
    setSaveError(null);
    setEditing(true);
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setSaveError("Vui lòng chọn file ảnh (JPG, PNG, WebP).");
      return;
    }
    setSaveError(null);
    setAvatarUploading(0);
    try {
      const url = await uploadMediaFile(file, {
        kind: "avatar",
        onProgress: (p) => setAvatarUploading(p),
      });
      setAvatarUrl(url);
      toast("Đã tải ảnh lên. Bấm Lưu thay đổi để cập nhật ảnh đại diện.", "info");
    } catch (err) {
      setSaveError(errorMessage(err, "Không tải được ảnh đại diện."));
    } finally {
      setAvatarUploading(null);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaveError(null);
    setSaving(true);
    try {
      const err = await updateMyProfile({
        fullName,
        jobTitle,
        birthday,
        hideBirthYear,
        bio,
        avatarUrl,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      if (err) {
        setSaveError(err);
        return;
      }
      setEditing(false);
      toast("Đã cập nhật hồ sơ!", "success");
    } finally {
      setSaving(false);
    }
  }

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
          onClick={openEditModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#102848] hover:bg-[#1C3E6B] text-white text-sm font-bold shadow-sm transition cursor-pointer"
        >
          <Edit3 className="w-4 h-4" />
          Chỉnh sửa hồ sơ
        </button>
      </div>

      {/* Grid thành viên */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredUsers.map((member) => {
          const bday = getBirthdayInfo(member);
          const isMe = member.id === currentUser?.id;
          return (
            <div
              key={member.id}
              className="bg-white rounded-2xl border border-[#DFF0F1] p-5 shadow-sm hover:border-[#4DC0C4] transition flex flex-col justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <div className="relative shrink-0">
                  <img
                    src={member.avatarUrl}
                    alt={member.fullName}
                    className="w-16 h-16 rounded-2xl object-cover ring-2 ring-[#E6F7F8]"
                  />
                  {member.isOnline && (
                    <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 ring-2 ring-white" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-base text-[#102848]">
                      {member.fullName}
                    </h3>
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
                        </span>
                      </span>
                    </div>
                  )}

                  {member.bio && (
                    <p className="mt-2.5 text-xs text-[#102848]/70 leading-relaxed">
                      {member.bio}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-[#EFF8F8]">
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
                    onClick={openEditModal}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#E6F7F8] hover:bg-[#4DC0C4] text-[#102848] hover:text-white text-xs font-bold transition cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Sửa hồ sơ
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSelectedBirthdayUserId(member.id);
                    setActiveTab("birthdays");
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFF0F1] hover:border-[#4DC0C4] text-[#102848] text-xs font-semibold transition cursor-pointer"
                >
                  <Cake className="w-3.5 h-3.5 text-[#4DC0C4]" />
                  Sinh nhật
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal cập nhật hồ sơ cá nhân */}
      {editing && (
        <div
          className="fixed inset-0 z-50 bg-[#102848]/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditing(false)}
        >
          <form
            onSubmit={handleSaveProfile}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-[#DFF0F1] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#102848]">
                Chỉnh sửa hồ sơ
              </h3>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="p-1.5 rounded-xl hover:bg-[#F4FAFA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative">
                <img
                  src={avatarUrl || "/logo-mark.png"}
                  alt="Avatar"
                  className="w-16 h-16 rounded-2xl object-cover ring-2 ring-[#4DC0C4]"
                />
                {avatarUploading !== null && (
                  <div className="absolute inset-0 rounded-2xl bg-[#102848]/60 flex items-center justify-center text-white text-xs font-bold">
                    {avatarUploading}%
                  </div>
                )}
                <input
                  ref={avatarFileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => avatarFileRef.current?.click()}
                  className="absolute -bottom-1.5 -right-1.5 p-1.5 rounded-full bg-[#102848] text-white hover:bg-[#4DC0C4] transition cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => avatarFileRef.current?.click()}
                disabled={avatarUploading !== null}
                className="text-xs font-bold text-[#36A6AA] hover:underline cursor-pointer disabled:opacity-50"
              >
                {avatarUploading !== null ? "Đang tải ảnh..." : "Đổi ảnh đại diện"}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Họ và tên
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm focus:outline-none focus:border-[#4DC0C4]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Vai trò
                </label>
                <input
                  type="text"
                  required
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm focus:outline-none focus:border-[#4DC0C4]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Ngày sinh
                </label>
                <input
                  type="date"
                  required
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm focus:outline-none focus:border-[#4DC0C4]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-[#102848]/80 pb-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hideBirthYear}
                  onChange={(e) => setHideBirthYear(e.target.checked)}
                  className="accent-[#4DC0C4]"
                />
                Ẩn năm sinh
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Giới thiệu
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm focus:outline-none focus:border-[#4DC0C4]"
              />
            </div>

            <div className="pt-2 border-t border-[#EFF8F8] space-y-2">
              <p className="text-xs font-semibold text-[#102848]/80">
                Đổi mật khẩu
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Mật khẩu hiện tại"
                  className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm focus:outline-none focus:border-[#4DC0C4]"
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mật khẩu mới"
                  className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm focus:outline-none focus:border-[#4DC0C4]"
                />
              </div>
            </div>

            {saveError && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {saveError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-4 py-2 rounded-xl border border-[#DFF0F1] text-xs font-semibold text-[#102848] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving || avatarUploading !== null}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                {saving ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
