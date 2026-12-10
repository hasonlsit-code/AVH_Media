"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { useUi } from "@/components/ui/Dialogs";
import { formatChatTime } from "@/lib/birthdays";
import { NoelSnowCap } from "@/components/NoelDecorations";
import { RotateCcw, Send, Settings, Snowflake, X } from "lucide-react";

interface AiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

interface DirtParticle {
  id: number;
  dx: number;
  dyPeak: number;
  dyEnd: number;
  rot: number;
  size: number;
  color: string;
  rounded: boolean;
}

interface DirtBurst {
  id: number;
  x: number;
  y: number;
  particles: DirtParticle[];
}

const GUIDE_STARTERS = [
  "Cách đổi ảnh đại diện & ẩn ngày sinh?",
  "Làm sao tạo nhóm chat riêng?",
  "Hướng dẫn nghe nhạc & gửi yêu cầu hỗ trợ Admin",
];

const MASCOT_SIZE = 64;
const WALK_SPEED_PX_PER_SEC = 40;
const GRAVITY_PX_PER_SEC2 = 2350;

const DIRT_COLORS = [
  "#FFFFFF",
  "#E0F7FA",
  "#BAE6FD",
  "#F0FDFA",
  "#FFFFFF",
  "#7DD3FC",
];

function getGroundY() {
  if (typeof window === "undefined") return 600;
  const bottomSafe = window.innerWidth < 1024 ? 72 : 12;
  return Math.max(72, window.innerHeight - MASCOT_SIZE - bottomSafe);
}

function createDirtBurst(
  id: number,
  centerX: number,
  groundBottomY: number,
  intensity: number
): DirtBurst {
  const spread = 0.75 + intensity * 0.75; // 0.75 -> 1.5
  const particles: DirtParticle[] = [];
  // 6 hạt bắn sang trái, 6 hạt bắn sang phải
  for (let i = 0; i < 12; i++) {
    const side = i < 6 ? -1 : 1;
    const rank = (i % 6) + 1;
    const dx = side * (16 + rank * 11 + Math.random() * 14) * spread;
    const dyPeak = -(20 + Math.random() * 32) * spread;
    const dyEnd = 6 + Math.random() * 10;
    const rot = side * (70 + Math.random() * 140);
    const size = 4 + Math.round(Math.random() * 5);
    particles.push({
      id: i,
      dx: Math.round(dx),
      dyPeak: Math.round(dyPeak),
      dyEnd: Math.round(dyEnd),
      rot: Math.round(rot),
      size,
      color: DIRT_COLORS[i % DIRT_COLORS.length],
      rounded: i % 3 !== 0,
    });
  }
  return { id, x: centerX, y: groundBottomY, particles };
}

function ChickenSvg({
  walking,
  dragging,
  falling,
  justLanded,
  complaining,
  facingRight,
}: {
  walking: boolean;
  dragging: boolean;
  falling: boolean;
  justLanded: boolean;
  complaining: boolean;
  facingRight: boolean;
}) {
  const wingClass = falling
    ? "chicken-wing-panic"
    : walking || dragging
    ? "chicken-wing-flap"
    : "";

  const legAClass =
    dragging || falling ? "chicken-dangle" : walking ? "chicken-leg-a" : "";
  const legBClass =
    dragging || falling ? "chicken-dangle" : walking ? "chicken-leg-b" : "";

  return (
    <div className={justLanded ? "chicken-land-squash" : ""}>
      <svg
        viewBox="0 0 80 80"
        className="w-16 h-16 drop-shadow-[0_6px_10px_rgba(16,40,72,0.22)] select-none pointer-events-none"
        style={{
          transform: `${facingRight ? "scaleX(-1)" : "scaleX(1)"} ${
            falling ? "rotate(10deg)" : ""
          }`,
          transition: "transform 160ms ease",
        }}
      >
        {/* Bóng đổ mặt đất (mờ nhỏ đi khi gà ở trên không) */}
        <ellipse
          cx="41"
          cy="73"
          rx={dragging || falling ? 11 : 19}
          ry={dragging || falling ? 2.6 : 4.5}
          fill="#102848"
          opacity={dragging || falling ? 0.1 : 0.22}
        />

        {/* Chân trái & phải */}
        <g className={legAClass}>
          <path
            d="M35 58 L33 69 M33 69 L28 70 M33 69 L34 71 M33 69 L37 70"
            stroke="#F59E0B"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </g>
        <g className={legBClass}>
          <path
            d="M47 58 L48 69 M48 69 L43 70 M48 69 L49 71 M48 69 L53 70"
            stroke="#EA580C"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </g>

        {/* Thân gà mặc áo len Noel, quàng khăn ấm & đội mũ len chóp bông */}
        <g className={walking ? "chicken-body-bob" : ""}>
          {/* Đuôi nhỏ phía sau */}
          <path
            d="M57 42 Q68 33 67 44 Q71 45 64 52 Q61 54 55 52 Z"
            fill="#FFFDF5"
            stroke="#102848"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />

          {/* Mào đỏ nhỏ lộ ra phía trước mũ len */}
          <path
            d="M25 22 C23 14, 30 12, 32 18 C33 13, 38 14, 37 20 Z"
            fill="#EF4444"
            stroke="#102848"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />

          {/* Thân & đầu tròn mập trắng kem */}
          <path
            d="M21 37 C21 23, 32 18, 42 20 C52 22, 60 32, 59 45 C58 56, 49 62, 38 62 C27 62, 20 53, 21 37 Z"
            fill="#FFFDF6"
            stroke="#102848"
            strokeWidth="2.6"
          />

          {/* Mũ len Noel đỏ rủ chóp bông trắng ấm áp */}
          <path
            d="M30 20 C33 8.5, 46 6.5, 55 15 C57.2 17, 56.5 20, 53.5 21 L49.5 22.5 Z"
            fill="#DC2626"
            stroke="#102848"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M34 17 C37 11, 44 10, 50 14"
            fill="none"
            stroke="#FCA5A5"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.75"
          />
          {/* Viền lông cừu trắng xốp của mũ len */}
          <path
            d="M28.5 21 C34 17.8, 44.5 18.8, 51.5 23.2 C50.5 25.8, 48 26.2, 45.2 25 C40 23, 33.5 23, 29.2 24.4 C27.4 23.8, 27.2 21.8, 28.5 21 Z"
            fill="#FFFFFF"
            stroke="#102848"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Cục bông trắng tròn lắc lư ở chóp mũ */}
          <circle
            cx="56.2"
            cy="18.2"
            r="4.1"
            fill="#FFFFFF"
            stroke="#102848"
            strokeWidth="2"
          />

          {/* Áo len đan Giáng Sinh ấm cúng ôm trọn bụng gà */}
          <path
            d="M20.8 43.8 Q39.5 48.2 58.9 43.8 C58.2 55.6, 49.2 62, 38 62 C27 62, 20.3 53.5, 20.8 43.8 Z"
            fill="#DC2626"
            stroke="#102848"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Họa tiết thổ cẩm Bắc Âu đan зиг-заг trắng - vàng trên áo len */}
          <path
            d="M23.5 52.2 L27.5 49.6 L31.5 52.2 L35.5 49.6 L39.5 52.2 L43.5 49.6 L47.5 52.2 L51.5 49.6 L55.5 52.2"
            fill="none"
            stroke="#FFFBEB"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="31.5" cy="55.2" r="1.2" fill="#FDE047" />
          <circle cx="39.5" cy="55.6" r="1.3" fill="#FDE047" />
          <circle cx="47.5" cy="55.2" r="1.2" fill="#FDE047" />
          {/* Gấu áo len bo lông trắng ấm dưới bụng */}
          <path
            d="M26 59.2 Q38.5 62.4 51.5 58.8"
            fill="none"
            stroke="#FFFDF7"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Khăn len quàng cổ dày sọc Xanh Thông - Đỏ - Kem */}
          <path
            d="M21.2 42.8 C29 47.4, 47.5 47.4, 57.6 42.6 C58.2 45.2, 57.2 47.2, 55.2 47.8 C45.5 51.2, 29.5 50.8, 21.4 46.8 Z"
            fill="#15803D"
            stroke="#102848"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Các vạch sọc đỏ & kem trên khăn quàng */}
          <path
            d="M27 44.6 L26.2 48.3 M35 45.8 L34.6 49.6 M43.5 45.8 L43.5 49.6 M51.5 44.6 L52 48.2"
            stroke="#FDE047"
            strokeWidth="2.1"
            strokeLinecap="round"
          />

          {/* Đuôi khăn len rủ bên hông đung đưa theo nhịp bước */}
          <g className={walking ? "chicken-scarf-flutter" : ""}>
            <path
              d="M46.5 46.5 C48.2 50.5, 49.2 54.5, 47.5 57.8 L53.2 57.2 C54.5 53.8, 53.8 49.8, 51.8 46.2 Z"
              fill="#15803D"
              stroke="#102848"
              strokeWidth="1.9"
              strokeLinejoin="round"
            />
            <path
              d="M47.8 52.2 L53.3 51.7"
              stroke="#EF4444"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            {/* Tua rua len trắng ở gấu khăn */}
            <path
              d="M48 58 L47.5 60.2 M50.3 57.8 L50.2 60.1 M52.6 57.5 L53 59.8"
              stroke="#FFFBEB"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </g>

          {/* Tay áo len bo cổ tay & đầu cánh vàng ấm thò ra vẫy */}
          <g className={wingClass}>
            <path
              d="M38.5 41.2 C47.5 40.2, 54.5 45.6, 50.8 52.2 C47 56.8, 38.2 55, 37 49.2 C36.1 44.5, 37 42, 38.5 41.2 Z"
              fill="#B91C1C"
              stroke="#102848"
              strokeWidth="2.1"
            />
            {/* Phần chóp cánh lông kem thò ra khỏi ống tay áo len */}
            <path
              d="M45.5 44.2 C51.2 45.2, 53.4 49.2, 50.6 52.4 C47.8 55.4, 43.2 54.6, 41.8 51.5 Z"
              fill="#FEF3C7"
              stroke="#102848"
              strokeWidth="1.9"
            />
            <path
              d="M41.8 51.2 Q44.2 47.2 46.2 44.2"
              fill="none"
              stroke="#FFFDF7"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>

          {/* Mỏ gà cam */}
          <path
            d="M22 35 L12 38 L22 42 Z"
            fill="#F59E0B"
            stroke="#102848"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Tích đỏ */}
          <path
            d="M20 42 C18 46, 22 48, 24 44"
            fill="#EF4444"
            stroke="#102848"
            strokeWidth="1.8"
            strokeLinecap="round"
          />

          {/* Mắt (tròn to khi rơi hoặc chau mày dỗi khi vừa bị thả!) */}
          <circle
            cx="29"
            cy="33"
            r={falling || complaining ? 4 : 3.4}
            fill="#102848"
          />
          <circle cx="28" cy="31.8" r="1.2" fill="#FFFFFF" />
          {complaining && (
            <path
              d="M24 27 L34 29.5"
              stroke="#102848"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          )}

          {/* Má hồng */}
          <ellipse
            cx="33.5"
            cy="38.5"
            rx="3.4"
            ry="2.1"
            fill="#FDA4AF"
            opacity="0.85"
          />
        </g>
      </svg>
    </div>
  );
}

/**
 * Avatar chú Gà mặc áo len đỏ & đội mũ Noel thu nhỏ dùng cho khung chat & trang Trợ lý AI
 */
export function CozyWinterChickenAvatar({
  sizeClass = "w-8 h-8",
}: {
  sizeClass?: string;
}) {
  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br from-[#FFF8EC] via-[#E6F7F8] to-[#D9F2F7] border border-white/80 shadow-2xs flex items-center justify-center shrink-0 overflow-hidden`}
    >
      <svg viewBox="10 6 60 60" className="w-full h-full">
        {/* Mào đỏ nhỏ */}
        <path
          d="M25 22 C23 14, 30 12, 32 18 C33 13, 38 14, 37 20 Z"
          fill="#EF4444"
          stroke="#102848"
          strokeWidth="2"
        />
        {/* Đầu & thân gà */}
        <path
          d="M21 37 C21 23, 32 18, 42 20 C52 22, 60 32, 59 45 C58 56, 49 62, 38 62 C27 62, 20 53, 21 37 Z"
          fill="#FFFDF6"
          stroke="#102848"
          strokeWidth="2.4"
        />
        {/* Mũ len Noel */}
        <path
          d="M30 20 C33 8.5, 46 6.5, 55 15 C57 17, 56 20, 53.5 21 L49.5 22.5 Z"
          fill="#DC2626"
          stroke="#102848"
          strokeWidth="2"
        />
        <path
          d="M28.5 21 C34 17.8, 44.5 18.8, 51.5 23.2 C50.5 25.8, 48 26.2, 45.2 25 C40 23, 33.5 23, 29.2 24.4 Z"
          fill="#FFFFFF"
          stroke="#102848"
          strokeWidth="1.9"
        />
        <circle cx="56" cy="18.2" r="3.8" fill="#FFFFFF" stroke="#102848" strokeWidth="1.9" />
        {/* Áo len đỏ Noel */}
        <path
          d="M20.8 43.8 Q39.5 48.2 58.9 43.8 C58.2 55.6, 49.2 62, 38 62 C27 62, 20.3 53.5, 20.8 43.8 Z"
          fill="#DC2626"
          stroke="#102848"
          strokeWidth="2.2"
        />
        <path
          d="M24 52 L28 49.5 L32 52 L36 49.5 L40 52 L44 49.5 L48 52 L52 49.5 L55 52"
          fill="none"
          stroke="#FFFBEB"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Khăn quàng xanh thông */}
        <path
          d="M21.2 42.8 C29 47.4, 47.5 47.4, 57.6 42.6 C58.2 45.2, 57.2 47.2, 55.2 47.8 C45.5 51.2, 29.5 50.8, 21.4 46.8 Z"
          fill="#15803D"
          stroke="#102848"
          strokeWidth="2"
        />
        {/* Mỏ & mắt */}
        <path d="M22 35 L13 38 L22 42 Z" fill="#F59E0B" stroke="#102848" strokeWidth="2" />
        <circle cx="29" cy="33" r="3.4" fill="#102848" />
        <circle cx="28" cy="31.8" r="1.2" fill="#FFFFFF" />
        <ellipse cx="33.5" cy="38.5" rx="3.2" ry="2" fill="#FDA4AF" opacity="0.88" />
      </svg>
    </div>
  );
}

export function ChickenBotMascot() {
  const { currentUser, setActiveTab } = useApp();
  const { confirm, toast } = useUi();

  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [facingRight, setFacingRight] = useState(false); // false = đi từ phải qua trái
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isFalling, setIsFalling] = useState(false);
  const [justLanded, setJustLanded] = useState(false);
  const [isComplaining, setIsComplaining] = useState(false);
  const [dirtBursts, setDirtBursts] = useState<DirtBurst[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  // State chatbox
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [assistantName, setAssistantName] = useState("Gà Đồng Hành");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [forceNewNext, setForceNewNext] = useState(false);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const posRef = useRef({ x: 0, y: 0 });
  const dirRef = useRef<-1 | 1>(-1); // -1: phải -> trái, 1: trái -> phải
  const hoveredRef = useRef(false);
  const draggingRef = useRef(false);
  const fallingRef = useRef(false);
  const velYRef = useRef(0);
  const fallStartYRef = useRef(0);
  const landingPauseUntilRef = useRef(0);
  const openRef = useRef(false);
  const burstSeqRef = useRef(0);
  const complainTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragMetaRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  } | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    hoveredRef.current = isHovered;
  }, [isHovered]);

  useEffect(() => {
    draggingRef.current = isDragging;
  }, [isDragging]);

  useEffect(() => {
    openRef.current = isOpen;
  }, [isOpen]);

  const triggerDirtSplash = useCallback((x: number, groundY: number, fallHeight: number) => {
    const intensity = Math.min(1, Math.max(0.25, fallHeight / 260));
    const id = ++burstSeqRef.current;
    const burst = createDirtBurst(
      id,
      x + MASCOT_SIZE / 2,
      groundY + MASCOT_SIZE - 6,
      intensity
    );
    setDirtBursts((prev) => [...prev, burst]);
    setJustLanded(true);
    setIsComplaining(true);
    if (complainTimerRef.current) clearTimeout(complainTimerRef.current);
    complainTimerRef.current = setTimeout(() => {
      setIsComplaining(false);
    }, 2800);
    setTimeout(() => setJustLanded(false), 340);
    setTimeout(() => {
      setDirtBursts((prev) => prev.filter((b) => b.id !== id));
    }, 640);
  }, []);

  useEffect(() => {
    return () => {
      if (complainTimerRef.current) clearTimeout(complainTimerRef.current);
    };
  }, []);

  // Khởi tạo vị trí ban đầu luôn sát mặt đất góc dưới phải + xử lý resize
  useEffect(() => {
    const initX = Math.max(12, window.innerWidth - MASCOT_SIZE - 20);
    const groundY = getGroundY();
    posRef.current = { x: initX, y: groundY };
    setPos({ x: initX, y: groundY });
    setMounted(true);

    function handleResize() {
      const maxX = Math.max(12, window.innerWidth - MASCOT_SIZE - 12);
      const nextGroundY = getGroundY();
      const clampedX = Math.min(Math.max(12, posRef.current.x), maxX);
      const nextY =
        draggingRef.current || fallingRef.current
          ? Math.min(posRef.current.y, nextGroundY)
          : nextGroundY;
      posRef.current = { x: clampedX, y: nextY };
      setPos({ x: clampedX, y: nextY });
    }

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Vòng lặp 60fps: Rơi tự do khi bị kéo lên cao & đi dạo dọc mặt đất dưới đáy màn hình
  useEffect(() => {
    if (!mounted) return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const groundY = getGroundY();

      if (fallingRef.current && !draggingRef.current) {
        velYRef.current += GRAVITY_PX_PER_SEC2 * dt;
        let nextY = posRef.current.y + velYRef.current * dt;

        if (nextY >= groundY) {
          nextY = groundY;
          const fallHeight = Math.max(0, groundY - fallStartYRef.current);
          fallingRef.current = false;
          velYRef.current = 0;
          setIsFalling(false);
          posRef.current = { x: posRef.current.x, y: nextY };
          setPos({ x: posRef.current.x, y: nextY });

          if (fallHeight >= 16) {
            landingPauseUntilRef.current = ts + 2800;
            triggerDirtSplash(posRef.current.x, groundY, fallHeight);
          }
        } else {
          posRef.current = { x: posRef.current.x, y: nextY };
          setPos({ x: posRef.current.x, y: nextY });
        }
      } else if (
        !draggingRef.current &&
        !hoveredRef.current &&
        !openRef.current &&
        ts >= landingPauseUntilRef.current
      ) {
        const minX = 12;
        const maxX = Math.max(minX, window.innerWidth - MASCOT_SIZE - 12);
        let nextX =
          posRef.current.x + dirRef.current * WALK_SPEED_PX_PER_SEC * dt;

        if (nextX <= minX) {
          nextX = minX;
          if (dirRef.current !== 1) {
            dirRef.current = 1;
            setFacingRight(true);
          }
        } else if (nextX >= maxX) {
          nextX = maxX;
          if (dirRef.current !== -1) {
            dirRef.current = -1;
            setFacingRight(false);
          }
        }

        posRef.current = { x: nextX, y: groundY };
        setPos({ x: nextX, y: groundY });
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [mounted, triggerDirtSplash]);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch("/api/ai/chat", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setConfigured(Boolean(data.configured));
      if (data.assistantName) setAssistantName(data.assistantName);
      setSessionId(data.activeSessionId || null);
      setForceNewNext(Boolean(data.autoStartedNewSession));
      setMessages(data.messages || []);
      setHasLoaded(true);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && !hasLoaded) {
      loadHistory();
    }
  }, [isOpen, hasLoaded, loadHistory]);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, sending, isOpen]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setIsOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!currentUser || !mounted) return null;

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fallingRef.current = false;
    velYRef.current = 0;
    setIsFalling(false);
    setIsComplaining(false);
    if (complainTimerRef.current) clearTimeout(complainTimerRef.current);
    dragMetaRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      offsetX: e.clientX - posRef.current.x,
      offsetY: e.clientY - posRef.current.y,
      moved: false,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;

    const dx = e.clientX - meta.startClientX;
    const dy = e.clientY - meta.startClientY;
    if (!meta.moved && Math.hypot(dx, dy) > 6) {
      meta.moved = true;
      setIsDragging(true);
      setIsHovered(false);
    }

    if (meta.moved) {
      const groundY = getGroundY();
      const maxX = Math.max(8, window.innerWidth - MASCOT_SIZE - 8);
      const nextX = Math.min(Math.max(8, e.clientX - meta.offsetX), maxX);
      const nextY = Math.min(Math.max(64, e.clientY - meta.offsetY), groundY);
      posRef.current = { x: nextX, y: nextY };
      setPos({ x: nextX, y: nextY });
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const meta = dragMetaRef.current;
    if (!meta || meta.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    const wasDrag = meta.moved;
    dragMetaRef.current = null;
    setIsDragging(false);

    if (!wasDrag) {
      setIsOpen((v) => !v);
      return;
    }

    // Nếu người dùng kéo gà lên cao hơn mặt đất -> kích hoạt rơi tự do xuống mặt đất + đất bắn 2 bên!
    const groundY = getGroundY();
    if (posRef.current.y < groundY - 6) {
      fallStartYRef.current = posRef.current.y;
      velYRef.current = 0;
      fallingRef.current = true;
      setIsFalling(true);
    } else {
      posRef.current = { x: posRef.current.x, y: groundY };
      setPos({ x: posRef.current.x, y: groundY });
    }
  }

  async function sendPrompt(rawText: string) {
    const content = rawText.trim();
    if (!content || sending || !configured) return;

    const tempId = `tmp-${Date.now()}`;
    const optimistic: AiMessage = {
      id: tempId,
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimistic]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: content,
          sessionId,
          newSession: forceNewNext || !sessionId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setInput(content);
        toast(data.error || "Trợ lý AI không phản hồi.", "error");
        return;
      }

      if (data.session?.id) {
        setSessionId(data.session.id);
        setForceNewNext(false);
      }

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempId),
        data.userMessage,
        data.assistantMessage,
      ]);
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setInput(content);
      toast("Không thể kết nối tới Trợ lý AI.", "error");
    } finally {
      setSending(false);
    }
  }

  async function handleResetChat() {
    if (messages.length === 0) return;
    const ok = await confirm({
      title: "Bắt đầu phiên trò chuyện mới?",
      message:
        "Phiên hiện tại vẫn được lưu trong Lịch sử phiên ở mục Trợ lý AI để bạn xem lại bất kỳ lúc nào.",
      confirmText: "Mở phiên mới",
    });
    if (!ok) return;
    setMessages([]);
    setSessionId(null);
    setForceNewNext(true);
    toast("Đã mở phiên trò chuyện mới!", "success");
  }

  // Tính tọa độ Chatbox mở ngay phía trên chú gà
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const boxW = Math.min(365, vw - 24);
  const boxH = Math.min(460, Math.round(vh * 0.72));
  const boxLeft = Math.min(
    Math.max(12, pos.x + MASCOT_SIZE / 2 - boxW / 2),
    Math.max(12, vw - boxW - 12)
  );
  const boxTop = Math.max(68, pos.y - boxH - 12);

  const tooltipAlignClass =
    pos.x < 95
      ? "left-0"
      : pos.x > vw - 165
      ? "right-0"
      : "left-1/2 -translate-x-1/2";

  const isWalking =
    !isDragging &&
    !isFalling &&
    !justLanded &&
    !isComplaining &&
    !isHovered &&
    !isOpen;

  return (
    <>
      {/* Hiệu ứng đất & bụi bắn lên 2 bên khi chú gà rơi chạm đất */}
      {dirtBursts.map((burst) => (
        <div
          key={burst.id}
          style={{ left: `${burst.x}px`, top: `${burst.y}px` }}
          className="fixed z-40 pointer-events-none"
        >
          {/* 2 đám mây tuyết trắng xốp phồng sang trái & phải khi chạm thảm tuyết */}
          <span className="dust-puff-left absolute -left-4 -top-2 w-6 h-4 rounded-full bg-white/95 ring-1 ring-sky-200/75 blur-[0.5px]" />
          <span className="dust-puff-right absolute -right-4 -top-2 w-6 h-4 rounded-full bg-white/95 ring-1 ring-sky-200/75 blur-[0.5px]" />

          {/* Các hạt đất, sỏi nhỏ, mẩu cỏ bay parabol 2 bên */}
          {burst.particles.map((p) => (
            <span
              key={p.id}
              style={
                {
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  backgroundColor: p.color,
                  "--dx": `${p.dx}px`,
                  "--dy-peak": `${p.dyPeak}px`,
                  "--dy-end": `${p.dyEnd}px`,
                  "--rot": `${p.rot}deg`,
                } as React.CSSProperties
              }
              className={`dirt-particle absolute -left-1 -top-1 ${
                p.rounded ? "rounded-full" : "rounded-[2px]"
              } shadow-xs`}
            />
          ))}
        </div>
      ))}

      {/* Chú Gà Chatbot luôn đi dạo dưới mặt đất; kéo lên cao thả ra sẽ rơi tự do */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Mở khung trò chuyện với Gà Đồng Hành"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setIsOpen((v) => !v);
          }
        }}
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          touchAction: "none",
        }}
        className={`fixed z-40 w-16 h-16 flex items-center justify-center select-none ${
          isDragging ? "cursor-grabbing scale-110" : "cursor-grab"
        }`}
      >
        {/* Bong bóng chữ: ưu tiên câu dỗi khi vừa bị rớt xuống tuyết, hoặc câu chào ấm áp mùa Noel */}
        {!isDragging && !isFalling && !isOpen && isComplaining ? (
          <div
            className={`absolute -top-12 ${tooltipAlignClass} whitespace-nowrap px-3 py-1.5 rounded-2xl bg-[#FFF8DB] border border-amber-400 text-[#102848] text-xs font-extrabold shadow-lg pointer-events-none animate-fade-in`}
          >
            Á lạnh tuiii!! Tuyết dính áo len mới rùi ❄️
            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-[#FFF8DB] border-r border-b border-amber-400 rotate-45" />
          </div>
        ) : (
          isHovered &&
          !isDragging &&
          !isFalling &&
          !isOpen && (
            <div
              className={`absolute -top-12 ${tooltipAlignClass} whitespace-nowrap px-3 py-1.5 rounded-2xl bg-white border border-[#4DC0C4] text-[#102848] text-xs font-extrabold shadow-lg pointer-events-none animate-fade-in`}
            >
              Mặc áo ấm rùi nè! Bảo gì hỏ, nói ik 🧣🎄
              <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-white border-r border-b border-[#4DC0C4] rotate-45" />
            </div>
          )
        )}

        <ChickenSvg
          walking={isWalking}
          dragging={isDragging}
          falling={isFalling}
          justLanded={justLanded}
          complaining={isComplaining}
          facingRight={facingRight}
        />
      </div>

      {/* Chatbox vừa đủ mở ra khi click vào chú gà */}
      {isOpen && (
        <div
          style={{
            left: `${boxLeft}px`,
            top: `${boxTop}px`,
            width: `${boxW}px`,
            height: `${boxH}px`,
          }}
          className="fixed z-50 bg-white rounded-3xl border border-[#CBE5E7] shadow-2xl overflow-hidden flex flex-col"
        >
          {/* Header Chatbox phủ lớp tuyết đọng mùa Noel */}
          <div className="relative px-4 pt-3.5 pb-3 bg-gradient-to-r from-[#102848] via-[#18485E] to-[#991B1B] text-white flex items-center justify-between gap-2 shrink-0">
            <NoelSnowCap variant="darkGlass" icicles />
            <div className="flex items-center gap-2.5 min-w-0">
              <CozyWinterChickenAvatar sizeClass="w-9 h-9" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate flex items-center gap-1.5">
                  <span className="truncate">{assistantName}</span>
                  <Snowflake className="w-3 h-3 text-[#BAE6FD] shrink-0 animate-spin [animation-duration:12s]" />
                </div>
                <div className="text-[10px] text-[#E0F7FA] truncate">
                  Áo len ấm Noel • Hướng dẫn & trò chuyện
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetChat}
                  disabled={sending}
                  title="Cuộc trò chuyện mới"
                  className="p-1.5 rounded-xl hover:bg-white/15 text-white/85 transition cursor-pointer disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Đóng khung chat"
                className="p-1.5 rounded-xl hover:bg-white/15 text-white/85 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Nội dung hội thoại */}
          <div className="flex-1 overflow-y-auto p-3.5 bg-[#F6FBFB] space-y-2.5">
            {loadingHistory ? (
              <div className="h-full flex items-center justify-center text-xs text-[#102848]/55">
                Đang tải...
              </div>
            ) : !configured ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <div className="text-3xl mb-2">🐔</div>
                <p className="text-xs font-bold text-[#102848]">
                  Trợ lý AI chưa được cấu hình API Key
                </p>
                {currentUser.role === "admin" && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      setActiveTab("admin");
                    }}
                    className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4DC0C4] text-white text-xs font-bold cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    Cấu hình ngay
                  </button>
                )}
              </div>
            ) : messages.length === 0 ? (
              <div className="py-3 text-center space-y-3">
                <div className="flex justify-center">
                  <CozyWinterChickenAvatar sizeClass="w-14 h-14" />
                </div>
                <div>
                  <p className="text-xs font-extrabold text-[#102848]">
                    Giáng Sinh ấm áp! Bảo gì hỏ, nói liên tục ik 🧣🎄
                  </p>
                  <p className="text-[11px] text-[#102848]/65 mt-1 leading-relaxed">
                    Gà đã mặc áo len ấm sẵn sàng hướng dẫn mọi tính năng trên
                    An Viet Media và tâm sự mùa đông cùng bạn.
                  </p>
                </div>
                <div className="space-y-1.5 text-left">
                  {GUIDE_STARTERS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendPrompt(q)}
                      className="w-full px-3 py-2 rounded-xl bg-white hover:bg-[#E6F7F8] border border-[#DFF0F1] text-[11px] font-semibold text-[#102848] transition cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg) => {
                  const isUser = msg.role === "user";
                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2 ${
                        isUser ? "flex-row-reverse" : ""
                      }`}
                    >
                      {!isUser && (
                        <CozyWinterChickenAvatar sizeClass="w-6 h-6" />
                      )}
                      <div
                        className={`max-w-[82%] flex flex-col ${
                          isUser ? "items-end" : "items-start"
                        }`}
                      >
                        <div
                          className={`px-3 py-2 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap break-words ${
                            isUser
                              ? "bg-[#4DC0C4] text-white rounded-br-sm"
                              : "bg-white text-[#102848] border border-[#DFF0F1] rounded-bl-sm"
                          }`}
                        >
                          {msg.content}
                        </div>
                        <span className="text-[9px] text-[#102848]/45 mt-0.5 px-1">
                          {formatChatTime(msg.createdAt)}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {sending && (
                  <div className="flex items-end gap-2">
                    <CozyWinterChickenAvatar sizeClass="w-6 h-6" />
                    <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-white border border-[#DFF0F1] flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#4DC0C4] animate-bounce [animation-delay:-0.2s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#4DC0C4] animate-bounce [animation-delay:-0.1s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#4DC0C4] animate-bounce" />
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={endRef} />
          </div>

          {/* Ô nhập tin nhắn */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(input);
            }}
            className="p-2.5 bg-white border-t border-[#DFF0F1] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={!configured || sending}
              placeholder="Hỏi cách dùng hoặc nhắn gì đó..."
              className="flex-1 px-3.5 py-2 rounded-full bg-[#F4FAFA] border border-[#DFF0F1] focus:border-[#4DC0C4] focus:bg-white text-xs focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!configured || sending || !input.trim()}
              className="w-9 h-9 rounded-full bg-[#4DC0C4] hover:bg-[#36A6AA] text-white flex items-center justify-center shadow-xs transition cursor-pointer disabled:opacity-45 shrink-0"
              title="Gửi"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
