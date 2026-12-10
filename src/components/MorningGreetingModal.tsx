"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { useApp } from "@/context/AppContext";
import { useMusic } from "@/context/MusicContext";
import { NoelSnowCap } from "@/components/NoelDecorations";
import { getVietnamDateKey } from "@/lib/sudoku";
import {
  Compass,
  Droplets,
  Gift,
  HeartPulse,
  Music2,
  Snowflake,
  Sparkles,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

const DAILY_NOEL_HEALTH_REMINDERS = [
  {
    quote:
      "Trời mùa Giáng Sinh se lạnh rồi — dù chạy deadline bận mấy bạn cũng nhớ ăn bữa nóng đúng giờ, uống từng ngụm nước ấm và quàng ấm cổ khi ra ngoài nhé!",
  },
  {
    quote:
      "Một chiếc bụng ấm mới nuôi dưỡng được bao ý tưởng lung linh mùa lễ hội! Đừng bỏ bữa sáng, hạn chế uống đồ đá lạnh và nhớ nghỉ mắt thư giãn giữa giờ nhé.",
  },
  {
    quote:
      "Mùa Noel an lành nhất là khi cơ thể luôn khỏe khoắn! Hôm nay nhớ ăn uống đủ chất, bổ sung vitamin từ trái cây và vươn vai thả lỏng vai gáy bạn nhé.",
  },
  {
    quote:
      "Gió đông Hà Nội lạnh rồi đó — nhớ giữ ấm bàn tay, ăn trưa đàng hoàng cùng đồng đội và nhấp một cốc trà hoặc nước ấm để cả ngày tràn đầy năng lượng nhé!",
  },
  {
    quote:
      "Chăm chút từng sản phẩm sáng tạo cũng đừng quên thương lấy sức khỏe của mình: ăn đúng bữa, uống đủ nước ấm và giữ tinh thần thật vui tươi mùa Giáng Sinh nhé!",
  },
];

// Giai điệu hộp nhạc Giáng Sinh "Jingle Bells" êm dịu (tần số Hz + độ dài phách)
const JINGLE_BELLS_MELODY: Array<{ freq: number; bass?: number; beats: number }> = [
  // Jin-gle bells, jin-gle bells, jin-gle all the way
  { freq: 659.25, bass: 261.63, beats: 1 },
  { freq: 659.25, beats: 1 },
  { freq: 659.25, bass: 392.0, beats: 2 },
  { freq: 659.25, bass: 261.63, beats: 1 },
  { freq: 659.25, beats: 1 },
  { freq: 659.25, bass: 392.0, beats: 2 },
  { freq: 659.25, bass: 261.63, beats: 1 },
  { freq: 783.99, beats: 1 },
  { freq: 523.25, bass: 329.63, beats: 1.5 },
  { freq: 587.33, beats: 0.5 },
  { freq: 659.25, bass: 261.63, beats: 3.5 },
  { freq: 0, beats: 0.5 },
  // Oh what fun it is to ride in a one-horse o-pen sleigh!
  { freq: 698.46, bass: 349.23, beats: 1 },
  { freq: 698.46, beats: 1 },
  { freq: 698.46, bass: 440.0, beats: 1.5 },
  { freq: 698.46, beats: 0.5 },
  { freq: 698.46, bass: 261.63, beats: 1 },
  { freq: 659.25, beats: 1 },
  { freq: 659.25, bass: 392.0, beats: 1 },
  { freq: 659.25, beats: 0.5 },
  { freq: 659.25, beats: 0.5 },
  { freq: 659.25, bass: 293.66, beats: 1 },
  { freq: 587.33, beats: 1 },
  { freq: 587.33, beats: 1 },
  { freq: 659.25, beats: 1 },
  { freq: 587.33, bass: 392.0, beats: 2 },
  { freq: 783.99, bass: 493.88, beats: 2 },
  // Lặp vế kết ấm áp: Jin-gle bells... sleigh!
  { freq: 659.25, bass: 261.63, beats: 1 },
  { freq: 659.25, beats: 1 },
  { freq: 659.25, bass: 392.0, beats: 2 },
  { freq: 659.25, bass: 261.63, beats: 1 },
  { freq: 659.25, beats: 1 },
  { freq: 659.25, bass: 392.0, beats: 2 },
  { freq: 659.25, bass: 261.63, beats: 1 },
  { freq: 783.99, beats: 1 },
  { freq: 523.25, bass: 329.63, beats: 1.5 },
  { freq: 587.33, beats: 0.5 },
  { freq: 659.25, bass: 261.63, beats: 3.5 },
  { freq: 0, beats: 0.5 },
  { freq: 698.46, bass: 349.23, beats: 1 },
  { freq: 698.46, beats: 1 },
  { freq: 698.46, bass: 440.0, beats: 1 },
  { freq: 698.46, beats: 1 },
  { freq: 698.46, bass: 392.0, beats: 1 },
  { freq: 659.25, beats: 1 },
  { freq: 659.25, beats: 1 },
  { freq: 659.25, beats: 1 },
  { freq: 783.99, bass: 392.0, beats: 1 },
  { freq: 783.99, beats: 1 },
  { freq: 698.46, beats: 1 },
  { freq: 587.33, beats: 1 },
  { freq: 523.25, bass: 261.63, beats: 3.5 },
  { freq: 0, beats: 1.5 },
];

const POPUP_SNOWFLAKES = [
  { left: "6%", delay: "0s", dur: "4.4s", dx: "12px", size: 11, crystal: true },
  { left: "14%", delay: "1.1s", dur: "5.2s", dx: "-10px", size: 5, crystal: false },
  { left: "23%", delay: "0.4s", dur: "4.7s", dx: "16px", size: 7, crystal: false },
  { left: "32%", delay: "1.9s", dur: "5.4s", dx: "-12px", size: 10, crystal: true },
  { left: "41%", delay: "0.7s", dur: "4.3s", dx: "9px", size: 5, crystal: false },
  { left: "50%", delay: "2.3s", dur: "5.0s", dx: "-14px", size: 12, crystal: true },
  { left: "59%", delay: "0.2s", dur: "4.6s", dx: "11px", size: 6, crystal: false },
  { left: "68%", delay: "1.5s", dur: "5.3s", dx: "-9px", size: 10, crystal: true },
  { left: "77%", delay: "0.9s", dur: "4.5s", dx: "14px", size: 6, crystal: false },
  { left: "86%", delay: "2.0s", dur: "4.9s", dx: "-11px", size: 11, crystal: true },
  { left: "93%", delay: "0.5s", dur: "5.1s", dx: "-8px", size: 5, crystal: false },
];

function getNoelGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return "Giáng Sinh an lành buổi sáng";
  if (hour < 14) return "Giáng Sinh ấm áp buổi trưa";
  if (hour < 18) return "Chiều đông Giáng Sinh dịu ngọt";
  return "Đêm mùa Giáng Sinh ấm cúng";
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
  return `${days[now.getDay()]}, ${d}/${m}/${y}`;
}

/**
 * Minh họa Bộ Ba Chibi Giáng Sinh Siêu Cute:
 * Cây Thông Noel & Hộp Quà 🎁 + Gà Chatbot Mặc Áo Len Cầm Cốc Ca Cao Nóng ☕ + Người Tuyết Chibi ⛄
 */
function NoelCuteChibiTrioSvg({ musicActive }: { musicActive: boolean }) {
  return (
    <div className="relative w-60 h-26 mx-auto select-none">
      {/* Các nốt nhạc vàng bay lên lấp lánh khi giai điệu Giáng Sinh ngân vang */}
      {musicActive && (
        <>
          <span
            style={{ "--note-dx": "-12px" } as React.CSSProperties}
            className="pointer-events-none absolute left-14 top-2 text-sm font-black text-[#FDE047] drop-shadow animate-music-note"
          >
            ♪
          </span>
          <span
            style={
              {
                "--note-dx": "14px",
                animationDelay: "0.75s",
              } as React.CSSProperties
            }
            className="pointer-events-none absolute right-14 top-1 text-base font-black text-[#BAE6FD] drop-shadow animate-music-note"
          >
            ♫
          </span>
          <span
            style={
              {
                "--note-dx": "6px",
                animationDelay: "1.45s",
              } as React.CSSProperties
            }
            className="pointer-events-none absolute left-1/2 -top-1 text-xs font-black text-[#FEF08A] drop-shadow animate-music-note"
          >
            ♬
          </span>
        </>
      )}

      <svg
        viewBox="0 0 260 112"
        className="w-full h-full drop-shadow-[0_8px_16px_rgba(8,20,38,0.32)]"
      >
        {/* Đụn tuyết trắng mịn dưới chân 3 nhân vật chibi */}
        <ellipse cx="130" cy="100" rx="112" ry="11" fill="#E0F4FA" opacity="0.55" />
        <ellipse cx="130" cy="101" rx="104" ry="8.5" fill="#FFFFFF" opacity="0.95" />

        {/* ============ 1. TRÁI: CÂY THÔNG NOEL CHIBI & HỘP QUÀ ĐỎ ============ */}
        <g className="animate-float-slow">
          {/* Gốc thông */}
          <rect x="42" y="84" width="10" height="13" rx="2" fill="#78350F" />
          {/* 3 Tầng tán thông xanh phủ viền tuyết */}
          <polygon
            points="47,30 24,58 70,58"
            fill="#15803D"
            stroke="#0F3D22"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <polygon
            points="47,44 20,74 74,74"
            fill="#16A34A"
            stroke="#0F3D22"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <polygon
            points="47,58 17,88 77,88"
            fill="#15803D"
            stroke="#0F3D22"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Tuyết đọng trắng xóa trên chóp tán thông */}
          <path
            d="M36,44 Q47,49 58,44 M29,62 Q47,68 65,62 M24,79 Q47,85 70,79"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {/* Quả châu trang trí lấp lánh */}
          <circle cx="41" cy="53" r="2.6" fill="#EF4444" />
          <circle cx="54" cy="67" r="2.8" fill="#FACC15" />
          <circle cx="35" cy="73" r="2.5" fill="#38BDF8" />
          <circle cx="58" cy="81" r="2.6" fill="#FB7185" />
          {/* Ngôi sao vàng trên đỉnh cây thông */}
          <polygon
            points="47,16 50,24 58,24 51.5,29 54,37 47,32 40,37 42.5,29 36,24 44,24"
            fill="#FDE047"
            stroke="#CA8A04"
            strokeWidth="1.2"
          />

          {/* Hộp quà nơ vàng cute đặt dưới gốc thông */}
          <rect
            x="60"
            y="81"
            width="18"
            height="16"
            rx="3"
            fill="#E11D48"
            stroke="#102848"
            strokeWidth="1.6"
          />
          <line x1="69" y1="81" x2="69" y2="97" stroke="#FDE047" strokeWidth="3" />
          <line x1="60" y1="89" x2="78" y2="89" stroke="#FDE047" strokeWidth="2.6" />
          <path
            d="M69,81 C64,76 62,80 69,81 C76,80 74,76 69,81 Z"
            fill="#FDE047"
            stroke="#CA8A04"
            strokeWidth="1.2"
          />
        </g>

        {/* ============ 2. GIỮA: CHÚ GÀ CHIBI MẶC ÁO LEN ĐỎ & MŨ NOEL ============ */}
        <g transform="translate(90, 18)">
          {/* Chân gà nhỏ */}
          <path
            d="M32 72 L31 80 M28 81 L34 81 M46 72 L47 80 M44 81 L50 81"
            stroke="#F59E0B"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          {/* Thân gà trắng mập mạp */}
          <path
            d="M16 45 C16 27, 27 20, 40 21 C53 22, 62 31, 61 48 C60 64, 51 74, 39 74 C26 74, 16 63, 16 45 Z"
            fill="#FFFDF6"
            stroke="#102848"
            strokeWidth="2.4"
          />
          {/* Mào đỏ nhỏ xinh */}
          <path
            d="M27 23 C25 15, 32 14, 34 19 C36 14, 41 15, 40 21 Z"
            fill="#EF4444"
            stroke="#102848"
            strokeWidth="1.9"
          />
          {/* Mũ Ông Già Noel chóp bông trắng */}
          <path
            d="M32 21 C36 7, 52 6, 61 17 C63 19, 61 23, 57 23 L52 24 Z"
            fill="#DC2626"
            stroke="#102848"
            strokeWidth="2"
          />
          <rect
            x="28"
            y="20"
            width="27"
            height="6.5"
            rx="3.2"
            transform="rotate(6 41 23)"
            fill="#FFFFFF"
            stroke="#102848"
            strokeWidth="1.9"
          />
          <circle
            cx="62"
            cy="19"
            r="4.3"
            fill="#FFFFFF"
            stroke="#102848"
            strokeWidth="1.9"
          />

          {/* Áo len đỏ Giáng Sinh đan họa tiết Bắc Âu */}
          <path
            d="M16.4 50 Q39 55 60.8 50 C59.8 64.5, 50.8 74, 39 74 C26.5 74, 17 64, 16.4 50 Z"
            fill="#DC2626"
            stroke="#102848"
            strokeWidth="2.3"
          />
          <path
            d="M20 60 L25 57 L30 60 L35 57 L40 60 L45 57 L50 60 L55 57"
            fill="none"
            stroke="#FFFBEB"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M24 69.5 Q39 73 53 69.5"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Khăn len quàng cổ xanh thông sọc vàng */}
          <path
            d="M17.5 48 C28 53.5, 49 53.5, 59.8 48 C60.4 51, 59 53.2, 56.5 54 C46 57.5, 29 57.5, 18.5 53 Z"
            fill="#15803D"
            stroke="#102848"
            strokeWidth="2"
          />
          <path
            d="M26 50.5 L25.5 54.5 M37 51.5 L37 55.8 M48 50.8 L48.5 54.8"
            stroke="#FDE047"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Mắt cười híp hạnh phúc (^ ^) + Má hồng + Mỏ vàng */}
          <path
            d="M25 36 Q28 32.5 31 36"
            fill="none"
            stroke="#102848"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <path
            d="M44 36 Q47 32.5 50 36"
            fill="none"
            stroke="#102848"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          <ellipse cx="23.5" cy="40.5" rx="3.4" ry="2" fill="#FB7185" opacity="0.85" />
          <ellipse cx="51.5" cy="40.5" rx="3.4" ry="2" fill="#FB7185" opacity="0.85" />
          <polygon
            points="35,38 41,38 38,43.5"
            fill="#F59E0B"
            stroke="#102848"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />

          {/* Cốc ca cao nóng bốc khói ấm áp trước ngực */}
          <rect
            x="32"
            y="56"
            width="13"
            height="12"
            rx="3"
            fill="#FFFBEB"
            stroke="#102848"
            strokeWidth="1.8"
          />
          <path
            d="M45 58.5 C48.5 58.5, 48.5 65, 45 65"
            fill="none"
            stroke="#102848"
            strokeWidth="1.8"
          />
          <path
            d="M36 53 Q37.5 50 36 47 M41 53 Q42.5 50 41 47"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.9"
          />
        </g>

        {/* ============ 3. PHẢI: NGƯỜI TUYẾT CHIBI ĐỘI MŨ LEN CUTE ============ */}
        <g transform="translate(174, 30)">
          {/* Tay cành cây vẫy chào */}
          <path
            d="M14 44 L4 36 M7 38 L5 33 M48 44 L58 35 M55 37 L58 33"
            stroke="#78350F"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Thân dưới & đầu người tuyết tròn xoe */}
          <circle
            cx="31"
            cy="52"
            r="17"
            fill="#FFFFFF"
            stroke="#102848"
            strokeWidth="2.1"
          />
          <circle
            cx="31"
            cy="28"
            r="13"
            fill="#FFFFFF"
            stroke="#102848"
            strokeWidth="2.1"
          />
          {/* Khăn quàng xanh ngọc + 2 cúc áo đỏ */}
          <path
            d="M19 37 Q31 42 43 37"
            fill="none"
            stroke="#06B6D4"
            strokeWidth="4.8"
            strokeLinecap="round"
          />
          <path
            d="M37 39 L40 49"
            stroke="#06B6D4"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="31" cy="49" r="1.8" fill="#EF4444" />
          <circle cx="31" cy="56" r="1.8" fill="#15803D" />
          {/* Mắt tròn, mũi cà rốt cam & miệng cười */}
          <circle cx="26.5" cy="26" r="1.8" fill="#102848" />
          <circle cx="35.5" cy="26" r="1.8" fill="#102848" />
          <polygon points="31,27.5 39,29.5 31,31" fill="#F97316" />
          <path
            d="M27 33 Q31 36 35 33"
            fill="none"
            stroke="#102848"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <ellipse cx="23.5" cy="30" rx="2.4" ry="1.4" fill="#FDA4AF" />
          {/* Mũ len be-rê xanh thông có cục bông vàng */}
          <path
            d="M19 19 C21 10, 41 10, 43 19 Z"
            fill="#15803D"
            stroke="#102848"
            strokeWidth="1.9"
          />
          <rect
            x="17.5"
            y="17.5"
            width="27"
            height="4.5"
            rx="2.2"
            fill="#EF4444"
            stroke="#102848"
            strokeWidth="1.6"
          />
          <circle cx="31" cy="10" r="3.2" fill="#FDE047" stroke="#102848" strokeWidth="1.5" />
        </g>
      </svg>
    </div>
  );
}

export function MorningGreetingModal({
  forceOpen = false,
  onCloseForce,
}: {
  forceOpen?: boolean;
  onCloseForce?: () => void;
}) {
  const { currentUser, setActiveTab } = useApp();
  const {
    currentTrack,
    isPlaying: chillMusicPlaying,
    togglePlay: toggleChillMusic,
  } = useMusic();

  const [autoOpen, setAutoOpen] = useState(false);
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const [chimePlaying, setChimePlaying] = useState(false);
  const [startChillOnEnter, setStartChillOnEnter] = useState(true);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const stepTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noteIdxRef = useRef(0);

  const todayKey = useMemo(() => getVietnamDateKey(), []);

  useEffect(() => {
    if (!currentUser?.id) return;
    try {
      const storageKey = `avm_noel_popup_2026_${currentUser.id}_${todayKey}`;
      const seen = localStorage.getItem(storageKey);
      if (!seen) {
        const timer = setTimeout(() => setAutoOpen(true), 360);
        return () => clearTimeout(timer);
      }
    } catch {
      // Ignore storage error
    }
  }, [currentUser?.id, todayKey]);

  const isOpen = forceOpen || autoOpen;

  const stopNoelChime = useCallback(() => {
    if (stepTimerRef.current) {
      clearTimeout(stepTimerRef.current);
      stepTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      ctx.close().catch(() => {});
    }
    setChimePlaying(false);
  }, []);

  const startNoelChime = useCallback(async () => {
    if (typeof window === "undefined") return;
    if (chillMusicPlaying) return; // Không đè tiếng nếu người dùng đang bật sẵn Nhạc Chill

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        setChimePlaying(false);
        return;
      }
    }
    if (ctx.state !== "running") {
      setChimePlaying(false);
      return;
    }

    setChimePlaying(true);
    if (stepTimerRef.current) clearTimeout(stepTimerRef.current);

    const beatMs = 235; // Nhịp Jingle Bells vui tươi, ấm áp

    const playNextStep = () => {
      const activeCtx = audioCtxRef.current;
      if (!activeCtx || activeCtx.state !== "running") return;

      const item =
        JINGLE_BELLS_MELODY[noteIdxRef.current % JINGLE_BELLS_MELODY.length];
      noteIdxRef.current = (noteIdxRef.current + 1) % JINGLE_BELLS_MELODY.length;

      const now = activeCtx.currentTime;
      const durSec = Math.max(0.16, (item.beats * beatMs) / 1000);

      if (item.freq > 0) {
        // Âm sắc chuông hộp nhạc Celesta (cơ bản + họa âm bậc 2 nhẹ)
        const oscMain = activeCtx.createOscillator();
        const oscBell = activeCtx.createOscillator();
        const gain = activeCtx.createGain();

        oscMain.type = "triangle";
        oscMain.frequency.setValueAtTime(item.freq, now);

        oscBell.type = "sine";
        oscBell.frequency.setValueAtTime(item.freq * 2, now);

        const bellSubGain = activeCtx.createGain();
        bellSubGain.gain.setValueAtTime(0.22, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.06, now + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + durSec * 1.12);

        oscMain.connect(gain);
        oscBell.connect(bellSubGain);
        bellSubGain.connect(gain);
        gain.connect(activeCtx.destination);

        oscMain.start(now);
        oscBell.start(now);
        oscMain.stop(now + durSec * 1.16);
        oscBell.stop(now + durSec * 1.16);
      }

      if (item.bass && item.bass > 0) {
        const bassOsc = activeCtx.createOscillator();
        const bassGain = activeCtx.createGain();
        bassOsc.type = "sine";
        bassOsc.frequency.setValueAtTime(item.bass, now);
        bassGain.gain.setValueAtTime(0.0001, now);
        bassGain.gain.exponentialRampToValueAtTime(0.032, now + 0.025);
        bassGain.gain.exponentialRampToValueAtTime(
          0.0008,
          now + Math.max(0.38, durSec * 1.35)
        );
        bassOsc.connect(bassGain);
        bassGain.connect(activeCtx.destination);
        bassOsc.start(now);
        bassOsc.stop(now + Math.max(0.42, durSec * 1.4));
      }

      stepTimerRef.current = setTimeout(playNextStep, item.beats * beatMs);
    };

    playNextStep();
  }, [chillMusicPlaying]);

  // Tự động ngân vang giai điệu Giáng Sinh ngay khi mở Popup (và mở khóa ngay ở chạm đầu tiên nếu trình duyệt chờ tương tác)
  useEffect(() => {
    if (!isOpen || !currentUser) {
      stopNoelChime();
      return;
    }

    noteIdxRef.current = 0;
    if (chimeEnabled && !chillMusicPlaying) {
      void startNoelChime();
    }

    const unlockOnFirstGesture = () => {
      if (chimeEnabled && !chillMusicPlaying && audioCtxRef.current?.state !== "running") {
        void startNoelChime();
      }
    };

    window.addEventListener("pointerdown", unlockOnFirstGesture, { once: true });
    window.addEventListener("keydown", unlockOnFirstGesture, { once: true });

    return () => {
      window.removeEventListener("pointerdown", unlockOnFirstGesture);
      window.removeEventListener("keydown", unlockOnFirstGesture);
      stopNoelChime();
    };
  }, [isOpen, currentUser, chimeEnabled, chillMusicPlaying, startNoelChime, stopNoelChime]);

  if (!currentUser || !isOpen) return null;

  const healthItem = (() => {
    const seed = todayKey
      .split("")
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return DAILY_NOEL_HEALTH_REMINDERS[seed % DAILY_NOEL_HEALTH_REMINDERS.length];
  })();

  function markSeenAndClose() {
    stopNoelChime();
    if (currentUser?.id) {
      try {
        localStorage.setItem(
          `avm_noel_popup_2026_${currentUser.id}_${todayKey}`,
          "1"
        );
      } catch {
        // Ignore
      }
    }
    setAutoOpen(false);
    onCloseForce?.();
  }

  function handleTogglePopupMusic() {
    if (chillMusicPlaying) {
      toggleChillMusic();
      return;
    }
    if (chimePlaying) {
      setChimeEnabled(false);
      stopNoelChime();
    } else {
      setChimeEnabled(true);
      void startNoelChime();
    }
  }

  function handleEnterFestiveSpace() {
    stopNoelChime();
    if (startChillOnEnter && !chillMusicPlaying && currentTrack) {
      toggleChillMusic();
    }
    try {
      confetti({
        particleCount: 52,
        spread: 68,
        origin: { y: 0.62 },
        colors: ["#DC2626", "#16A34A", "#FACC15", "#FFFFFF", "#38BDF8"],
      });
    } catch {
      // Ignore
    }
    markSeenAndClose();
  }

  function handleGoToOracle() {
    if (startChillOnEnter && !chillMusicPlaying && currentTrack) {
      toggleChillMusic();
    }
    markSeenAndClose();
    setActiveTab("oracle");
  }

  const firstName =
    currentUser.fullName.trim().split(/\s+/).slice(-1)[0] ||
    currentUser.fullName;

  const isAnyMusicActive = chillMusicPlaying || chimePlaying;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#071526]/65 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in"
      onClick={markSeenAndClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[436px] bg-white rounded-[30px] shadow-[0_28px_80px_-10px_rgba(8,22,44,0.58)] border border-white/85 overflow-hidden animate-[popIn_240ms_cubic-bezier(0.16,1,0.3,1)]"
      >
        {/* Nút đóng góc trên phải */}
        <button
          type="button"
          onClick={markSeenAndClose}
          title="Đóng"
          className="absolute top-3.5 right-3.5 z-30 w-7.5 h-7.5 rounded-full bg-black/20 hover:bg-black/35 backdrop-blur-md text-white flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        {/* ================= HERO GIÁNG SINH RỰC RỠ: TUYẾT RƠI + ĐÈN MÀU + BỘ BA CHIBI + ÂM NHẠC ================= */}
        <div className="relative px-5 pt-6 pb-8 bg-gradient-to-br from-[#881322] via-[#B91C2C] to-[#124534] text-white text-center overflow-hidden">
          {/* Đụn tuyết trắng & nhũ băng đọng trên đỉnh thiệp */}
          <NoelSnowCap variant="darkGlass" icicles />

          {/* Dây đèn Giáng Sinh nhấp nháy trên vòm thiệp */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 inset-x-10 flex items-center justify-between z-10"
          >
            {[
              "#FDE047",
              "#4ADE80",
              "#38BDF8",
              "#FDE047",
              "#FB7185",
              "#4ADE80",
              "#FDE047",
            ].map((col, idx) => (
              <span
                key={idx}
                style={{
                  backgroundColor: col,
                  boxShadow: `0 0 10px 2px ${col}`,
                  animationDelay: `${idx * 0.28}s`,
                }}
                className="w-2 h-2.5 rounded-full animate-noel-twinkle"
              />
            ))}
          </div>

          {/* Hiệu ứng bông tuyết trắng rơi trực tiếp bên trong Popup */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 overflow-hidden z-10"
          >
            {POPUP_SNOWFLAKES.map((sf, idx) =>
              sf.crystal ? (
                <span
                  key={idx}
                  style={
                    {
                      left: sf.left,
                      top: "-12px",
                      fontSize: `${sf.size}px`,
                      animationDelay: sf.delay,
                      "--snow-dur": sf.dur,
                      "--snow-dx": sf.dx,
                    } as React.CSSProperties
                  }
                  className="absolute text-white/85 leading-none animate-popup-snow"
                >
                  ❄
                </span>
              ) : (
                <span
                  key={idx}
                  style={
                    {
                      left: sf.left,
                      top: "-10px",
                      width: `${sf.size}px`,
                      height: `${sf.size}px`,
                      animationDelay: sf.delay,
                      "--snow-dur": sf.dur,
                      "--snow-dx": sf.dx,
                    } as React.CSSProperties
                  }
                  className="absolute rounded-full bg-white/80 blur-[0.3px] animate-popup-snow"
                />
              )
            )}
          </div>

          {/* Ánh sáng ấm lễ hội phía sau nhân vật */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 w-56 h-40 rounded-full bg-[#FDE047]/22 blur-2xl"
          />

          <div className="relative z-20 flex flex-col items-center">
            {/* Thanh Âm Nhạc Giáng Sinh tương tác ngay đầu thiệp */}
            <div className="flex items-center gap-1.5 mb-2">
              <span className="px-2.5 py-0.5 rounded-full bg-black/22 backdrop-blur-md border border-white/20 text-[10px] font-bold tracking-wide text-[#FFF9DF]">
                🎄 {getFormattedVietnameseDate()}
              </span>

              <button
                type="button"
                onClick={handleTogglePopupMusic}
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border transition cursor-pointer ${
                  isAnyMusicActive
                    ? "bg-[#FDE047] text-[#102848] border-[#FEF08A] shadow-[0_0_14px_rgba(253,224,71,0.55)]"
                    : "bg-white/18 hover:bg-white/28 text-white border-white/30"
                }`}
                title={
                  isAnyMusicActive
                    ? "Đang phát giai điệu Giáng Sinh (Bấm để tắt)"
                    : "Bấm để ngân vang nhạc chuông Giáng Sinh"
                }
              >
                {isAnyMusicActive ? (
                  <>
                    <Volume2 className="w-3 h-3 text-rose-700 animate-pulse" />
                    <span>
                      {chillMusicPlaying ? "Nhạc Chill Noel" : "Jingle Bells ♪"}
                    </span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3 h-3" />
                    <span>Bật nhạc Noel</span>
                  </>
                )}
              </button>
            </div>

            {/* Bộ Ba Chibi Cute: Cây thông & Quà + Gà Mặc Áo Len + Người Tuyết */}
            <NoelCuteChibiTrioSvg musicActive={isAnyMusicActive} />

            <h2 className="text-xl sm:text-[22px] font-extrabold mt-1 leading-snug tracking-tight drop-shadow-xs">
              {getNoelGreeting()}, {firstName}!
            </h2>
            <p className="text-xs text-white/90 mt-1 max-w-[330px] leading-relaxed">
              Chúc bạn một mùa lễ hội ấm áp, tràn ngập tiếng cười và bùng nổ cảm
              hứng cùng đại gia đình An Viet Media ❄️✨
            </p>
          </div>

          {/* Đường đồi tuyết trắng lượn mềm nối xuống thân thiệp */}
          <svg
            viewBox="0 0 440 32"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute bottom-0 inset-x-0 w-full h-6 text-white fill-current pointer-events-none z-20"
          >
            <path d="M0,16 C95,36 195,-4 305,17 C360,28 405,21 440,11 L440,32 L0,32 Z" />
          </svg>
        </div>

        {/* ================= THÂN THIỆP: LỜI NHẮC SỨC KHỎE MÙA ĐÔNG + NÚT NHỎ XINH ================= */}
        <div className="px-5 pt-1.5 pb-5 space-y-3.5 bg-white">
          <div className="relative rounded-2xl bg-gradient-to-br from-[#FFF8F8] via-[#F4FBFB] to-[#FFFBEB] border border-[#E3EFF1] p-3.5 shadow-2xs">
            <div className="flex items-center justify-center gap-1.5 mb-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/70 text-[10px] font-extrabold uppercase tracking-wider">
                <HeartPulse className="w-3 h-3 text-rose-500" />
                Nhắn nhủ giữ ấm & sức khỏe mùa Noel
              </span>
            </div>

            <p className="text-xs sm:text-[12.5px] font-semibold text-[#102848]/90 leading-relaxed text-center">
              “{healthItem.quote}”
            </p>

            {/* 3 chip cute nhắc nhở mùa đông */}
            <div className="mt-2.5 pt-2 border-t border-[#EAEFF0] flex flex-wrap items-center justify-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#E2F1F2] text-[10px] font-bold text-[#102848]/80">
                <Utensils className="w-2.5 h-2.5 text-rose-500" />
                Ăn bữa nóng
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#E2F1F2] text-[10px] font-bold text-[#102848]/80">
                <Droplets className="w-2.5 h-2.5 text-[#36A6AA]" />
                Uống nước ấm
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#E2F1F2] text-[10px] font-bold text-[#102848]/80">
                🧣 Quàng ấm cổ
              </span>
            </div>
          </div>

          {/* Tùy chọn tự bật Playlist Nhạc Chill Noel khi đóng popup vào web */}
          {currentTrack && !chillMusicPlaying && (
            <button
              type="button"
              onClick={() => setStartChillOnEnter((v) => !v)}
              className={`w-full py-1.5 px-3 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                startChillOnEnter
                  ? "bg-[#EEF9FA] border-[#B9E6E9] text-[#0E7490]"
                  : "bg-slate-50 border-slate-200/80 text-slate-500"
              }`}
            >
              <Music2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {startChillOnEnter
                  ? `Tự bật Nhạc Chill (${currentTrack.title}) khi vào trang`
                  : "Không tự bật Playlist Nhạc Chill khi đóng thiệp"}
              </span>
              <span
                className={`ml-auto w-3.5 h-3.5 rounded-full flex items-center justify-center text-[9px] font-black ${
                  startChillOnEnter
                    ? "bg-[#15803D] text-white"
                    : "bg-slate-200 text-transparent"
                }`}
              >
                ✓
              </span>
            </button>
          )}

          {/* Hai nút hành động nhỏ gọn, xinh xắn */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleEnterFestiveSpace}
              className="btn-water-shimmer h-9 px-4 rounded-full bg-gradient-to-r from-[#C81E2B] via-[#DC2626] to-[#15803D] hover:brightness-105 text-white text-xs font-extrabold shadow-sm shadow-rose-600/25 inline-flex items-center gap-1.5 transition transform active:scale-95 cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5 text-[#FEF08A]" />
              <span>Đón Giáng Sinh ấm áp</span>
              <Snowflake className="w-3 h-3 text-[#BAE6FD]" />
            </button>

            <button
              type="button"
              onClick={handleGoToOracle}
              className="h-9 px-4 rounded-full bg-[#102848] hover:bg-[#193B68] text-white text-xs font-bold shadow-2xs inline-flex items-center gap-1.5 transition transform active:scale-95 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-[#F4D03F]" />
              <span>Gieo quẻ hôm nay</span>
              <Sparkles className="w-3 h-3 text-[#FDE047]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
