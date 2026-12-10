"use client";

import React, { useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { AuthAutumnScene3D } from "@/components/AuthAutumnScene3D";
import { NoelSnowCap } from "@/components/NoelDecorations";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Gamepad2,
  KeyRound,
  Lock,
  Mail,
  MessageCircle,
  Music2,
  RefreshCw,
  Snowflake,
  Sparkles,
  UserPlus,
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
  const [otpDigits, setOtpDigits] = useState<string[]>([
    "",
    "",
    "",
    "",
    "",
    "",
  ]);
  const [sentToRealEmail, setSentToRealEmail] = useState(true);
  const [outboxPreviewUrl, setOutboxPreviewUrl] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Hiệu ứng 3D Tilt + ánh nắng chiều thu khúc xạ trên mặt kính
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 25,
    active: false,
  });

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  function handleCardPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 6.0,
      ry: (px - 0.5) * 7.0,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    });
  }

  function handleCardPointerLeave() {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 25, active: false });
  }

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
    return `${extra} w-full py-3 rounded-2xl border text-sm transition-all duration-200 focus:outline-none [color-scheme:dark] ${
      hasErr
        ? "border-rose-400/90 bg-rose-950/40 text-white placeholder:text-rose-200/60 focus:border-rose-300 focus:ring-2 focus:ring-rose-400/30"
        : "border-sky-100/20 bg-[#081626]/60 text-[#F8FDFF] placeholder:text-sky-100/40 hover:border-sky-200/35 focus:border-[#4DC0C4] focus:bg-[#0B1E33]/80 focus:ring-2 focus:ring-[#4DC0C4]/30"
    }`;
  }

  function renderFieldError(key: FieldKey) {
    if (!fieldErrors[key]) return null;
    return (
      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-rose-300">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>{fieldErrors[key]}</span>
      </p>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(ellipse_at_22%_24%,#1B5268_0%,#0F2C47_44%,#091B2E_78%,#06111E_100%)] text-white flex items-center justify-center px-4 py-8 sm:p-8">
      {/* Nền Three.js 3D Rừng Thông Noel Phủ Tuyết & Bông Tuyết Pha Lê Rơi */}
      <AuthAutumnScene3D />

      {/* Hào quang đèn vàng Giáng Sinh & ánh trăng tuyết dịu nhẹ */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(circle_at_16%_18%,rgba(186,230,253,0.22),transparent_44%),radial-gradient(circle_at_82%_14%,rgba(220,38,38,0.14),transparent_40%),linear-gradient(112deg,rgba(77,192,196,0.10)_0%,rgba(244,208,63,0.06)_38%,rgba(6,16,28,0.52)_100%)]"
      />

      {/* Nội dung chính nổi trên không gian rừng thông tuyết Noel 3D */}
      <div className="relative z-10 w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Cột Trái — Thương hiệu An Viet Media mùa Giáng Sinh */}
        <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0D233A]/65 backdrop-blur-md border border-sky-200/30 text-[11px] font-bold tracking-widest uppercase text-[#E0F7FA] shadow-sm">
            <span>🎄</span>
            <span>Giáng Sinh An Lành • An Viet Media</span>
          </div>

          <div className="flex flex-col items-center lg:items-start gap-4">
            <img
              src="/logo-white.png"
              alt="An Viet Media"
              className="h-20 sm:h-24 w-auto object-contain drop-shadow-[0_10px_28px_rgba(77,192,196,0.38)] animate-float-slow"
            />
            <h1 className="text-3xl sm:text-5xl font-extrabold leading-[1.15] tracking-tight drop-shadow-[0_4px_20px_rgba(4,12,24,0.68)]">
              Không gian kết nối
              <br />
              <span className="bg-gradient-to-r from-[#FFFFFF] via-[#BAE6FD] to-[#FDE047] bg-clip-text text-transparent">
                An Viet Media
              </span>
            </h1>
          </div>

          {/* 3 Thẻ Kính Băng Tuyết & Ánh Đèn Noel Ấm Áp */}
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 max-w-md mx-auto lg:mx-0">
            <div className="relative overflow-hidden flex items-center gap-3.5 px-4 py-3 rounded-2xl bg-[#0B1F34]/58 backdrop-blur-xl border border-sky-100/20 shadow-lg shadow-black/25">
              <span className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4 text-rose-200" />
              </span>
              <span className="text-xs sm:text-sm font-semibold text-sky-50/95 text-left">
                Bảng tin, Reels 24h & Chat Realtime
              </span>
            </div>

            <div className="relative overflow-hidden flex items-center gap-3.5 px-4 py-3 rounded-2xl bg-[#0B1F34]/58 backdrop-blur-xl border border-sky-100/20 shadow-lg shadow-black/25">
              <span className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                <Music2 className="w-4 h-4 text-emerald-200" />
              </span>
              <span className="text-xs sm:text-sm font-semibold text-sky-50/95 text-left">
                Nhạc Chill Noel & Gà AI mặc áo ấm
              </span>
            </div>

            <div className="relative overflow-hidden flex items-center gap-3.5 px-4 py-3 rounded-2xl bg-[#0B1F34]/58 backdrop-blur-xl border border-sky-100/20 shadow-lg shadow-black/25">
              <span className="w-9 h-9 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
                <Gamepad2 className="w-4 h-4 text-[#FFE082]" />
              </span>
              <span className="text-xs sm:text-sm font-semibold text-sky-50/95 text-left">
                Tarot, Bói Quẻ, Sinh nhật & Đua Top
              </span>
            </div>
          </div>

          <div className="hidden lg:inline-flex items-center gap-2 text-xs text-sky-100/75 pt-1 drop-shadow">
            <Snowflake className="w-3.5 h-3.5 text-[#7DD3FC] animate-spin [animation-duration:10s]" />
            <span>Di chuột hoặc chạm vào không gian để gọi làn gió tuyết Giáng Sinh</span>
          </div>
        </div>

        {/* Cột Phải — Thẻ Form Frosted Winter-Glass 3D có tuyết đọng trên nóc */}
        <div
          className="lg:col-span-6 flex justify-center lg:justify-end"
          style={{ perspective: "1200px" }}
        >
          <div
            ref={cardRef}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
            style={{
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition: tilt.active
                ? "transform 110ms ease-out"
                : "transform 480ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className="relative w-full max-w-[490px] rounded-[30px] bg-[#0B1D30]/64 backdrop-blur-2xl border border-sky-100/28 shadow-[0_28px_80px_rgba(4,12,24,0.72)] overflow-hidden"
          >
            {/* Lớp tuyết trắng & nhũ băng đọng trên đỉnh khung Đăng nhập */}
            <NoelSnowCap variant="darkGlass" icicles />

            {/* Ánh đèn vàng & băng tuyết khúc xạ trên mặt kính theo chuột */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-300"
              style={{
                opacity: tilt.active ? 1 : 0.45,
                background: `radial-gradient(420px circle at ${tilt.gx}% ${tilt.gy}%, rgba(186,230,253,0.20), transparent 62%)`,
              }}
            />

            <div className="relative z-10 p-6 sm:p-9 pt-7 sm:pt-10">
              {mode !== "verify" ? (
                <>
                  {/* Thanh chuyển chế độ Đăng nhập / Đăng ký */}
                  <div className="mb-6 flex items-center justify-between gap-3">
                    <div className="grid grid-cols-2 w-full rounded-2xl bg-[#071321]/60 p-1 border border-sky-100/15">
                      <button
                        type="button"
                        onClick={() => {
                          setMode("login");
                          setError(null);
                          setInfo(null);
                          setFieldErrors({});
                        }}
                        className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                          mode === "login"
                            ? "bg-gradient-to-r from-[#C81E2B] via-[#DC2626] to-[#E11D48] text-white shadow-md shadow-rose-600/30"
                            : "text-sky-100/70 hover:text-white"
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
                        className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                          mode === "register"
                            ? "bg-gradient-to-r from-[#C81E2B] via-[#DC2626] to-[#E11D48] text-white shadow-md shadow-rose-600/30"
                            : "text-sky-100/70 hover:text-white"
                        }`}
                      >
                        Đăng ký tài khoản
                      </button>
                    </div>
                  </div>

                  {error && (
                    <div className="mb-4 rounded-2xl bg-rose-500/20 border border-rose-300/40 backdrop-blur-md px-4 py-3 text-xs sm:text-sm text-rose-100 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-300" />
                      <span>{error}</span>
                    </div>
                  )}

                  {mode === "login" ? (
                    <form
                      onSubmit={handleLogin}
                      noValidate
                      className="space-y-4"
                    >
                      <div className="mb-2">
                        <h2 className="text-xl font-extrabold text-white">
                          Chào mừng trở lại
                        </h2>
                        <p className="text-xs text-amber-100/65 mt-0.5">
                          Đăng nhập bằng tài khoản An Viet Media của bạn
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-amber-50/90 mb-1.5">
                          Email *
                        </label>
                        <div className="relative">
                          <Mail
                            className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${
                              fieldErrors.email
                                ? "text-rose-300"
                                : "text-[#F6B93B]"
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
                        <label className="block text-xs font-bold text-amber-50/90 mb-1.5">
                          Mật khẩu *
                        </label>
                        <div className="relative">
                          <Lock
                            className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${
                              fieldErrors.password
                                ? "text-rose-300"
                                : "text-[#F6B93B]"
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
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-amber-100/55 hover:text-white transition cursor-pointer"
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
                        className="btn-water-shimmer mt-2 w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#178791] via-[#2BB3BA] to-[#3B82F6] hover:brightness-110 text-white font-extrabold text-sm shadow-lg shadow-cyan-500/30 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                      >
                        <span>
                          {loading ? "Đang đăng nhập..." : "Đăng nhập ngay"}
                        </span>
                        {!loading && <ArrowRight className="w-4 h-4" />}
                      </button>
                    </form>
                  ) : (
                    <form
                      onSubmit={handleRegister}
                      noValidate
                      className="space-y-3.5"
                    >
                      <div className="mb-1">
                        <h2 className="text-xl font-extrabold text-white">
                          Tạo tài khoản mới
                        </h2>
                        <p className="text-xs text-amber-100/65 mt-0.5">
                          Tham gia mạng xã hội nội bộ An Viet Media
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-amber-50/90 mb-1">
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
                          <label className="block text-xs font-bold text-amber-50/90 mb-1">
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
                          <label className="block text-xs font-bold text-amber-50/90 mb-1">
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
                          <label className="block text-xs font-bold text-amber-50/90 mb-1">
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
                              className={inputClass(
                                "password",
                                "pl-3.5 pr-10"
                              )}
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((v) => !v)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-amber-100/55 hover:text-white cursor-pointer"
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
                        <label className="block text-xs font-bold text-amber-50/90 mb-1">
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
                          <label className="block text-xs font-bold text-amber-50/90 mb-1">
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
                        className="btn-water-shimmer mt-1 w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#178791] via-[#2BB3BA] to-[#3B82F6] hover:brightness-110 text-white font-extrabold text-sm shadow-lg shadow-cyan-500/30 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>
                          {loading
                            ? "Đang gửi mã kích hoạt..."
                            : "Đăng ký tài khoản"}
                        </span>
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
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-100/70 hover:text-white cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" /> Quay lại đăng nhập
                  </button>

                  <div>
                    <div className="w-12 h-12 rounded-2xl bg-[#F2994A]/25 border border-[#FFD180]/40 flex items-center justify-center mb-3">
                      <KeyRound className="w-6 h-6 text-[#FFE082]" />
                    </div>
                    <h2 className="text-xl font-extrabold text-white">
                      Nhập mã kích hoạt
                    </h2>
                    <p className="text-xs sm:text-sm text-amber-100/75 mt-1">
                      Nhập mã 6 chữ số đã gửi về{" "}
                      <b className="text-[#FFE082]">{pendingEmail}</b>
                    </p>
                  </div>

                  {info && (
                    <div className="rounded-2xl bg-[#F2994A]/20 border border-[#FFD180]/40 px-4 py-3 text-xs sm:text-sm text-white space-y-2">
                      <div>{info}</div>
                      {!sentToRealEmail && outboxPreviewUrl && (
                        <a
                          href={outboxPreviewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1E0F0B] bg-[#F6B93B] px-3 py-1.5 rounded-xl hover:bg-[#ffd066] transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Mở thư kích hoạt
                        </a>
                      )}
                    </div>
                  )}

                  {error && (
                    <div className="rounded-2xl bg-rose-500/20 border border-rose-300/40 px-4 py-3 text-sm text-rose-100 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 text-rose-300" />
                      <span>{error}</span>
                    </div>
                  )}

                  <form
                    onSubmit={handleVerify}
                    noValidate
                    className="space-y-5"
                  >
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
                          className={`w-12 h-14 text-center text-2xl font-extrabold text-white rounded-2xl border-2 transition focus:outline-none ${
                            error && !digit
                              ? "border-rose-400 bg-rose-950/40 focus:border-rose-300"
                              : "border-amber-100/20 bg-[#140A08]/60 focus:border-[#F6B93B] focus:bg-[#1E0E0A]/85 focus:ring-2 focus:ring-[#F2994A]/35"
                          }`}
                        />
                      ))}
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-water-shimmer w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#178791] via-[#2BB3BA] to-[#3B82F6] hover:brightness-110 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/30 transition cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {loading ? "Đang xác thực..." : "Kích hoạt tài khoản"}
                      </span>
                    </button>
                  </form>

                  <div className="flex items-center justify-between text-xs text-amber-100/70 pt-3 border-t border-amber-100/15">
                    <span>Chưa nhận được mã?</span>
                    <button
                      type="button"
                      disabled={resendCooldown > 0 || loading}
                      onClick={handleResend}
                      className="inline-flex items-center gap-1.5 font-bold text-[#FFE082] hover:underline disabled:opacity-50 cursor-pointer"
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
      </div>
    </div>
  );
}
