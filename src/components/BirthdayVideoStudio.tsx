"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { BirthdayInfo } from "@/lib/birthdays";
import { BirthdayWish, UserProfile } from "@/types";
import {
  Download,
  Film,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Volume2,
  VolumeX,
} from "lucide-react";

interface BirthdayVideoStudioProps {
  birthdayInfo: BirthdayInfo;
  wishes: (BirthdayWish & { authorName: string })[];
  onPublishToFeed: () => Promise<void>;
}

type VideoThemeKey = "avm-cyan" | "avm-navy" | "avm-festive";

const THEMES: Record<
  VideoThemeKey,
  { name: string; bg1: string; bg2: string; accent: string; chip: string }
> = {
  "avm-cyan": {
    name: "Xanh Ngọc An Viet",
    bg1: "#102848",
    bg2: "#4DC0C4",
    accent: "#F4D03F",
    chip: "#E6F7F8",
  },
  "avm-navy": {
    name: "Navy Sang Trọng",
    bg1: "#0B1D36",
    bg2: "#1F4F78",
    accent: "#4DC0C4",
    chip: "#DCEEFF",
  },
  "avm-festive": {
    name: "Tiệc Sinh Nhật Rực Rỡ",
    bg1: "#102848",
    bg2: "#229CA3",
    accent: "#FFD166",
    chip: "#FFF8DB",
  },
};

const DURATION_SEC = 14;

// Giai điệu Happy Birthday (tần số Hz & độ dài nhịp) phát bằng Web Audio API 100% miễn phí
const HAPPY_BIRTHDAY_MELODY: [number, number][] = [
  [261.63, 0.35], [261.63, 0.2], [293.66, 0.55], [261.63, 0.55], [349.23, 0.55], [329.63, 1.0],
  [261.63, 0.35], [261.63, 0.2], [293.66, 0.55], [261.63, 0.55], [392.00, 0.55], [349.23, 1.0],
  [261.63, 0.35], [261.63, 0.2], [523.25, 0.55], [440.00, 0.55], [349.23, 0.55], [329.63, 0.55], [293.66, 0.9],
  [466.16, 0.35], [466.16, 0.2], [440.00, 0.55], [349.23, 0.55], [392.00, 0.55], [349.23, 1.2],
];

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

export function BirthdayVideoStudio({
  birthdayInfo,
  wishes,
  onPublishToFeed,
}: BirthdayVideoStudioProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const avatarImgRef = useRef<HTMLImageElement | null>(null);

  const [themeKey, setThemeKey] = useState<VideoThemeKey>("avm-cyan");
  const [isPlaying, setIsPlaying] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [publishedToast, setPublishedToast] = useState(false);

  const particlesRef = useRef(
    Array.from({ length: 48 }, (_, i) => ({
      x: ((i * 97) % 1280),
      y: ((i * 53) % 720),
      size: 6 + (i % 8),
      speed: 28 + (i % 5) * 14,
      angle: (i * 0.7) % (Math.PI * 2),
      color: i % 3 === 0 ? "#F4D03F" : i % 3 === 1 ? "#FFFFFF" : "#8EE8EB",
    }))
  );

  // Load logo và avatar để vẽ trực tiếp vào Canvas
  useEffect(() => {
    const logo = new Image();
    logo.crossOrigin = "anonymous";
    logo.src = "/logo-mark.png";
    logo.onload = () => {
      logoImgRef.current = logo;
    };
  }, []);

  useEffect(() => {
    const av = new Image();
    av.crossOrigin = "anonymous";
    av.src = birthdayInfo.user.avatarUrl;
    av.onload = () => {
      avatarImgRef.current = av;
    };
  }, [birthdayInfo.user.avatarUrl]);

  const stopAudio = useCallback(() => {
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  const startMelodyAudio = useCallback(
    (forRecording: boolean): MediaStreamAudioDestinationNode | null => {
      stopAudio();
      if (muted && !forRecording) return null;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.22;

      let dest: MediaStreamAudioDestinationNode | null = null;
      if (forRecording) {
        dest = ctx.createMediaStreamDestination();
        masterGain.connect(dest);
      }
      if (!muted) {
        masterGain.connect(ctx.destination);
      }

      let offset = ctx.currentTime + 0.15;
      HAPPY_BIRTHDAY_MELODY.forEach(([freq, dur]) => {
        const osc = ctx.createOscillator();
        const noteGain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, offset);

        noteGain.gain.setValueAtTime(0.001, offset);
        noteGain.gain.exponentialRampToValueAtTime(0.85, offset + 0.04);
        noteGain.gain.exponentialRampToValueAtTime(0.001, offset + dur * 0.95);

        osc.connect(noteGain);
        noteGain.connect(masterGain);
        osc.start(offset);
        osc.stop(offset + dur);
        offset += dur * 0.96;
      });

      return dest;
    },
    [muted, stopAudio]
  );

  const renderFrame = useCallback(
    (tSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const W = canvas.width;
      const H = canvas.height;
      const theme = THEMES[themeKey];

      // 1. Nền Gradient động theo hệ màu An Viet Media
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, theme.bg1);
      grad.addColorStop(1, theme.bg2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Các vòng ánh sáng mềm (Bokeh)
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(200 + Math.sin(tSec * 0.8) * 35, 160, 190, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.arc(1080 + Math.cos(tSec * 0.7) * 35, 560, 220, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Pháo giấy (Confetti) chuyển động liên tục
      particlesRef.current.forEach((p, idx) => {
        const py = (p.y + tSec * p.speed) % (H + 40) - 20;
        const px = p.x + Math.sin(tSec * 1.8 + idx) * 26;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.angle + tSec * 1.6);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.72;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
        ctx.restore();
      });

      // Header watermark nhỏ xuyên suốt video
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      drawRoundedRect(ctx, 44, 34, 240, 42, 21);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "700 18px 'Be Vietnam Pro', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("AN VIET MEDIA HUB", 164, 61);
      ctx.restore();

      // ================= SCENE 1: INTRO LOGO (0s - 3.2s) =================
      if (tSec < 3.2) {
        const p = easeOutCubic(tSec / 1.1);
        const fadeOut = tSec > 2.6 ? 1 - (tSec - 2.6) / 0.6 : 1;

        ctx.save();
        ctx.globalAlpha = p * fadeOut;

        // Vòng tròn trắng chứa logo An Viet Media
        const badgeR = 104 * (0.75 + 0.25 * p);
        ctx.fillStyle = "#FFFFFF";
        ctx.shadowColor = "rgba(0,0,0,0.22)";
        ctx.shadowBlur = 28;
        ctx.beginPath();
        ctx.arc(W / 2, H / 2 - 65, badgeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        if (logoImgRef.current) {
          const s = badgeR * 1.55;
          ctx.drawImage(
            logoImgRef.current,
            W / 2 - s / 2,
            H / 2 - 65 - s / 2,
            s,
            s
          );
        }

        ctx.textAlign = "center";
        ctx.fillStyle = theme.accent;
        ctx.font = "800 24px 'Be Vietnam Pro', system-ui, sans-serif";
        ctx.fillText(
          "ĐẠI GIA ĐÌNH AN VIET MEDIA TRÂN TRỌNG GỬI TẶNG",
          W / 2,
          H / 2 + 100 + (1 - p) * 20
        );

        ctx.fillStyle = "#FFFFFF";
        ctx.font = "800 52px 'Be Vietnam Pro', system-ui, sans-serif";
        ctx.fillText(
          "VIDEO CHÚC MỪNG SINH NHẬT 🎉",
          W / 2,
          H / 2 + 168 + (1 - p) * 24
        );
        ctx.restore();
      }

      // ================= SCENE 2: NHÂN VẬT CHÍNH (3.2s - 7.2s) =================
      else if (tSec < 7.2) {
        const localT = tSec - 3.2;
        const p = easeOutCubic(localT / 0.9);
        const fadeOut = localT > 3.4 ? 1 - (localT - 3.4) / 0.6 : 1;

        ctx.save();
        ctx.globalAlpha = p * fadeOut;

        // Khung avatar tròn phát sáng
        const cx = W / 2;
        const cy = 245;
        const radius = 108;

        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 12, localT * 1.4, localT * 1.4 + Math.PI * 1.5);
        ctx.stroke();

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.clip();
        if (avatarImgRef.current) {
          ctx.drawImage(
            avatarImgRef.current,
            cx - radius,
            cy - radius,
            radius * 2,
            radius * 2
          );
        } else {
          ctx.fillStyle = "#4DC0C4";
          ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
        }
        ctx.restore();

        // Chữ Happy Birthday + Tên thành viên
        ctx.textAlign = "center";
        ctx.fillStyle = theme.accent;
        ctx.font = "800 28px 'Be Vietnam Pro', system-ui, sans-serif";
        ctx.fillText(
          `🎂 HAPPY BIRTHDAY • ${birthdayInfo.formattedDate}`,
          cx,
          422 + (1 - p) * 18
        );

        ctx.fillStyle = "#FFFFFF";
        ctx.font = "800 66px 'Be Vietnam Pro', system-ui, sans-serif";
        ctx.fillText(
          birthdayInfo.user.fullName,
          cx,
          498 + (1 - p) * 22
        );

        // Thẻ vai trò + tuổi mới
        const badgeText = birthdayInfo.turningAge
          ? `${birthdayInfo.user.jobTitle} • Chào đón tuổi ${birthdayInfo.turningAge}!`
          : birthdayInfo.user.jobTitle;

        ctx.fillStyle = "rgba(255,255,255,0.18)";
        drawRoundedRect(ctx, cx - 280, 535, 560, 52, 26);
        ctx.fill();
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "600 22px 'Be Vietnam Pro', system-ui, sans-serif";
        ctx.fillText(badgeText, cx, 568);

        ctx.restore();
      }

      // ================= SCENE 3: LỜI CHÚC TỪ ĐỒNG NGHIỆP (7.2s - 11.2s) =================
      else if (tSec < 11.2) {
        const localT = tSec - 7.2;
        const p = easeOutCubic(localT / 0.8);
        const fadeOut = localT > 3.4 ? 1 - (localT - 3.4) / 0.6 : 1;

        ctx.save();
        ctx.globalAlpha = p * fadeOut;

        ctx.textAlign = "center";
        ctx.fillStyle = theme.accent;
        ctx.font = "800 24px 'Be Vietnam Pro', system-ui, sans-serif";
        ctx.fillText("💌 LỜI CHÚC TỪ ĐỒNG NGHIỆP AN VIET MEDIA", W / 2, 132);

        const displayWishes =
          wishes.length > 0
            ? wishes.slice(0, 3)
            : [
                {
                  id: "default-1",
                  authorName: "Team An Viet Media",
                  message: `Chúc ${birthdayInfo.user.fullName} tuổi mới thật nhiều sức khỏe, niềm vui và bùng nổ sáng tạo!`,
                },
              ];

        const cardW = 920;
        const startX = (W - cardW) / 2;

        displayWishes.forEach((w, idx) => {
          const itemP = easeOutCubic((localT - idx * 0.25) / 0.65);
          const y = 175 + idx * 155 + (1 - itemP) * 28;
          ctx.save();
          ctx.globalAlpha = itemP * fadeOut;

          ctx.fillStyle = "rgba(255,255,255,0.95)";
          ctx.shadowColor = "rgba(16,40,72,0.18)";
          ctx.shadowBlur = 18;
          drawRoundedRect(ctx, startX, y, cardW, 130, 22);
          ctx.fill();
          ctx.shadowBlur = 0;

          // Thanh màu nhấn bên trái card
          ctx.fillStyle = theme.accent;
          drawRoundedRect(ctx, startX, y, 10, 130, 6);
          ctx.fill();

          ctx.textAlign = "left";
          ctx.fillStyle = "#102848";
          ctx.font = "800 22px 'Be Vietnam Pro', system-ui, sans-serif";
          ctx.fillText(`“ ${w.authorName}`, startX + 34, y + 40);

          ctx.fillStyle = "#294666";
          ctx.font = "500 21px 'Be Vietnam Pro', system-ui, sans-serif";
          const lines = wrapTextLines(ctx, w.message, cardW - 68, 2);
          lines.forEach((line, lIdx) => {
            ctx.fillText(line, startX + 34, y + 78 + lIdx * 30);
          });
          ctx.restore();
        });

        ctx.restore();
      }

      // ================= SCENE 4: OUTRO CHÚC MỪNG (11.2s - 14s) =================
      else {
        const localT = tSec - 11.2;
        const p = easeOutCubic(localT / 0.8);

        ctx.save();
        ctx.globalAlpha = p;

        if (logoImgRef.current) {
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.arc(W / 2, 200, 68, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(logoImgRef.current, W / 2 - 52, 200 - 52, 104, 104);
        }

        ctx.textAlign = "center";
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "800 54px 'Be Vietnam Pro', system-ui, sans-serif";
        ctx.fillText(
          `Chúc ${birthdayInfo.user.fullName.split(" ").slice(-2).join(" ")}`,
          W / 2,
          360
        );
        ctx.fillStyle = theme.accent;
        ctx.font = "800 44px 'Be Vietnam Pro', system-ui, sans-serif";
        ctx.fillText("Tuổi mới rực rỡ & vạn sự như ý! ✨", W / 2, 428);

        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.font = "600 22px 'Be Vietnam Pro', system-ui, sans-serif";
        ctx.fillText(
          "From An Viet Media with Love 💙",
          W / 2,
          520
        );
        ctx.restore();
      }

      // Thanh tiến trình dưới đáy khung hình
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(0, H - 8, W, 8);
      ctx.fillStyle = theme.accent;
      ctx.fillRect(0, H - 8, W * Math.min(1, tSec / DURATION_SEC), 8);
    },
    [birthdayInfo, wishes, themeKey]
  );

  // Vẽ khung poster mặc định (giây thứ 4.2 — hiện đẹp avatar + tên thành viên)
  useEffect(() => {
    if (!isPlaying && !isRecording) {
      const timer = setTimeout(() => {
        renderFrame(progress > 0 ? progress * DURATION_SEC : 4.2);
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [renderFrame, isPlaying, isRecording, progress]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      stopAudio();
    };
  }, [stopAudio]);

  function stopPlayback() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    stopAudio();
    setIsPlaying(false);
  }

  function startPlayback(fromStart = false) {
    if (isRecording) return;
    stopPlayback();

    const startOffsetSec = fromStart || progress >= 0.99 ? 0 : progress * DURATION_SEC;
    if (startOffsetSec === 0) {
      confetti({
        particleCount: 70,
        spread: 75,
        origin: { y: 0.6 },
        colors: ["#4DC0C4", "#102848", "#F4D03F", "#FFFFFF"],
      });
    }

    startMelodyAudio(false);
    setIsPlaying(true);

    const startTime = performance.now() - startOffsetSec * 1000;

    const step = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      if (elapsed >= DURATION_SEC) {
        renderFrame(DURATION_SEC);
        setProgress(1);
        stopPlayback();
        return;
      }
      renderFrame(elapsed);
      setProgress(elapsed / DURATION_SEC);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }

  // Xuất file video thật (.webm kèm âm thanh Happy Birthday) hoàn toàn miễn phí trên trình duyệt!
  async function handleExportVideo() {
    const canvas = canvasRef.current;
    if (!canvas || isRecording) return;
    stopPlayback();

    if (typeof MediaRecorder === "undefined") {
      alert("Trình duyệt hiện tại chưa hỗ trợ xuất video trực tiếp. Vui lòng dùng Chrome/Edge.");
      return;
    }

    setIsRecording(true);
    setProgress(0);

    const videoStream = canvas.captureStream(30);
    const audioDest = startMelodyAudio(true);

    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    if (audioDest) {
      tracks.push(...audioDest.stream.getAudioTracks());
    }
    const combinedStream = new MediaStream(tracks);

    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
      ? "video/webm;codecs=vp9,opus"
      : MediaRecorder.isTypeSupported("video/webm")
      ? "video/webm"
      : "";

    const recorder = mimeType
      ? new MediaRecorder(combinedStream, { mimeType })
      : new MediaRecorder(combinedStream);

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      stopAudio();
      setIsRecording(false);
      const blob = new Blob(chunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const safeName = birthdayInfo.user.fullName
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, "-")
        .toLowerCase();
      a.href = url;
      a.download = `chuc-mung-sinh-nhat-${safeName}-an-viet-media.webm`;
      a.click();
      URL.revokeObjectURL(url);
    };

    recorder.start(200);
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      if (elapsed >= DURATION_SEC) {
        renderFrame(DURATION_SEC);
        setProgress(1);
        recorder.stop();
        return;
      }
      renderFrame(elapsed);
      setProgress(elapsed / DURATION_SEC);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }

  async function handlePublish() {
    setPublishing(true);
    try {
      await onPublishToFeed();
      setPublishedToast(true);
      setTimeout(() => setPublishedToast(false), 3000);
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-[#DFF0F1] overflow-hidden shadow-sm">
      {/* Thanh tiêu đề Studio */}
      <div className="p-4 sm:p-5 border-b border-[#DFF0F1] flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4DC0C4]">
            <Film className="w-4 h-4" />
            Video chúc mừng sinh nhật
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-[#102848] mt-0.5">
            {birthdayInfo.user.fullName}
          </h3>
        </div>

        {/* Chọn mẫu màu video */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {(Object.keys(THEMES) as VideoThemeKey[]).map((key) => (
            <button
              key={key}
              type="button"
              disabled={isRecording}
              onClick={() => setThemeKey(key)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                themeKey === key
                  ? "bg-[#102848] text-white"
                  : "bg-[#F4FAFA] text-[#102848]/75 hover:bg-[#E6F7F8]"
              }`}
            >
              {THEMES[key].name}
            </button>
          ))}
        </div>
      </div>

      {/* Khung Video 16:9 HD */}
      <div className="relative bg-[#0B1C33] aspect-video w-full">
        <canvas
          ref={canvasRef}
          width={1280}
          height={720}
          className="w-full h-full object-contain block"
        />

        {isRecording && (
          <div className="absolute top-3 left-3 inline-flex items-center gap-2 bg-red-600/90 text-white text-xs font-bold px-3 py-1.5 rounded-full shadow animate-pulse">
            ● Đang xuất Video HD kèm nhạc nền ({Math.round(progress * 100)}%)...
          </div>
        )}

        {!isPlaying && !isRecording && (
          <button
            type="button"
            onClick={() => startPlayback(true)}
            className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-[#4DC0C4]/95 hover:bg-[#F4D03F] text-white hover:text-[#102848] flex items-center justify-center shadow-2xl transition transform hover:scale-105 cursor-pointer"
            title="Phát video chúc mừng"
          >
            <Play className="w-7 h-7 fill-current ml-1" />
          </button>
        )}
      </div>

      {/* Thanh điều khiển & Xuất file */}
      <div className="p-4 bg-[#F9FDFD] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isRecording}
            onClick={() => (isPlaying ? stopPlayback() : startPlayback(false))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#102848] hover:bg-[#1B3E6A] text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4" /> Tạm dừng
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" /> Phát video
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isRecording}
            onClick={() => startPlayback(true)}
            title="Phát lại từ đầu"
            className="p-2 rounded-xl border border-[#DFF0F1] bg-white hover:border-[#4DC0C4] text-[#102848] transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            title={muted ? "Bật nhạc chúc mừng" : "Tắt tiếng"}
            className="p-2 rounded-xl border border-[#DFF0F1] bg-white hover:border-[#4DC0C4] text-[#102848] transition cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-red-500" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#4DC0C4]" />
            )}
          </button>

          <span className="text-xs font-semibold text-[#102848]/60 ml-1">
            {Math.round(progress * DURATION_SEC)}s / {DURATION_SEC}s
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={isRecording}
            onClick={handleExportVideo}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            {isRecording ? "Đang xuất video..." : "Tải Video"}
          </button>

          <button
            type="button"
            disabled={publishing || isRecording}
            onClick={handlePublish}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFF8DB] hover:bg-[#F4D03F] text-[#102848] border border-[#F4D03F]/60 text-xs font-bold transition cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            {publishedToast ? "Đã đăng!" : "Đăng lên Bảng tin"}
          </button>
        </div>
      </div>
    </div>
  );
}
