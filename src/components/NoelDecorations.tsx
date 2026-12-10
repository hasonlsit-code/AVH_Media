"use client";

import React, { useEffect, useRef } from "react";

interface SnowflakeParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  alpha: number;
  rot: number;
  vRot: number;
  kind: "dot" | "crystal";
}

/**
 * Lớp Tuyết Rơi Đa Tầng 60fps toàn trang + Đụn tuyết mềm dưới chân màn hình
 * - Tự động tạm dừng khi ẩn tab trình duyệt để không tốn pin/CPU
 * - pointer-events-none tuyệt đối không cản trở bất kỳ thao tác bấm/cuộn nào
 */
export function NoelSnowfallOverlay({ enabled = true }: { enabled?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const count = width < 640 ? 52 : width < 1280 ? 84 : 110;
    const flakes: SnowflakeParticle[] = [];

    function createFlake(initialRandomY: boolean): SnowflakeParticle {
      const depth = Math.random(); // 0: xa, 1: gần
      const isCrystal = depth > 0.72;
      return {
        x: Math.random() * width,
        y: initialRandomY ? Math.random() * height : -18 - Math.random() * 40,
        r: isCrystal
          ? 4.2 + depth * 4.0
          : 1.4 + depth * 3.1,
        vy: 18 + depth * 40 + Math.random() * 14,
        vx: (Math.random() - 0.35) * 14,
        swayAmp: 12 + depth * 22,
        swayFreq: 0.55 + Math.random() * 0.85,
        phase: Math.random() * Math.PI * 2,
        alpha: isCrystal ? 0.65 + depth * 0.3 : 0.38 + depth * 0.48,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.85,
        kind: isCrystal ? "crystal" : "dot",
      };
    }

    for (let i = 0; i < count; i++) {
      flakes.push(createFlake(true));
    }

    function drawCrystalSnowflake(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      radius: number,
      rot: number,
      alpha: number
    ) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      c.lineWidth = Math.max(1, radius * 0.17);
      c.lineCap = "round";

      for (let arm = 0; arm < 6; arm++) {
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, -radius);
        // Nhánh xương cá nhỏ trên mỗi cánh bông tuyết
        const b1 = -radius * 0.56;
        const bLen = radius * 0.32;
        c.moveTo(0, b1);
        c.lineTo(-bLen * 0.72, b1 - bLen * 0.62);
        c.moveTo(0, b1);
        c.lineTo(bLen * 0.72, b1 - bLen * 0.62);
        c.stroke();
        c.rotate(Math.PI / 3);
      }
      c.restore();
    }

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let paused = document.hidden;

    function handleResize() {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }

    function handleVis() {
      paused = document.hidden;
    }

    window.addEventListener("resize", handleResize);
    document.addEventListener("visibilitychange", handleVis);

    const render = (ts: number) => {
      rafId = requestAnimationFrame(render);
      if (paused) {
        lastTs = ts;
        return;
      }
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      elapsed += dt;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.vy * dt;
        f.x +=
          (f.vx +
            Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp * 0.75) *
          dt;
        f.rot += f.vRot * dt;

        if (f.y > height + 18) {
          Object.assign(f, createFlake(false));
        }
        if (f.x > width + 20) f.x = -18;
        if (f.x < -20) f.x = width + 18;

        if (f.kind === "crystal") {
          drawCrystalSnowflake(ctx, f.x, f.y, f.r, f.rot, f.alpha);
        } else {
          const grad = ctx.createRadialGradient(
            f.x,
            f.y,
            0,
            f.x,
            f.y,
            f.r * 1.35
          );
          grad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, f.alpha + 0.15)})`);
          grad.addColorStop(0.65, `rgba(232, 248, 255, ${f.alpha * 0.85})`);
          grad.addColorStop(1, "rgba(215, 242, 252, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVis);
    };
  }, [enabled]);

  return (
    <>
      {enabled && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="fixed inset-0 z-[38] pointer-events-none select-none"
        />
      )}

      {/* Lớp tuyết đọng mềm dưới chân màn hình (nơi chú Gà mặc áo len đi dạo) */}
      <div
        aria-hidden="true"
        className="hidden lg:block fixed bottom-0 inset-x-0 h-5 z-[25] pointer-events-none select-none overflow-hidden"
      >
        <svg
          viewBox="0 0 1440 36"
          preserveAspectRatio="none"
          className="w-full h-full drop-shadow-[0_-3px_8px_rgba(148,208,228,0.45)]"
        >
          <path
            d="M0,22 C110,8 210,28 340,17 C470,6 580,27 720,16 C860,5 975,27 1110,16 C1235,6 1345,25 1440,14 L1440,36 L0,36 Z"
            fill="#E3F4FA"
            opacity="0.82"
          />
          <path
            d="M0,26 C135,14 260,31 410,21 C560,11 670,30 825,20 C970,11 1120,29 1270,19 C1355,14 1405,24 1440,21 L1440,36 L0,36 Z"
            fill="#FFFFFF"
            opacity="0.96"
          />
        </svg>
      </div>
    </>
  );
}

/**
 * Lớp tuyết đọng tự nhiên phủ trên nóc các thẻ Bento / Widget ("ở các nơi có tuyết")
 */
export function NoelSnowCap({
  variant = "wide",
  icicles = false,
  className = "",
}: {
  variant?: "wide" | "compact" | "darkGlass";
  icicles?: boolean;
  className?: string;
}) {
  const shadowFill =
    variant === "darkGlass" ? "rgba(186, 230, 253, 0.55)" : "#D7EEF6";
  const snowFill =
    variant === "darkGlass" ? "rgba(248, 253, 255, 0.92)" : "#FFFFFF";

  if (variant === "compact") {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none select-none absolute top-0 inset-x-0 h-3.5 z-10 overflow-hidden ${className}`}
      >
        <svg
          viewBox="0 0 320 20"
          preserveAspectRatio="none"
          className="w-full h-full"
        >
          <path
            d="M0,0 L320,0 L320,10 C288,16 254,6 216,12 C176,18 140,7 96,13 C56,18 24,8 0,12 Z"
            fill={shadowFill}
          />
          <path
            d="M0,0 L320,0 L320,7.5 C286,13.5 254,4.5 216,9.5 C176,15 140,5 96,10.5 C56,15 24,5.5 0,9.5 Z"
            fill={snowFill}
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none absolute top-0 inset-x-0 ${
        icicles ? "h-5" : "h-4"
      } z-10 overflow-hidden ${className}`}
    >
      <svg
        viewBox="0 0 640 28"
        preserveAspectRatio="none"
        className="w-full h-full"
      >
        {/* Lớp bóng băng xanh nhạt dưới rìa tuyết */}
        <path
          d={
            icicles
              ? "M0,0 L640,0 L640,12 C618,17 606,12 598,22 C591,13 564,8 528,14 C490,20 462,9 428,14 C404,17 396,25 389,14 C354,8 318,18 274,12 C230,6 196,18 156,13 C138,11 131,24 123,13 C88,8 44,17 0,11 Z"
              : "M0,0 L640,0 L640,11 C585,18 532,7 472,13 C410,19 354,7 290,13 C226,19 168,7 104,13 C56,18 24,9 0,12 Z"
          }
          fill={shadowFill}
        />
        {/* Lớp tuyết trắng tinh phủ bên trên */}
        <path
          d={
            icicles
              ? "M0,0 L640,0 L640,9 C618,14 606,9 598,18 C591,10 564,5.5 528,11 C490,16.5 462,6.5 428,11 C404,14 396,21 389,11 C354,5.5 318,14.5 274,9 C230,4 196,14.5 156,10 C138,8.5 131,19.5 123,10 C88,5.5 44,13.5 0,8.5 Z"
              : "M0,0 L640,0 L640,8.5 C585,15 532,4.5 472,10 C410,15.5 354,4.5 290,10 C226,15.5 168,4.5 104,10 C56,14.5 24,6.5 0,9.5 Z"
          }
          fill={snowFill}
        />
      </svg>
    </div>
  );
}

/**
 * Dây đèn vàng & châu Giáng Sinh lung linh treo dọc mép dưới thanh Header
 */
export function NoelFairyLightsGarland() {
  const bulbs = [
    { color: "#EF4444", glow: "rgba(239,68,68,0.65)", delay: "0s" },
    { color: "#FACC15", glow: "rgba(250,204,21,0.75)", delay: "0.4s" },
    { color: "#22C55E", glow: "rgba(34,197,94,0.65)", delay: "0.8s" },
    { color: "#38BDF8", glow: "rgba(56,189,248,0.7)", delay: "1.2s" },
    { color: "#F97316", glow: "rgba(249,115,22,0.7)", delay: "0.3s" },
    { color: "#FACC15", glow: "rgba(250,204,21,0.75)", delay: "0.9s" },
    { color: "#EF4444", glow: "rgba(239,68,68,0.65)", delay: "1.4s" },
    { color: "#22C55E", glow: "rgba(34,197,94,0.65)", delay: "0.2s" },
    { color: "#38BDF8", glow: "rgba(56,189,248,0.7)", delay: "0.7s" },
    { color: "#FACC15", glow: "rgba(250,204,21,0.75)", delay: "1.1s" },
    { color: "#EF4444", glow: "rgba(239,68,68,0.65)", delay: "0.5s" },
    { color: "#22C55E", glow: "rgba(34,197,94,0.65)", delay: "1.3s" },
    { color: "#FACC15", glow: "rgba(250,204,21,0.75)", delay: "0.15s" },
    { color: "#38BDF8", glow: "rgba(56,189,248,0.7)", delay: "0.95s" },
  ];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute left-0 right-0 -bottom-[11px] h-3.5 overflow-hidden z-20"
    >
      {/* Sợi dây thông mảnh uốn võng */}
      <svg
        viewBox="0 0 1400 18"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
      >
        <path
          d="M0,2 Q50,12 100,2 T200,2 T300,2 T400,2 T500,2 T600,2 T700,2 T800,2 T900,2 T1000,2 T1100,2 T1200,2 T1300,2 T1400,2"
          fill="none"
          stroke="#1E5631"
          strokeWidth="1.5"
          opacity="0.55"
        />
      </svg>

      {/* Các bóng đèn Noel nhấp nháy êm dịu */}
      <div className="relative max-w-[1540px] mx-auto h-full px-6 flex items-start justify-between">
        {bulbs.map((b, idx) => (
          <span
            key={idx}
            style={{
              backgroundColor: b.color,
              boxShadow: `0 0 9px 2px ${b.glow}`,
              animationDelay: b.delay,
            }}
            className={`mt-[3px] w-2 h-2.5 rounded-b-full rounded-t-[2px] animate-noel-twinkle ${
              idx % 2 === 1 ? "hidden sm:inline-block" : "inline-block"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Chiếc mũ Ông Già Noel tí hon đội nghiêng đáng yêu trên góc Logo An Viet Media
 */
export function NoelSantaHatBadge({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 30"
      aria-hidden="true"
      className={`pointer-events-none select-none drop-shadow-[0_2px_3px_rgba(16,40,72,0.28)] ${className}`}
    >
      {/* Thân mũ đỏ rủ sang phải */}
      <path
        d="M5,21 C7,9 17,3 27,8 C30,10 31,14 29,17 C25,13 18,15 15,21 Z"
        fill="#DC2626"
      />
      <path
        d="M8,19 C10,10 17,6 24,9"
        fill="none"
        stroke="#F87171"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Viền lông trắng xốp của mũ */}
      <rect
        x="3"
        y="19"
        width="22"
        height="6.5"
        rx="3.2"
        fill="#FFFFFF"
        stroke="#E2E8F0"
        strokeWidth="0.8"
      />
      {/* Quả bông trắng tròn ở chóp mũ */}
      <circle
        cx="30"
        cy="17"
        r="4.2"
        fill="#FFFFFF"
        stroke="#E2E8F0"
        strokeWidth="0.8"
      />
    </svg>
  );
}
