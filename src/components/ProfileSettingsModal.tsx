"use client";

import React, { useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { uploadMediaFile } from "@/lib/upload";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import { Camera, Check, KeyRound, UserCog, X } from "lucide-react";

interface ProfileSettingsModalProps {
  open: boolean;
  initialSection?: "profile" | "password";
  onClose: () => void;
}

export function ProfileSettingsModal({
  open,
  initialSection = "profile",
  onClose,
}: ProfileSettingsModalProps) {
  const { currentUser, updateMyProfile } = useApp();
  const { toast } = useUi();

  const [section, setSection] = useState<"profile" | "password">(initialSection);
  const [fullName, setFullName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [birthday, setBirthday] = useState("");
  const [hideBirthYear, setHideBirthYear] = useState(false);
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState<number | null>(null);
  const avatarFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open && currentUser) {
      setSection(initialSection);
      setFullName(currentUser.fullName);
      setJobTitle(currentUser.jobTitle);
      setBirthday(currentUser.birthday);
      setHideBirthYear(Boolean(currentUser.hideBirthYear));
      setBio(currentUser.bio);
      setAvatarUrl(currentUser.avatarUrl);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSaveError(null);
    }
  }, [open, initialSection, currentUser]);

  if (!open || !currentUser) return null;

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
      toast("Đã tải ảnh đại diện lên. Bấm Lưu để áp dụng.", "info");
    } catch (err) {
      setSaveError(errorMessage(err, "Không tải được ảnh đại diện."));
    } finally {
      setAvatarUploading(null);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaveError(null);

    if (section === "password") {
      if (!currentPassword || !newPassword) {
        setSaveError("Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới.");
        return;
      }
      if (newPassword.length < 6) {
        setSaveError("Mật khẩu mới phải có ít nhất 6 ký tự.");
        return;
      }
      if (newPassword !== confirmPassword) {
        setSaveError("Xác nhận mật khẩu mới chưa khớp.");
        return;
      }
    }

    setSaving(true);
    try {
      const err = await updateMyProfile(
        section === "password"
          ? { currentPassword, newPassword }
          : {
              fullName,
              jobTitle,
              birthday,
              hideBirthYear,
              bio,
              avatarUrl,
            }
      );
      if (err) {
        setSaveError(err);
        return;
      }
      toast(
        section === "password"
          ? "Đã đổi mật khẩu thành công!"
          : "Đã cập nhật thông tin tài khoản!",
        "success"
      );
      onClose();
    } catch (err) {
      setSaveError(errorMessage(err, "Không thể lưu thay đổi."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#102848]/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-[#DFF0F1] space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-[#102848]">
            Cài đặt tài khoản
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-[#F4FAFA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Chuyển đổi Hồ sơ / Đổi mật khẩu */}
        <div className="inline-flex rounded-xl bg-[#F4FAFA] p-1 border border-[#DFF0F1]">
          <button
            type="button"
            onClick={() => {
              setSection("profile");
              setSaveError(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              section === "profile"
                ? "bg-[#4DC0C4] text-white shadow-xs"
                : "text-[#102848]/70 hover:text-[#102848]"
            }`}
          >
            <UserCog className="w-3.5 h-3.5" />
            Thông tin cá nhân
          </button>
          <button
            type="button"
            onClick={() => {
              setSection("password");
              setSaveError(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              section === "password"
                ? "bg-[#4DC0C4] text-white shadow-xs"
                : "text-[#102848]/70 hover:text-[#102848]"
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            Đổi mật khẩu
          </button>
        </div>

        {section === "profile" ? (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="relative">
                <img
                  src={avatarUrl || "/logo-mark.png"}
                  alt="Avatar"
                  className="w-16 h-16 rounded-2xl object-cover ring-2 ring-[#4DC0C4]"
                />
                <input
                  ref={avatarFileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={avatarUploading !== null}
                  onClick={() => avatarFileRef.current?.click()}
                  className="absolute -bottom-1.5 -right-1.5 p-1.5 rounded-full bg-[#102848] text-white hover:bg-[#4DC0C4] transition cursor-pointer disabled:opacity-50"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-1">
                <button
                  type="button"
                  disabled={avatarUploading !== null}
                  onClick={() => avatarFileRef.current?.click()}
                  className="text-xs font-bold text-[#36A6AA] hover:underline cursor-pointer disabled:opacity-50"
                >
                  {avatarUploading !== null
                    ? `Đang tải lên (${avatarUploading}%)...`
                    : "Đổi ảnh đại diện"}
                </button>
                <div className="text-[11px] text-[#102848]/55">
                  {currentUser.email}
                </div>
              </div>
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
                Ẩn ngày sinh với mọi người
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
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Mật khẩu hiện tại
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2.5 rounded-xl border border-[#DFF0F1] text-sm focus:outline-none focus:border-[#4DC0C4]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Mật khẩu mới
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2.5 rounded-xl border border-[#DFF0F1] text-sm focus:outline-none focus:border-[#4DC0C4]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Nhập lại mật khẩu mới
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2.5 rounded-xl border border-[#DFF0F1] text-sm focus:outline-none focus:border-[#4DC0C4]"
              />
            </div>
          </div>
        )}

        {saveError && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
            {saveError}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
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
  );
}
