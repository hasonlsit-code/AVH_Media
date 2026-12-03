"use client";

import React, { useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import {
  ArrowLeft,
  Cake,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";

type AuthMode = "login" | "register" | "verify";

export function AuthScreen() {
  const {
    requireInviteCode,
    loginWithEmail,
    registerAccount,
    verifyEmailCode,
    resendActivationCode,
  } = useApp();

  const [mode, setMode] = useState<AuthMode>("login");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [birthday, setBirthday] = useState("");
  const [inviteCode, setInviteCode] = useState("");

  const [pendingEmail, setPendingEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [sentToRealEmail, setSentToRealEmail] = useState(true);
  const [outboxPreviewUrl, setOutboxPreviewUrl] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    const res = await loginWithEmail(email, password);
    setLoading(false);

    if (!res.ok) {
      if (res.requiresVerification && res.email) {
        setPendingEmail(res.email);
        setOtpDigits(["", "", "", "", "", ""]);
        setMode("verify");
        setInfo("Tài khoản chưa kích hoạt. Nhập mã 6 chữ số từ email của bạn.");
        return;
      }
      setError(res.error || "Đăng nhập thất bại.");
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    const res = await registerAccount({
      email,
      password,
      fullName,
      jobTitle: jobTitle || "Thành viên",
      birthday,
      inviteCode,
    });
    setLoading(false);

    if (!res.ok) {
      setError(res.error || "Đăng ký thất bại.");
      return;
    }

    setPendingEmail(res.email || email.trim().toLowerCase());
    setSentToRealEmail(Boolean(res.sentToRealEmail));
    setOutboxPreviewUrl(res.outboxPreviewUrl || null);
    setOtpDigits(["", "", "", "", "", ""]);
    setResendCooldown(30);
    setMode("verify");
    setInfo(
      res.sentToRealEmail
        ? `Đã gửi mã kích hoạt 6 chữ số tới ${res.email}.`
        : `Đã tạo mã kích hoạt cho ${res.email}.`
    );
  }

  function handleOtpChange(index: number, raw: string) {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      const next = [...otpDigits];
      next[index] = "";
      setOtpDigits(next);
      return;
    }

    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, 6).split("");
      const next = ["", "", "", "", "", ""];
      chars.forEach((c, i) => {
        next[i] = c;
      });
      setOtpDigits(next);
      const focusIdx = Math.min(chars.length, 5);
      otpRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = cleaned;
    setOtpDigits(next);
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    const code = otpDigits.join("");
    if (code.length !== 6) {
      setError("Vui lòng nhập đủ 6 chữ số mã kích hoạt.");
      return;
    }
    setError(null);
    setLoading(true);
    const err = await verifyEmailCode(pendingEmail, code);
    setLoading(false);
    if (err) {
      setError(err);
    }
  }

  async function handleResend() {
    if (resendCooldown > 0 || !pendingEmail) return;
    setError(null);
    setInfo(null);
    setLoading(true);
    const res = await resendActivationCode(pendingEmail);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Không thể gửi lại mã.");
      return;
    }
    setSentToRealEmail(Boolean(res.sentToRealEmail));
    setOutboxPreviewUrl(res.outboxPreviewUrl || null);
    setResendCooldown(30);
    setInfo(`Đã gửi lại mã kích hoạt tới ${pendingEmail}.`);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F4FAFA] via-white to-[#E6F7F8] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-white rounded-3xl shadow-xl shadow-[#102848]/8 border border-[#DFF0F1] overflow-hidden">
        {/* Cột trái — Thương hiệu An Viet Media */}
        <div className="lg:col-span-5 bg-gradient-to-b from-[#102848] via-[#15365E] to-[#1E5C70] text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -top-20 -right-20 w-56 h-56 rounded-full bg-[#4DC0C4]/20 blur-2xl" />
          <div className="absolute -bottom-24 -left-20 w-64 h-64 rounded-full bg-[#F4D03F]/15 blur-2xl" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-3 bg-white rounded-2xl px-4 py-2.5 shadow-md">
              <img
                src="/logo.png"
                alt="An Viet Media"
                className="h-12 w-auto object-contain"
              />
            </div>

            <h1 className="mt-8 text-2xl sm:text-3xl font-extrabold leading-tight">
              <span className="text-[#4DC0C4]">An Viet Media</span>
              <br />
              Mạng xã hội nội bộ
            </h1>
          </div>

          <div className="relative z-10 mt-8 space-y-3 text-sm">
            <div className="flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-xl px-4 py-3 border border-white/10">
              <Users className="w-5 h-5 text-[#4DC0C4] shrink-0" />
              <span>Bảng tin chung & Thư viện ảnh</span>
            </div>
            <div className="flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-xl px-4 py-3 border border-white/10">
              <ShieldCheck className="w-5 h-5 text-[#4DC0C4] shrink-0" />
              <span>Trò chuyện trực tiếp thời gian thực</span>
            </div>
            <div className="flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-xl px-4 py-3 border border-white/10">
              <Cake className="w-5 h-5 text-[#F4D03F] shrink-0" />
              <span>Sinh nhật & Video chúc mừng</span>
            </div>
          </div>
        </div>

        {/* Cột phải — Đăng nhập / Đăng ký / Nhập mã kích hoạt */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          {mode !== "verify" ? (
            <>
              <div className="mb-6">
                <div className="inline-flex rounded-xl bg-[#F4FAFA] p-1 border border-[#DFF0F1]">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setError(null);
                      setInfo(null);
                    }}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                      mode === "login"
                        ? "bg-[#4DC0C4] text-white shadow-sm"
                        : "text-[#102848]/70 hover:text-[#102848]"
                    }`}
                  >
                    Đăng nhập
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setError(null);
                      setInfo(null);
                    }}
                    className={`px-4 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                      mode === "register"
                        ? "bg-[#4DC0C4] text-white shadow-sm"
                        : "text-[#102848]/70 hover:text-[#102848]"
                    }`}
                  >
                    Đăng ký tài khoản
                  </button>
                </div>
              </div>

              {error && (
                <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              {mode === "login" ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#102848]/80 mb-1.5">
                      Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#4DC0C4] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="email@anvietmedia.vn"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#DFF0F1] bg-[#F9FDFD] text-sm focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#102848]/80 mb-1.5">
                      Mật khẩu
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#4DC0C4] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#DFF0F1] bg-[#F9FDFD] text-sm focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white font-bold text-sm shadow-md shadow-[#4DC0C4]/25 transition cursor-pointer disabled:opacity-60"
                  >
                    {loading ? "Đang đăng nhập..." : "Đăng nhập"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#102848]/80 mb-1">
                        Họ và tên *
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nguyễn Văn A"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFF0F1] bg-[#F9FDFD] text-sm focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#102848]/80 mb-1">
                        Ngày sinh *
                      </label>
                      <input
                        type="date"
                        required
                        value={birthday}
                        onChange={(e) => setBirthday(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFF0F1] bg-[#F9FDFD] text-sm focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#102848]/80 mb-1">
                        Email *
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="tenban@gmail.com"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFF0F1] bg-[#F9FDFD] text-sm focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#102848]/80 mb-1">
                        Mật khẩu *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFF0F1] bg-[#F9FDFD] text-sm focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#102848]/80 mb-1">
                      Vai trò *
                    </label>
                    <input
                      type="text"
                      required
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="Editor, Cameraman, Designer, Content..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFF0F1] bg-[#F9FDFD] text-sm focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
                    />
                  </div>

                  {requireInviteCode && (
                    <div>
                      <label className="block text-xs font-semibold text-[#102848]/80 mb-1">
                        Mã mời nội bộ *
                      </label>
                      <input
                        type="text"
                        required
                        value={inviteCode}
                        onChange={(e) => setInviteCode(e.target.value)}
                        placeholder="Nhập mã mời"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#4DC0C4] bg-[#E6F7F8]/40 text-sm font-semibold text-[#102848] focus:outline-none"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-[#102848] hover:bg-[#1A3B66] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                  >
                    <UserPlus className="w-4 h-4" />
                    {loading ? "Đang gửi mã kích hoạt..." : "Đăng ký tài khoản"}
                  </button>
                </form>
              )}
            </>
          ) : (
            <div className="space-y-5">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                  setInfo(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#102848]/65 hover:text-[#102848] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Quay lại
              </button>

              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#E6F7F8] flex items-center justify-center mb-3">
                  <KeyRound className="w-6 h-6 text-[#4DC0C4]" />
                </div>
                <h2 className="text-xl font-extrabold text-[#102848]">
                  Nhập mã kích hoạt
                </h2>
                <p className="text-xs sm:text-sm text-[#102848]/70 mt-1">
                  Nhập mã 6 chữ số đã gửi về <b className="text-[#102848]">{pendingEmail}</b>
                </p>
              </div>

              {info && (
                <div className="rounded-xl bg-[#E6F7F8] border border-[#4DC0C4]/50 px-4 py-3 text-xs sm:text-sm text-[#102848] space-y-2">
                  <div>{info}</div>
                  {!sentToRealEmail && outboxPreviewUrl && (
                    <a
                      href={outboxPreviewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#102848] bg-white px-3 py-1.5 rounded-lg border border-[#4DC0C4] hover:bg-[#4DC0C4] hover:text-white transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Mở thư kích hoạt
                    </a>
                  )}
                </div>
              )}

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleVerify} className="space-y-5">
                <div className="flex items-center justify-between gap-2 max-w-sm">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      className="w-12 h-14 text-center text-2xl font-extrabold text-[#102848] rounded-2xl border-2 border-[#DFF0F1] bg-[#F9FDFD] focus:outline-none focus:border-[#4DC0C4] focus:bg-white transition"
                    />
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={loading || otpDigits.join("").length !== 6}
                  className="w-full py-3 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-[#4DC0C4]/25 transition cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {loading ? "Đang xác thực..." : "Kích hoạt tài khoản"}
                </button>
              </form>

              <div className="flex items-center justify-between text-xs text-[#102848]/65 pt-2 border-t border-[#EFF8F8]">
                <span>Chưa nhận được mã?</span>
                <button
                  type="button"
                  disabled={resendCooldown > 0 || loading}
                  onClick={handleResend}
                  className="inline-flex items-center gap-1.5 font-bold text-[#36A6AA] hover:underline disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {resendCooldown > 0
                    ? `Gửi lại (${resendCooldown}s)`
                    : "Gửi lại mã"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
