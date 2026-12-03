"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { useUi } from "@/components/ui/Dialogs";
import { AdminSupportInbox } from "@/components/AdminSupportInbox";
import { UserProfile } from "@/types";
import {
  Bot,
  Cake,
  CheckCircle2,
  Hash,
  Headphones,
  KeyRound,
  Mail,
  Plus,
  Send,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";

interface AdminSettings {
  smtpHost: string;
  smtpPort: string;
  smtpSecure: boolean;
  smtpUser: string;
  hasSmtpPass: boolean;
  smtpFrom: string;
  hasResendKey: boolean;
  requireInviteCode: boolean;
  inviteCode: string;
}

interface AiSettings {
  provider: "gemini" | "openai_compatible";
  hasApiKey: boolean;
  model: string;
  baseUrl: string;
  assistantName: string;
  extraPrompt: string;
}

const GEMINI_MODEL_SUGGESTIONS = [
  "gemini-3.5-flash-lite",
  "gemini-4-hydrogen",
  "gemini-4-argon",
  "gemini-4-neon",
];

export function AdminView() {
  const { currentUser, channels, refreshAll } = useApp();
  const { confirm, toast } = useUi();
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [mailStatus, setMailStatus] = useState<{
    configured: boolean;
    provider: string;
  }>({ configured: false, provider: "outbox" });

  const [settings, setSettings] = useState<AdminSettings>({
    smtpHost: "smtp.gmail.com",
    smtpPort: "465",
    smtpSecure: true,
    smtpUser: "",
    hasSmtpPass: false,
    smtpFrom: "",
    hasResendKey: false,
    requireInviteCode: false,
    inviteCode: "ANVIET2026",
  });
  const [smtpPassInput, setSmtpPassInput] = useState("");
  const [resendKeyInput, setResendKeyInput] = useState("");
  const [testEmailTo, setTestEmailTo] = useState(currentUser?.email || "");

  const [aiSettings, setAiSettings] = useState<AiSettings>({
    provider: "gemini",
    hasApiKey: false,
    model: "gemini-3.5-flash-lite",
    baseUrl: "",
    assistantName: "An Viet Companion",
    extraPrompt: "",
  });
  const [aiApiKeyInput, setAiApiKeyInput] = useState("");
  const [aiBusy, setAiBusy] = useState(false);

  const [adminSection, setAdminSection] = useState<"support" | "system">(
    "support"
  );
  const [openTicketCount, setOpenTicketCount] = useState(0);

  const [newChannelName, setNewChannelName] = useState("");
  const [newChannelDesc, setNewChannelDesc] = useState("");

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadAdminData = useCallback(async () => {
    const res = await fetch("/api/admin", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    setAllUsers(data.users || []);
    if (data.mailStatus) setMailStatus(data.mailStatus);
    if (data.settings) setSettings(data.settings);
    if (data.aiSettings) setAiSettings(data.aiSettings);
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (currentUser?.role !== "admin") {
    return (
      <div className="bg-white rounded-2xl border border-[#DFF0F1] p-10 text-center">
        <p className="text-sm font-bold text-[#102848]">
          Khu vực này chỉ dành cho Quản trị viên (Admin).
        </p>
      </div>
    );
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_settings",
          smtpHost: settings.smtpHost,
          smtpPort: settings.smtpPort,
          smtpSecure: settings.smtpSecure,
          smtpUser: settings.smtpUser,
          smtpPass: smtpPassInput || undefined,
          smtpFrom: settings.smtpFrom,
          resendApiKey: resendKeyInput || undefined,
          requireInviteCode: settings.requireInviteCode,
          inviteCode: settings.inviteCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Lưu cấu hình thất bại.");
        return;
      }
      setSmtpPassInput("");
      setResendKeyInput("");
      setNotice("Đã lưu cấu hình Email & bảo mật nội bộ vào database gốc!");
      await loadAdminData();
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleTestEmail() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test_email", to: testEmailTo }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gửi email kiểm thử thất bại.");
        return;
      }
      setNotice(
        data.result?.sentToRealEmail
          ? `✅ Đã gửi email test thành công tới ${testEmailTo} qua ${data.result.provider.toUpperCase()}!`
          : "Chưa nhập tài khoản Gmail/SMTP hoặc Resend API nên thư test đang lưu ở Outbox nội bộ."
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveAiSettings(e: React.FormEvent) {
    e.preventDefault();
    setAiBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_ai_settings",
          provider: aiSettings.provider,
          apiKey: aiApiKeyInput || undefined,
          model: aiSettings.model,
          baseUrl: aiSettings.baseUrl,
          assistantName: aiSettings.assistantName,
          extraPrompt: aiSettings.extraPrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Lưu cấu hình AI thất bại.");
        return;
      }
      if (data.aiSettings) setAiSettings(data.aiSettings);
      setAiApiKeyInput("");
      setNotice("Đã lưu cấu hình Trợ lý AI đồng hành!");
      toast("Đã lưu cấu hình Trợ lý AI!", "success");
    } finally {
      setAiBusy(false);
    }
  }

  async function handleTestAi() {
    setAiBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test_ai",
          provider: aiSettings.provider,
          apiKey: aiApiKeyInput || undefined,
          model: aiSettings.model,
          baseUrl: aiSettings.baseUrl,
          assistantName: aiSettings.assistantName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Kiểm tra kết nối AI thất bại.");
        toast(data.error || "Kết nối AI thất bại.", "error");
        return;
      }
      setNotice(`🤖 Kết nối AI thành công: "${data.reply}"`);
      toast("Kết nối AI thành công!", "success");
    } finally {
      setAiBusy(false);
    }
  }

  async function handleCreateChannel(e: React.FormEvent) {
    e.preventDefault();
    if (!newChannelName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_channel",
          name: newChannelName,
          description: newChannelDesc,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error || "Không tạo được kênh.");
        return;
      }
      setNewChannelName("");
      setNewChannelDesc("");
      setNotice("Đã tạo kênh chat nhóm mới!");
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteChannel(channelId: string) {
    const ch = channels.find((c) => c.id === channelId);
    const ok = await confirm({
      title: `Xóa kênh #${ch?.name || "này"}?`,
      message:
        "Kênh chat nhóm sẽ bị xóa khỏi danh sách của mọi thành viên. Thao tác này không thể hoàn tác.",
      confirmText: "Xóa kênh",
      tone: "danger",
    });
    if (!ok) return;
    const res = await fetch(
      `/api/admin?channelId=${encodeURIComponent(channelId)}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      toast("Không thể xóa kênh.", "error");
      return;
    }
    toast("Đã xóa kênh.", "success");
    await refreshAll();
  }

  async function handleToggleRole(u: UserProfile) {
    const nextRole = u.role === "admin" ? "member" : "admin";
    const ok = await confirm({
      title:
        nextRole === "admin"
          ? `Cấp quyền Admin cho ${u.fullName}?`
          : `Thu hồi quyền Admin của ${u.fullName}?`,
      message:
        nextRole === "admin"
          ? "Người này sẽ quản lý được thành viên, kênh chat, cấu hình email và ghim/xóa mọi bài viết."
          : "Người này sẽ trở lại thành viên thường.",
      confirmText: nextRole === "admin" ? "Cấp quyền" : "Thu hồi",
      tone: nextRole === "admin" ? "default" : "danger",
    });
    if (!ok) return;
    const res = await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: u.id, role: nextRole }),
    });
    if (!res.ok) {
      toast("Không thể đổi quyền.", "error");
      return;
    }
    await loadAdminData();
    await refreshAll();
  }

  async function handleDeleteUser(u: UserProfile) {
    const ok = await confirm({
      title: `Xóa tài khoản ${u.fullName}?`,
      message: (
        <>
          Tài khoản <b>{u.email}</b> sẽ bị xóa vĩnh viễn và không thể đăng nhập
          lại. Thao tác này không thể hoàn tác.
        </>
      ),
      confirmText: "Xóa tài khoản",
      tone: "danger",
    });
    if (!ok) return;
    const res = await fetch(`/api/admin?userId=${encodeURIComponent(u.id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast("Không thể xóa tài khoản.", "error");
      return;
    }
    toast(`Đã xóa tài khoản ${u.fullName}.`, "success");
    await loadAdminData();
    await refreshAll();
  }

  async function handleRunBirthdayCheck() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "run_birthday_check" }),
      });
      const data = await res.json();
      if (data.ok) {
        const celebs: string[] = data.result?.celebrants || [];
        setNotice(
          celebs.length > 0
            ? `🎂 Phát hiện sinh nhật hôm nay: ${celebs.join(", ")}. Đã tự động tạo bài chúc mừng & gửi thông báo!`
            : `✅ Đã quét lịch sinh nhật ngày ${data.result?.checkedDate}: hôm nay không có thành viên nào trùng ngày sinh.`
        );
        await refreshAll();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Banner Quản trị */}
      <div className="bg-gradient-to-r from-[#102848] via-[#173B60] to-[#2B8C94] text-white rounded-2xl p-5 sm:p-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F4D03F]">
            <Shield className="w-4 h-4" />
            Quản trị hệ thống
          </div>
          <h2 className="text-xl font-extrabold mt-1">
            Email, Thành viên & Kênh Chat
          </h2>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleRunBirthdayCheck}
          className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F4D03F] hover:bg-[#f7db65] text-[#102848] font-bold text-xs sm:text-sm shadow cursor-pointer"
        >
          <Cake className="w-4 h-4" />
          Quét sinh nhật hôm nay
        </button>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Thanh chọn phân khu Quản trị: Hộp thư Hỗ trợ | Cấu hình & Hệ thống */}
      <div className="bg-white rounded-2xl border border-[#DFF0F1] p-1.5 shadow-2xs grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => setAdminSection("support")}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer ${
            adminSection === "support"
              ? "bg-[#102848] text-white shadow-sm"
              : "text-[#102848]/70 hover:bg-[#F4FAFA]"
          }`}
        >
          <Headphones className="w-4 h-4 text-[#4DC0C4]" />
          <span>Hộp thư hỗ trợ & Đề xuất</span>
          {openTicketCount > 0 && (
            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center">
              {openTicketCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setAdminSection("system")}
          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer ${
            adminSection === "system"
              ? "bg-[#4DC0C4] text-white shadow-sm"
              : "text-[#102848]/70 hover:bg-[#F4FAFA]"
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Cấu hình AI, Email & Thành viên</span>
        </button>
      </div>

      {adminSection === "support" ? (
        <AdminSupportInbox onOpenCountChange={setOpenTicketCount} />
      ) : (
        <div className="space-y-5">
      {/* 1. Cấu hình gửi Email kích hoạt tài khoản thật (Gmail SMTP / Resend) */}
      <form
        onSubmit={saveSettings}
        className="bg-white rounded-2xl border border-[#DFF0F1] p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-extrabold text-base text-[#102848] flex items-center gap-2">
            <Mail className="w-5 h-5 text-[#4DC0C4]" />
            Cấu hình SMTP Email
          </h3>
          <span
            className={`text-xs font-bold px-3 py-1 rounded-full ${
              mailStatus.configured
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-amber-50 text-amber-800 border border-amber-200"
            }`}
          >
            {mailStatus.configured ? "Đã kết nối" : "Chưa cấu hình"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">SMTP Host</label>
            <input
              type="text"
              value={settings.smtpHost}
              onChange={(e) =>
                setSettings({ ...settings, smtpHost: e.target.value })
              }
              placeholder="smtp.gmail.com"
              className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">SMTP Port</label>
            <input
              type="text"
              value={settings.smtpPort}
              onChange={(e) =>
                setSettings({ ...settings, smtpPort: e.target.value })
              }
              placeholder="465"
              className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={settings.smtpSecure}
                onChange={(e) =>
                  setSettings({ ...settings, smtpSecure: e.target.checked })
                }
                className="accent-[#4DC0C4]"
              />
              SSL/TLS
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Email gửi
            </label>
            <input
              type="email"
              value={settings.smtpUser}
              onChange={(e) =>
                setSettings({ ...settings, smtpUser: e.target.value })
              }
              placeholder="email@gmail.com"
              className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              App Password
            </label>
            <input
              type="password"
              value={smtpPassInput}
              onChange={(e) => setSmtpPassInput(e.target.value)}
              placeholder={settings.hasSmtpPass ? "••••••••" : "Nhập mật khẩu ứng dụng"}
              className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Tên hiển thị From
            </label>
            <input
              type="text"
              value={settings.smtpFrom}
              onChange={(e) =>
                setSettings({ ...settings, smtpFrom: e.target.value })
              }
              placeholder="An Viet Media <email@gmail.com>"
              className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm"
            />
          </div>
        </div>

        {/* Tùy chọn bảo mật đăng ký */}
        <div className="pt-3 border-t border-[#EFF8F8] grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={settings.requireInviteCode}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  requireInviteCode: e.target.checked,
                })
              }
              className="accent-[#4DC0C4]"
            />
            <KeyRound className="w-4 h-4 text-[#4DC0C4]" />
            Yêu cầu mã mời khi đăng ký
          </label>
          {settings.requireInviteCode && (
            <input
              type="text"
              value={settings.inviteCode}
              onChange={(e) =>
                setSettings({ ...settings, inviteCode: e.target.value })
              }
              placeholder="ANVIET2026"
              className="px-3 py-2 rounded-xl border border-[#4DC0C4] bg-[#E6F7F8]/40 text-sm font-bold"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
          >
            Lưu cấu hình hệ thống
          </button>

          <div className="flex items-center gap-2">
            <input
              type="email"
              value={testEmailTo}
              onChange={(e) => setTestEmailTo(e.target.value)}
              placeholder="Email nhận thử..."
              className="px-3 py-2 rounded-xl border border-[#DFF0F1] text-xs w-52"
            />
            <button
              type="button"
              disabled={busy || !testEmailTo}
              onClick={handleTestEmail}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#102848] hover:bg-[#1C3F6B] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" /> Gửi mail thử
            </button>
          </div>
        </div>
      </form>

      {/* 1b. Cấu hình Trợ lý AI đồng hành */}
      <form
        onSubmit={saveAiSettings}
        className="bg-white rounded-2xl border border-[#DFF0F1] p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-extrabold text-base text-[#102848] flex items-center gap-2">
            <Bot className="w-5 h-5 text-[#4DC0C4]" />
            Cấu hình Trợ lý AI đồng hành
          </h3>
          <span
            className={`text-xs font-bold px-3 py-1 rounded-full ${
              aiSettings.hasApiKey
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-amber-50 text-amber-700 border border-amber-200"
            }`}
          >
            {aiSettings.hasApiKey
              ? `✓ Đã cấu hình (${
                  aiSettings.provider === "gemini" ? "Gemini" : "OpenAI API"
                })`
              : "Chưa cấu hình API Key"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Nhà cung cấp AI
            </label>
            <select
              value={aiSettings.provider}
              onChange={(e) => {
                const nextProvider =
                  e.target.value === "openai_compatible"
                    ? "openai_compatible"
                    : "gemini";
                setAiSettings({
                  ...aiSettings,
                  provider: nextProvider,
                  model:
                    nextProvider === "gemini"
                      ? aiSettings.model.startsWith("gemini-")
                        ? aiSettings.model
                        : "gemini-4-hydrogen"
                      : aiSettings.model.startsWith("gemini-")
                      ? "gpt-4o-mini"
                      : aiSettings.model,
                });
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm bg-white"
            >
              <option value="gemini">Google Gemini</option>
              <option value="openai_compatible">OpenAI-compatible API</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              API Key
            </label>
            <input
              type="password"
              value={aiApiKeyInput}
              onChange={(e) => setAiApiKeyInput(e.target.value)}
              placeholder={
                aiSettings.hasApiKey ? "•••••••• (giữ nguyên nếu để trống)" : "Nhập API Key..."
              }
              className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Model
            </label>
            <input
              type="text"
              list="gemini-models-list"
              value={aiSettings.model}
              onChange={(e) =>
                setAiSettings({ ...aiSettings, model: e.target.value })
              }
              placeholder="gemini-4-hydrogen"
              className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm"
            />
            {aiSettings.provider === "gemini" && (
              <datalist id="gemini-models-list">
                {GEMINI_MODEL_SUGGESTIONS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Tên hiển thị Trợ lý
            </label>
            <input
              type="text"
              value={aiSettings.assistantName}
              onChange={(e) =>
                setAiSettings({ ...aiSettings, assistantName: e.target.value })
              }
              placeholder="An Viet Companion"
              className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm"
            />
          </div>

          {aiSettings.provider === "openai_compatible" && (
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">
                Base URL
              </label>
              <input
                type="url"
                value={aiSettings.baseUrl}
                onChange={(e) =>
                  setAiSettings({ ...aiSettings, baseUrl: e.target.value })
                }
                placeholder="https://api.openai.com/v1"
                className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm"
              />
            </div>
          )}

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold mb-1">
              Hướng dẫn bổ sung cho AI (tùy chọn)
            </label>
            <textarea
              rows={2}
              value={aiSettings.extraPrompt}
              onChange={(e) =>
                setAiSettings({ ...aiSettings, extraPrompt: e.target.value })
              }
              placeholder="Ví dụ: Xưng hô thân mật theo văn hóa An Viet Media, nhắc giờ nghỉ trưa 12h..."
              className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm resize-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={aiBusy}
            className="px-5 py-2.5 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
          >
            {aiBusy ? "Đang lưu..." : "Lưu cấu hình AI"}
          </button>

          <button
            type="button"
            disabled={aiBusy || (!aiSettings.hasApiKey && !aiApiKeyInput.trim())}
            onClick={handleTestAi}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#102848] hover:bg-[#1C3F6B] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#F4D03F]" />
            Thử kết nối AI
          </button>
        </div>
      </form>

      {/* 2. Quản lý danh sách tài khoản (Đã kích hoạt & Đang chờ nhập mã OTP) */}
      <div className="bg-white rounded-2xl border border-[#DFF0F1] p-5 shadow-sm space-y-4">
        <h3 className="font-extrabold text-base text-[#102848] flex items-center gap-2">
          <Users className="w-5 h-5 text-[#4DC0C4]" />
          Quản lý tài khoản đã đăng ký ({allUsers.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#DFF0F1] text-[#102848]/60">
                <th className="py-2 pr-3">Thành viên</th>
                <th className="py-2 pr-3">Vai trò</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Ngày sinh</th>
                <th className="py-2 pr-3">Trạng thái</th>
                <th className="py-2 pr-3">Quyền</th>
                <th className="py-2 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFF8F8]">
              {allUsers.map((u) => (
                <tr key={u.id} className="hover:bg-[#F9FDFD]">
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={u.avatarUrl}
                        alt={u.fullName}
                        className="w-8 h-8 rounded-full object-cover"
                      />
                      <div className="font-bold text-[#102848]">
                        {u.fullName}
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 font-semibold text-[#36A6AA]">
                    {u.jobTitle}
                  </td>
                  <td className="py-2.5 pr-3 font-medium">{u.email}</td>
                  <td className="py-2.5 pr-3">{u.birthday || "—"}</td>
                  <td className="py-2.5 pr-3">
                    {u.isVerified ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                        ✓ Đã kích hoạt
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold">
                        ⏳ Chờ nhập mã
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${
                        u.role === "admin"
                          ? "bg-[#102848] text-white"
                          : "bg-[#E6F7F8] text-[#102848]"
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="py-2.5 text-right space-x-1.5">
                    {u.id !== currentUser.id && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleToggleRole(u)}
                          className="px-2.5 py-1 rounded-lg border border-[#DFF0F1] hover:border-[#4DC0C4] font-semibold cursor-pointer"
                        >
                          {u.role === "admin" ? "Hạ Member" : "Lên Admin"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 cursor-pointer"
                          title="Xóa tài khoản"
                        >
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Quản lý kênh Chat nhóm */}
      <div className="bg-white rounded-2xl border border-[#DFF0F1] p-5 shadow-sm space-y-4">
        <h3 className="font-extrabold text-base text-[#102848] flex items-center gap-2">
          <Hash className="w-5 h-5 text-[#4DC0C4]" />
          Quản lý Kênh Chat Nhóm ({channels.length})
        </h3>
        <form
          onSubmit={handleCreateChannel}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
        >
          <input
            type="text"
            required
            value={newChannelName}
            onChange={(e) => setNewChannelName(e.target.value)}
            placeholder="Tên kênh mới"
            className="sm:col-span-4 px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm"
          />
          <input
            type="text"
            value={newChannelDesc}
            onChange={(e) => setNewChannelDesc(e.target.value)}
            placeholder="Mô tả"
            className="sm:col-span-6 px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Tạo kênh
          </button>
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {channels.map((ch) => (
            <div
              key={ch.id}
              className="p-3 rounded-xl bg-[#F8FDFD] border border-[#DFF0F1] flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#102848] truncate">
                  # {ch.name}
                </div>
                <div className="text-[11px] text-[#102848]/55 truncate">
                  {ch.description}
                </div>
              </div>
              {ch.slug !== "chung" && (
                <button
                  type="button"
                  onClick={() => handleDeleteChannel(ch.id)}
                  className="p-1.5 rounded-lg text-[#102848]/40 hover:text-red-500 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
        </div>
      )}
    </div>
  );
}
