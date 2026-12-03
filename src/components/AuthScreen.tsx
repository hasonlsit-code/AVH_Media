"use client";

import React, { useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import {
  AlertCircle,
  ArrowLeft,
  Cake,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";

type AuthMode = "login" | "register" | "verify";

type FieldKey =
  | "email"
  | "password"
  | "fullName"
  | "birthday"
  | "jobTitle"
  | "inviteCode";

type FieldErrors = Partial<Record<FieldKey, string>>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [birthday, setBirthday] = useState("");
  const [inviteCode, setInviteCode] = useState("");

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const fieldRefs = useRef<Partial<Record<FieldKey, HTMLInputElement | null>>>(
    {}
  );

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

  function clearFieldError(key: FieldKey) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function focusFirstError(errors: FieldErrors, order: FieldKey[]) {
    for (const key of order) {
      if (errors[key]) {
        fieldRefs.current[key]?.focus();
        return;
      }
    }
  }

  function validateLogin(): FieldErrors {
    const errors: FieldErrors = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = "Vui lòng nhập email.";
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = "Địa chỉ email không đúng định dạng.";
    }
    if (!password) {
      errors.password = "Vui lòng nhập mật khẩu.";
    }
    return errors;
  }

  function validateRegister(): FieldErrors {
    const errors: FieldErrors = {};
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();
    const trimmedRole = jobTitle.trim();

    if (!trimmedName) {
      errors.fullName = "Vui lòng nhập họ và tên.";
    } else if (trimmedName.length < 2) {
      errors.fullName = "Họ và tên cần ít nhất 2 ký tự.";
    }

    if (!birthday) {
      errors.birthday = "Vui lòng chọn ngày sinh.";
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday)) {
      errors.birthday = "Ngày sinh không hợp lệ.";
    } else if (new Date(birthday).getTime() > Date.now()) {
      errors.birthday = "Ngày sinh không thể ở tương lai.";
    }

    if (!trimmedEmail) {
      errors.email = "Vui lòng nhập email.";
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = "Địa chỉ email không đúng định dạng.";
    }

    if (!password) {
      errors.password = "Vui lòng nhập mật khẩu.";
    } else if (password.length < 6) {
      errors.password = "Mật khẩu cần tối thiểu 6 ký tự.";
    }

    if (!trimmedRole) {
      errors.jobTitle = "Vui lòng nhập vai trò.";
    }

    if (requireInviteCode && !inviteCode.trim()) {
      errors.inviteCode = "Vui lòng nhập mã mời nội bộ.";
    }

    return errors;
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const errors = validateLogin();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      focusFirstError(errors, ["email", "password"]);
      return;
    }

    setFieldErrors({});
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

    const errors = validateRegister();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      focusFirstError(errors, [
        "fullName",
        "birthday",
        "email",
        "password",
        "jobTitle",
        "inviteCode",
      ]);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    const res = await registerAccount({
      email,
      password,
      fullName,
      jobTitle: jobTitle.trim(),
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
    setError(null);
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
      const firstEmpty = otpDigits.findIndex((d) => !d);
      otpRefs.current[firstEmpty >= 0 ? firstEmpty : 0]?.focus();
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

  function inputClass(key: FieldKey, extra = "") {
    const hasErr = Boolean(fieldErrors[key]);
    return `${extra} w-full py-2.5 rounded-xl border text-sm transition focus:outline-none ${
      hasErr
        ? "border-red-400 bg-red-50/40 text-[#102848] focus:border-red-500 focus:bg-white"
        : "border-[#DFF0F1] bg-[#F9FDFD] text-[#102848] focus:border-[#4DC0C4] focus:bg-white"
    }`;
  }

  function renderFieldError(key: FieldKey) {
    if (!fieldErrors[key]) return null;
    return (
      <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-red-600">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{fieldErrors[key]}</span>
      </p>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F4FAFA] via-white to-[#E6F7F8] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-white rounded-3xl shadow-xl shadow-[#102848]/8 border border-[#DFF0F1] overflow-hidden">
        {/* Cột trái — Thương hiệu An Viet Media */}
        <div className="lg:col-span-5 bg-gradient-to-b from-[#102848] via-[#15365E] to-[#1E5C70] text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -top-20 -right-20 w-56 h-56 rounded-full bg-[#4DC0C4]/20 blur-2xl" />
          <div className="absolute -bottom-24 -left-20 w-64 h-64 rounded-full bg-[#F4D03F]/15 blur-2xl" />

          <div className="relative z-10">
            <img
              src="/logo-white.png"
              alt="An Viet Media"
              className="h-24 sm:h-28 w-auto object-contain"
            />

            <h1 className="mt-6 text-2xl sm:text-3xl font-extrabold leading-tight">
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
                      setFieldErrors({});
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
                      setFieldErrors({});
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
                <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {mode === "login" ? (
                <form onSubmit={handleLogin} noValidate className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#102848]/80 mb-1.5">
                      Email *
                    </label>
                    <div className="relative">
                      <Mail
                        className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${
                          fieldErrors.email ? "text-red-500" : "text-[#4DC0C4]"
                        }`}
                      />
                      <input
                        ref={(el) => {
                          fieldRefs.current.email = el;
                        }}
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearFieldError("email");
                        }}
                        placeholder="email@anvietmedia.vn"
                        aria-invalid={Boolean(fieldErrors.email)}
                        className={inputClass("email", "pl-10 pr-4")}
                      />
                    </div>
                    {renderFieldError("email")}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#102848]/80 mb-1.5">
                      Mật khẩu *
                    </label>
                    <div className="relative">
                      <Lock
                        className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${
                          fieldErrors.password
                            ? "text-red-500"
                            : "text-[#4DC0C4]"
                        }`}
                      />
                      <input
                        ref={(el) => {
                          fieldRefs.current.password = el;
                        }}
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearFieldError("password");
                        }}
                        placeholder="••••••••"
                        aria-invalid={Boolean(fieldErrors.password)}
                        className={inputClass("password", "pl-10 pr-10")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#102848]/45 hover:text-[#102848] cursor-pointer"
                        tabIndex={-1}
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {renderFieldError("password")}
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
                <form
                  onSubmit={handleRegister}
                  noValidate
                  className="space-y-3.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#102848]/80 mb-1">
                        Họ và tên *
                      </label>
                      <input
                        ref={(el) => {
                          fieldRefs.current.fullName = el;
                        }}
                        type="text"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          clearFieldError("fullName");
                        }}
                        placeholder="Nguyễn Văn A"
                        aria-invalid={Boolean(fieldErrors.fullName)}
                        className={inputClass("fullName", "px-3.5")}
                      />
                      {renderFieldError("fullName")}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#102848]/80 mb-1">
                        Ngày sinh *
                      </label>
                      <input
                        ref={(el) => {
                          fieldRefs.current.birthday = el;
                        }}
                        type="date"
                        value={birthday}
                        onChange={(e) => {
                          setBirthday(e.target.value);
                          clearFieldError("birthday");
                        }}
                        aria-invalid={Boolean(fieldErrors.birthday)}
                        className={inputClass("birthday", "px-3.5")}
                      />
                      {renderFieldError("birthday")}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#102848]/80 mb-1">
                        Email *
                      </label>
                      <input
                        ref={(el) => {
                          fieldRefs.current.email = el;
                        }}
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearFieldError("email");
                        }}
                        placeholder="tenban@gmail.com"
                        aria-invalid={Boolean(fieldErrors.email)}
                        className={inputClass("email", "px-3.5")}
                      />
                      {renderFieldError("email")}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#102848]/80 mb-1">
                        Mật khẩu *
                      </label>
                      <div className="relative">
                        <input
                          ref={(el) => {
                            fieldRefs.current.password = el;
                          }}
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            clearFieldError("password");
                          }}
                          placeholder="••••••••"
                          aria-invalid={Boolean(fieldErrors.password)}
                          className={inputClass("password", "pl-3.5 pr-10")}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#102848]/45 hover:text-[#102848] cursor-pointer"
                          tabIndex={-1}
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                      {renderFieldError("password")}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#102848]/80 mb-1">
                      Vai trò *
                    </label>
                    <input
                      ref={(el) => {
                        fieldRefs.current.jobTitle = el;
                      }}
                      type="text"
                      value={jobTitle}
                      onChange={(e) => {
                        setJobTitle(e.target.value);
                        clearFieldError("jobTitle");
                      }}
                      placeholder="Editor, Cameraman, Designer, Content..."
                      aria-invalid={Boolean(fieldErrors.jobTitle)}
                      className={inputClass("jobTitle", "px-3.5")}
                    />
                    {renderFieldError("jobTitle")}
                  </div>

                  {requireInviteCode && (
                    <div>
                      <label className="block text-xs font-semibold text-[#102848]/80 mb-1">
                        Mã mời nội bộ *
                      </label>
                      <input
                        ref={(el) => {
                          fieldRefs.current.inviteCode = el;
                        }}
                        type="text"
                        value={inviteCode}
                        onChange={(e) => {
                          setInviteCode(e.target.value);
                          clearFieldError("inviteCode");
                        }}
                        placeholder="Nhập mã mời"
                        aria-invalid={Boolean(fieldErrors.inviteCode)}
                        className={inputClass(
                          "inviteCode",
                          "px-3.5 font-semibold"
                        )}
                      />
                      {renderFieldError("inviteCode")}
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
                  setFieldErrors({});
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
                  Nhập mã 6 chữ số đã gửi về{" "}
                  <b className="text-[#102848]">{pendingEmail}</b>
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
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleVerify} noValidate className="space-y-5">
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
                      className={`w-12 h-14 text-center text-2xl font-extrabold text-[#102848] rounded-2xl border-2 transition focus:outline-none ${
                        error && !digit
                          ? "border-red-400 bg-red-50/40 focus:border-red-500"
                          : "border-[#DFF0F1] bg-[#F9FDFD] focus:border-[#4DC0C4] focus:bg-white"
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={loading}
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
