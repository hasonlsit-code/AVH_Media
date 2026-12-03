/**
 * Bộ dựng video chúc mừng sinh nhật vẽ trực tiếp trên Canvas.
 * Mỗi phong cách (style) có nền, kiểu chữ, khung ảnh và hiệu ứng riêng.
 */

export type VideoStyleKey = "luxury" | "party" | "pastel" | "cinematic" | "brand";
export type VideoFormatKey = "landscape" | "portrait" | "square";

export const VIDEO_FORMATS: Record<
  VideoFormatKey,
  { label: string; hint: string; width: number; height: number }
> = {
  landscape: { label: "Ngang 16:9", hint: "YouTube, Facebook", width: 1280, height: 720 },
  portrait: { label: "Dọc 9:16", hint: "Reels, TikTok, Story", width: 720, height: 1280 },
  square: { label: "Vuông 1:1", hint: "Bảng tin, Zalo", width: 1080, height: 1080 },
};

const FONT_DISPLAY_SERIF = "'Playfair Display', Georgia, serif";
const FONT_SCRIPT = "'Dancing Script', 'Brush Script MT', cursive";
const FONT_HEAVY = "'Montserrat', 'Be Vietnam Pro', system-ui, sans-serif";
const FONT_BODY = "'Be Vietnam Pro', system-ui, sans-serif";

/** Các font cần tải xong trước khi vẽ / xuất video */
export const VIDEO_FONT_SPECS = [
  `italic 700 48px ${FONT_DISPLAY_SERIF}`,
  `700 48px ${FONT_DISPLAY_SERIF}`,
  `700 48px ${FONT_SCRIPT}`,
  `900 48px ${FONT_HEAVY}`,
  `800 48px ${FONT_BODY}`,
  `500 48px ${FONT_BODY}`,
];

interface Theme {
  name: string;
  description: string;
  swatch: [string, string, string];
  headlineFont: (size: number) => string;
  nameFont: (size: number) => string;
  bodyFont: (size: number, weight?: number) => string;
  kickerFont: (size: number) => string;
  uppercaseName: boolean;
  text: string;
  muted: string;
  accent: string;
  /** Dùng nhũ vàng gradient thay cho màu accent phẳng */
  goldText: boolean;
  textShadow: string | null;
  kicker: string;
}

export const VIDEO_STYLES: Record<VideoStyleKey, Theme> = {
  luxury: {
    name: "Sang trọng",
    description: "Đen nhũ vàng, chữ serif, bụi vàng lấp lánh",
    swatch: ["#0B0906", "#D4AF37", "#F7E7A1"],
    headlineFont: (s) => `700 ${s}px ${FONT_SCRIPT}`,
    nameFont: (s) => `italic 700 ${s}px ${FONT_DISPLAY_SERIF}`,
    bodyFont: (s, w = 500) => `${w} ${s}px ${FONT_BODY}`,
    kickerFont: (s) => `600 ${s}px ${FONT_BODY}`,
    uppercaseName: false,
    text: "#FBF3DC",
    muted: "rgba(251,243,220,0.72)",
    accent: "#D4AF37",
    goldText: true,
    textShadow: "rgba(0,0,0,0.6)",
    kicker: "AN VIET MEDIA TRÂN TRỌNG GỬI TẶNG",
  },
  party: {
    name: "Tiệc rực rỡ",
    description: "Màu sắc bùng nổ, bóng bay, pháo giấy",
    swatch: ["#FF5E7E", "#FFB443", "#7B5CFF"],
    headlineFont: (s) => `900 ${s}px ${FONT_HEAVY}`,
    nameFont: (s) => `900 ${s}px ${FONT_HEAVY}`,
    bodyFont: (s, w = 600) => `${w} ${s}px ${FONT_BODY}`,
    kickerFont: (s) => `800 ${s}px ${FONT_HEAVY}`,
    uppercaseName: true,
    text: "#FFFFFF",
    muted: "rgba(255,255,255,0.92)",
    accent: "#FFFFFF",
    goldText: false,
    textShadow: "rgba(60,0,90,0.55)",
    kicker: "🎉 IT'S PARTY TIME 🎉",
  },
  pastel: {
    name: "Ngọt ngào",
    description: "Pastel hồng tím, trái tim bay, chữ viết tay",
    swatch: ["#FFD6E5", "#E6DBFF", "#D8F1FF"],
    headlineFont: (s) => `700 ${s}px ${FONT_SCRIPT}`,
    nameFont: (s) => `700 ${s}px ${FONT_SCRIPT}`,
    bodyFont: (s, w = 500) => `${w} ${s}px ${FONT_BODY}`,
    kickerFont: (s) => `700 ${s}px ${FONT_BODY}`,
    uppercaseName: false,
    text: "#6B3A5D",
    muted: "rgba(107,58,93,0.75)",
    accent: "#FF7FA8",
    goldText: false,
    textShadow: null,
    kicker: "💗 GỬI ĐẾN NGƯỜI ĐẶC BIỆT 💗",
  },
  cinematic: {
    name: "Điện ảnh",
    description: "Khung phim, ảnh tràn màn hình, chuyển cảnh chậm",
    swatch: ["#050505", "#3A3A3A", "#E8C27A"],
    headlineFont: (s) => `700 ${s}px ${FONT_DISPLAY_SERIF}`,
    nameFont: (s) => `700 ${s}px ${FONT_DISPLAY_SERIF}`,
    bodyFont: (s, w = 400) => `${w} ${s}px ${FONT_BODY}`,
    kickerFont: (s) => `500 ${s}px ${FONT_BODY}`,
    uppercaseName: true,
    text: "#F5F1E8",
    muted: "rgba(245,241,232,0.7)",
    accent: "#E8C27A",
    goldText: false,
    textShadow: "rgba(0,0,0,0.75)",
    kicker: "AN VIET MEDIA PRESENTS",
  },
  brand: {
    name: "An Viet Media",
    description: "Xanh ngọc – Navy thương hiệu, logo công ty",
    swatch: ["#102848", "#4DC0C4", "#F4D03F"],
    headlineFont: (s) => `800 ${s}px ${FONT_BODY}`,
    nameFont: (s) => `800 ${s}px ${FONT_BODY}`,
    bodyFont: (s, w = 500) => `${w} ${s}px ${FONT_BODY}`,
    kickerFont: (s) => `700 ${s}px ${FONT_BODY}`,
    uppercaseName: false,
    text: "#FFFFFF",
    muted: "rgba(255,255,255,0.82)",
    accent: "#F4D03F",
    goldText: false,
    textShadow: "rgba(8,24,48,0.45)",
    kicker: "ĐẠI GIA ĐÌNH AN VIET MEDIA",
  },
};

// ======================= Nội dung & dòng thời gian =======================

export interface VideoContent {
  fullName: string;
  shortName: string;
  dateLabel: string;
  jobTitle: string;
  ageLabel: string | null;
  headline: string;
  message: string;
  wishes: { author: string; message: string }[];
  avatar: HTMLImageElement | null;
  logo: HTMLImageElement | null;
  photos: HTMLImageElement[];
}

type SceneKind = "intro" | "name" | "photo" | "wishes" | "outro";

interface Scene {
  kind: SceneKind;
  start: number;
  dur: number;
  index: number;
}

export interface Timeline {
  scenes: Scene[];
  duration: number;
}

const OVERLAP = 0.6;

export function buildTimeline(content: Pick<VideoContent, "photos" | "wishes">): Timeline {
  const plan: { kind: SceneKind; dur: number; index?: number }[] = [
    { kind: "intro", dur: 3.4 },
    { kind: "name", dur: 4.4 },
    ...content.photos.map((_, i) => ({ kind: "photo" as const, dur: 3.2, index: i })),
  ];
  if (content.wishes.length > 0) {
    plan.push({ kind: "wishes", dur: 3 + Math.min(content.wishes.length, 4) * 1.1 });
  }
  plan.push({ kind: "outro", dur: 5 });

  const scenes: Scene[] = [];
  let t = 0;
  plan.forEach((p, i) => {
    scenes.push({ kind: p.kind, start: t, dur: p.dur, index: p.index ?? 0 });
    t += p.dur - (i < plan.length - 1 ? OVERLAP : 0);
  });
  return { scenes, duration: Math.round(t * 10) / 10 };
}

/** Thời điểm đẹp để làm ảnh xem trước (giữa cảnh tên nhân vật) */
export function posterTime(timeline: Timeline): number {
  const nameScene = timeline.scenes.find((s) => s.kind === "name");
  return nameScene ? nameScene.start + 2 : 1.5;
}

// ======================= Tiện ích vẽ =======================

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = clamp01(t);
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

/** Số giả ngẫu nhiên cố định theo seed (để hiệu ứng không nhảy lung tung giữa các khung hình) */
function rand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function heartPath(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3);
  ctx.closePath();
}

/** Vẽ ảnh phủ kín khung (object-fit: cover) kèm hiệu ứng zoom/pan Ken Burns */
function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  zoom = 1,
  panX = 0,
  panY = 0
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const scale = Math.max(w / iw, h / ih) * zoom;
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = x + (w - dw) / 2 + panX * (dw - w) * 0.5;
  const dy = y + (h - dh) / 2 + panY * (dh - h) * 0.5;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  font: (size: number) => string,
  start: number,
  min: number
): number {
  let size = start;
  ctx.font = font(size);
  while (size > min && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = font(size);
  }
  return size;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (let i = 0; i < words.length; i++) {
    const test = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last.trimEnd()}…`;
  }
  return lines;
}

function goldGradient(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, size: number, t: number) {
  const shift = ((t * 0.35) % 1) * w * 0.6;
  const g = ctx.createLinearGradient(x - w / 2 - shift, y - size, x + w / 2 - shift, y + size * 0.2);
  g.addColorStop(0, "#8C6A1C");
  g.addColorStop(0.35, "#F7E7A1");
  g.addColorStop(0.5, "#E9C866");
  g.addColorStop(0.7, "#B8901F");
  g.addColorStop(1, "#F2DC8C");
  return g;
}

/** Vẽ chữ căn giữa, hiện dần từng ký tự */
function drawRevealText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  progress: number,
  fill: string | CanvasGradient,
  { stagger = 0.06, rise = 18, letterSpacing = 0 }: { stagger?: number; rise?: number; letterSpacing?: number } = {}
) {
  const chars = Array.from(text.normalize("NFC"));
  const widths = chars.map((c) => ctx.measureText(c).width + letterSpacing);
  const total = widths.reduce((a, b) => a + b, 0) - letterSpacing;
  let x = cx - total / 2;
  const span = 1 + stagger * chars.length;
  ctx.save();
  ctx.textAlign = "left";
  ctx.fillStyle = fill;
  const baseAlpha = ctx.globalAlpha;
  chars.forEach((c, i) => {
    const local = clamp01(progress * span - i * stagger);
    const e = easeOutCubic(local);
    ctx.globalAlpha = baseAlpha * e;
    ctx.fillText(c, x, y + (1 - e) * rise);
    x += widths[i];
  });
  ctx.restore();
}

function setShadow(ctx: CanvasRenderingContext2D, color: string | null, blur: number, offsetY = 0) {
  if (!color) {
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    return;
  }
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = offsetY;
}

// ======================= Nền & hiệu ứng theo phong cách =======================

function drawBackground(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, key: VideoStyleKey) {
  const m = Math.min(W, H);
  ctx.save();
  switch (key) {
    case "luxury": {
      const g = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H / 2, Math.hypot(W, H) * 0.62);
      g.addColorStop(0, "#2B2213");
      g.addColorStop(0.5, "#130F08");
      g.addColorStop(1, "#040302");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // Vệt sáng quét chéo
      const sweep = ((t * 0.12) % 1.6) - 0.3;
      const sg = ctx.createLinearGradient(W * sweep - m * 0.4, 0, W * sweep + m * 0.4, H);
      sg.addColorStop(0, "rgba(247,231,161,0)");
      sg.addColorStop(0.5, "rgba(247,231,161,0.06)");
      sg.addColorStop(1, "rgba(247,231,161,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, W, H);
      // Bụi vàng bay lên
      for (let i = 0; i < 80; i++) {
        const sx = rand(i) * W + Math.sin(t * 0.5 + i) * 12;
        const sy = H + 10 - ((rand(i + 100) * (H + 20) + t * (12 + rand(i + 200) * 30)) % (H + 20));
        const size = (0.8 + rand(i + 300) * 2.4) * (m / 720);
        const tw = 0.25 + 0.75 * Math.abs(Math.sin(t * (1 + rand(i + 400) * 2) + i));
        ctx.globalAlpha = tw * 0.85;
        ctx.fillStyle = i % 4 === 0 ? "#FFF6D5" : "#E3C062";
        ctx.beginPath();
        ctx.arc(sx, sy, size, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "party": {
      // Dao động màu nhẹ quanh tông hồng – cam – tím (không trôi sang xanh lá)
      const h = Math.sin(t * 0.35) * 14;
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, `hsl(${(345 + h + 360) % 360}, 88%, 60%)`);
      g.addColorStop(0.5, `hsl(${18 + h}, 92%, 60%)`);
      g.addColorStop(1, `hsl(${265 + h}, 75%, 58%)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // Tia sáng xoay nhẹ phía sau
      ctx.globalAlpha = 0.09;
      ctx.translate(W / 2, H / 2);
      ctx.rotate(t * 0.08);
      ctx.fillStyle = "#FFFFFF";
      for (let i = 0; i < 12; i++) {
        ctx.rotate((Math.PI * 2) / 12);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.hypot(W, H), -m * 0.12);
        ctx.lineTo(Math.hypot(W, H), m * 0.12);
        ctx.closePath();
        ctx.fill();
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      // Bóng bay
      const balloonColors = ["#FFD23F", "#FF4F7B", "#3BCEAC", "#7B5CFF", "#FF8A3D", "#4DA8FF"];
      for (let i = 0; i < 9; i++) {
        const r = m * (0.045 + rand(i + 50) * 0.025);
        const bx = rand(i + 60) * W + Math.sin(t * 0.8 + i) * r * 0.6;
        const by = H + r * 4 - ((rand(i + 70) * (H + r * 8) + t * (30 + rand(i + 80) * 30)) % (H + r * 8));
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = "rgba(255,255,255,0.7)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bx, by + r * 1.2);
        ctx.quadraticCurveTo(bx + Math.sin(t * 2 + i) * r * 0.5, by + r * 2.2, bx, by + r * 3.2);
        ctx.stroke();
        ctx.fillStyle = balloonColors[i % balloonColors.length];
        ctx.beginPath();
        ctx.ellipse(bx, by, r, r * 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.beginPath();
        ctx.ellipse(bx - r * 0.35, by - r * 0.45, r * 0.2, r * 0.32, -0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Pháo giấy
      const confettiColors = ["#FFE14D", "#FFFFFF", "#3BCEAC", "#FF4F7B", "#4DA8FF"];
      for (let i = 0; i < 110; i++) {
        const size = (5 + rand(i + 500) * 8) * (m / 720);
        const cx = rand(i + 510) * W + Math.sin(t * 1.6 + i) * 24;
        const cy = ((rand(i + 520) * (H + 40) + t * (60 + rand(i + 530) * 90)) % (H + 40)) - 20;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * (2 + rand(i + 540) * 3) + i);
        ctx.scale(1, Math.cos(t * 3 + i));
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = confettiColors[i % confettiColors.length];
        if (i % 3 === 0) {
          ctx.beginPath();
          ctx.arc(0, 0, size * 0.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-size / 2, -size / 4, size, size / 2);
        }
        ctx.restore();
      }
      break;
    }
    case "pastel": {
      const g = ctx.createLinearGradient(0, 0, W * 0.3, H);
      g.addColorStop(0, "#FFE1EC");
      g.addColorStop(0.5, "#F0E6FF");
      g.addColorStop(1, "#DDF2FF");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // Bokeh mềm
      for (let i = 0; i < 16; i++) {
        const r = m * (0.06 + rand(i + 900) * 0.12);
        const bx = rand(i + 910) * W + Math.sin(t * 0.3 + i) * 30;
        const by = rand(i + 920) * H + Math.cos(t * 0.25 + i) * 30;
        const bg = ctx.createRadialGradient(bx, by, 0, bx, by, r);
        bg.addColorStop(0, "rgba(255,255,255,0.55)");
        bg.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Trái tim bay lên
      const heartColors = ["#FF9EBB", "#FFC2D4", "#C9B6FF", "#FFB3C7"];
      for (let i = 0; i < 18; i++) {
        const s = m * (0.025 + rand(i + 700) * 0.035);
        const hx = rand(i + 710) * W + Math.sin(t * 0.9 + i) * s * 1.5;
        const hy = H + s * 2 - ((rand(i + 720) * (H + s * 4) + t * (25 + rand(i + 730) * 30)) % (H + s * 4));
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = heartColors[i % heartColors.length];
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(Math.sin(t + i) * 0.25);
        heartPath(ctx, 0, -s / 2, s);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case "cinematic": {
      ctx.fillStyle = "#060608";
      ctx.fillRect(0, 0, W, H);
      break;
    }
    case "brand": {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, "#0E2442");
      g.addColorStop(0.55, "#1A4A68");
      g.addColorStop(1, "#3FB7BC");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 0.13;
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(W * 0.16 + Math.sin(t * 0.7) * 30, H * 0.2, m * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#F4D03F";
      ctx.beginPath();
      ctx.arc(W * 0.86 + Math.cos(t * 0.6) * 30, H * 0.8, m * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      const colors = ["#F4D03F", "#FFFFFF", "#8EE8EB"];
      for (let i = 0; i < 60; i++) {
        const size = (5 + (i % 7)) * (m / 720);
        const px = rand(i + 1200) * W + Math.sin(t * 1.6 + i) * 22;
        const py = ((rand(i + 1210) * (H + 40) + t * (28 + (i % 5) * 14)) % (H + 40)) - 20;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(i + t * 1.5);
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = colors[i % 3];
        ctx.fillRect(-size / 2, -size / 4, size, size * 0.55);
        ctx.restore();
      }
      break;
    }
  }
  ctx.restore();
}

function drawForeground(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, key: VideoStyleKey, logo: HTMLImageElement | null) {
  const m = Math.min(W, H);
  ctx.save();
  if (key === "luxury") {
    const inset = m * 0.035;
    ctx.strokeStyle = "rgba(212,175,55,0.75)";
    ctx.lineWidth = 2;
    ctx.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
    ctx.strokeStyle = "rgba(212,175,55,0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(inset + 7, inset + 7, W - inset * 2 - 14, H - inset * 2 - 14);
  }
  if (key === "cinematic") {
    // Vignette
    const v = ctx.createRadialGradient(W / 2, H / 2, m * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.7)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    // Hạt phim
    const frame = Math.floor(t * 24);
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = rand(frame * 7.13 + i) > 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.1)";
      ctx.fillRect(rand(frame + i * 3.1) * W, rand(frame * 1.7 + i * 5.3) * H, 2, 2);
    }
    // Vệt sáng ấm (light leak)
    const lx = W * (0.15 + 0.7 * ((Math.sin(t * 0.25) + 1) / 2));
    const leak = ctx.createRadialGradient(lx, 0, 0, lx, 0, m * 0.9);
    leak.addColorStop(0, "rgba(255,170,90,0.16)");
    leak.addColorStop(1, "rgba(255,170,90,0)");
    ctx.fillStyle = leak;
    ctx.fillRect(0, 0, W, H);
    // Viền đen kiểu màn ảnh rộng
    const bar = H * (W > H ? 0.085 : 0.06);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, bar);
    ctx.fillRect(0, H - bar, W, bar);
  }

  // Watermark An Viet Media
  const wmSize = m * 0.026;
  const pad = m * (key === "luxury" ? 0.07 : 0.045);
  const bottom = key === "cinematic" ? H * (W > H ? 0.085 : 0.06) + pad * 0.6 : pad;
  ctx.globalAlpha = 0.85;
  ctx.font = `700 ${wmSize}px ${FONT_BODY}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  const textColor = key === "pastel" ? "rgba(107,58,93,0.75)" : "rgba(255,255,255,0.85)";
  ctx.fillStyle = textColor;
  const label = "AN VIET MEDIA";
  const ly = H - bottom - wmSize * 0.5;
  ctx.fillText(label, W - pad, ly);
  if (logo) {
    const lw = ctx.measureText(label).width;
    const r = wmSize * 0.95;
    const lx = W - pad - lw - r - wmSize * 0.5;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(logo, lx - r * 0.8, ly - r * 0.8, r * 1.6, r * 1.6);
  }
  ctx.restore();
}

// ======================= Các cảnh =======================

interface SceneCtx {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  m: number;
  t: number;
  lt: number;
  p: number;
  key: VideoStyleKey;
  theme: Theme;
  content: VideoContent;
  portrait: boolean;
}

function themedFill(s: SceneCtx, x: number, y: number, w: number, size: number, fallback: string) {
  return s.theme.goldText ? goldGradient(s.ctx, x, y, w, size, s.t) : fallback;
}

function drawIntro(s: SceneCtx) {
  const { ctx, W, H, m, lt, theme, key, content } = s;
  const cy = H * (s.portrait ? 0.46 : 0.5);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  setShadow(ctx, theme.textShadow, 10);

  // Tiêu đề chính
  const headline = content.headline.trim() || "Happy Birthday";
  const text = key === "party" || key === "cinematic" ? headline.toUpperCase() : headline;
  // Khung dọc: tách tiêu đề nhiều chữ thành 2 dòng để chữ to hơn
  const words = text.split(/\s+/);
  const lines =
    s.portrait && words.length >= 2
      ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")]
      : [text];
  const longest = lines.reduce((a, b) => (b.length > a.length ? b : a), "");
  const base = key === "luxury" || key === "pastel" ? m * 0.2 : m * 0.13;
  const spacingFactor = key === "cinematic" ? 0.12 : 0;
  let size = fitFontSize(ctx, longest, W * (0.84 - spacingFactor * 1.5), theme.headlineFont, base, m * 0.06);
  if (spacingFactor) size = Math.min(size, base);
  const lineH = size * 1.05;
  const firstY = cy + size * 0.3 - ((lines.length - 1) * lineH) / 2;

  // Dòng dẫn nhỏ phía trên tiêu đề
  let kSize = m * 0.032;
  const kChars = Array.from(theme.kicker).length;
  ctx.font = theme.kickerFont(kSize);
  while (kSize > 10 && ctx.measureText(theme.kicker).width + kChars * kSize * 0.15 > W * 0.8) {
    kSize -= 1;
    ctx.font = theme.kickerFont(kSize);
  }
  ctx.save();
  ctx.globalAlpha *= easeOutCubic(lt / 0.8);
  drawRevealText(ctx, theme.kicker, W / 2, firstY - size * 0.95 - m * 0.02, lt / 1.2, key === "luxury" ? "#E9C866" : theme.muted, {
    stagger: 0.02,
    rise: 6,
    letterSpacing: key === "cinematic" ? kSize * (0.6 - 0.3 * easeOutCubic(lt / 3)) : kSize * 0.12,
  });
  ctx.restore();

  lines.forEach((line, li) => {
    const ly0 = firstY + li * lineH;
    ctx.font = theme.headlineFont(size);
    const tw = ctx.measureText(line).width;
    const fill = themedFill(s, W / 2, ly0, tw, size, key === "pastel" ? theme.accent : key === "cinematic" ? theme.text : "#FFFFFF");
    if (key === "party") {
      // Chữ nổi có bóng màu
      ctx.save();
      const pop = easeOutBack((lt - 0.3 - li * 0.15) / 0.7);
      ctx.translate(W / 2, ly0);
      ctx.scale(pop, pop);
      ctx.rotate(-0.04);
      ctx.fillStyle = "#5B1FA8";
      ctx.fillText(line, size * 0.06, size * 0.06);
      ctx.fillStyle = "#FFFFFF";
      setShadow(ctx, "rgba(0,0,0,0.2)", 20, 6);
      ctx.fillText(line, 0, 0);
      ctx.restore();
    } else {
      drawRevealText(ctx, line, W / 2, ly0, (lt - 0.4 - li * 0.3) / 1.6, fill, {
        stagger: 0.05,
        rise: size * 0.18,
        letterSpacing: size * spacingFactor,
      });
    }
  });

  // Trang trí bên dưới
  setShadow(ctx, null, 0);
  const lineP = easeOutCubic((lt - 1.2) / 1);
  const ly = firstY + (lines.length - 1) * lineH + m * 0.08;
  if (key === "luxury" || key === "cinematic" || key === "brand") {
    const lw = W * 0.28 * lineP;
    ctx.strokeStyle = key === "brand" ? theme.accent : "rgba(232,194,122,0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - lw / 2, ly);
    ctx.lineTo(W / 2 + lw / 2, ly);
    ctx.stroke();
    if (key === "luxury") {
      ctx.save();
      ctx.globalAlpha *= lineP;
      ctx.fillStyle = "#E9C866";
      ctx.translate(W / 2, ly);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
    }
  } else {
    ctx.save();
    ctx.globalAlpha *= lineP;
    ctx.font = `${m * 0.06}px system-ui, "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
    ctx.fillText(key === "party" ? "🎂  🎈  🥳  🎁" : "🎀  💐  🎂  💖", W / 2, ly + m * 0.05);
    ctx.restore();
  }
}

function drawAvatarCircle(s: SceneCtx, cx: number, cy: number, r: number, pop: number) {
  const { ctx, key, content, t } = s;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pop, pop);

  // Vòng trang trí
  if (key === "luxury") {
    ctx.strokeStyle = goldGradient(ctx, 0, 0, r * 2, r, t);
    ctx.lineWidth = r * 0.05;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(233,200,102,0.5)";
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.2, t * 0.4, t * 0.4 + Math.PI * 1.6);
    ctx.stroke();
  } else if (key === "party") {
    ctx.fillStyle = "#FFFFFF";
    setShadow(ctx, "rgba(60,0,90,0.35)", 30, 10);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.1, 0, Math.PI * 2);
    ctx.fill();
    setShadow(ctx, null, 0);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + t * 0.6;
      ctx.fillStyle = ["#FFE14D", "#FF4F7B", "#3BCEAC", "#7B5CFF"][i % 4];
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 1.28, Math.sin(a) * r * 1.28, r * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (key === "pastel") {
    ctx.fillStyle = "#FFFFFF";
    setShadow(ctx, "rgba(255,127,168,0.35)", 30, 8);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.09, 0, Math.PI * 2);
    ctx.fill();
    setShadow(ctx, null, 0);
    ctx.strokeStyle = "rgba(255,127,168,0.6)";
    ctx.setLineDash([r * 0.06, r * 0.05]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (key === "cinematic") {
    ctx.strokeStyle = "rgba(232,194,122,0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(232,194,122,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.16, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.strokeStyle = s.theme.accent;
    ctx.lineWidth = r * 0.07;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.12, t * 1.2, t * 1.2 + Math.PI * 1.5);
    ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.03, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  const img = content.avatar || content.photos[0] || null;
  if (img) {
    drawImageCover(ctx, img, -r, -r, r * 2, r * 2);
  } else {
    ctx.fillStyle = "#4DC0C4";
    ctx.fillRect(-r, -r, r * 2, r * 2);
  }
  ctx.restore();
}

function drawNameScene(s: SceneCtx) {
  const { ctx, W, H, m, lt, p, theme, key, content } = s;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const nameText = theme.uppercaseName ? content.fullName.toUpperCase() : content.fullName;

  if (key === "cinematic" && content.photos.length > 1) {
    // Nền là ảnh cuối cùng (không trùng ảnh của cảnh kế tiếp), làm tối sâu
    const bg = content.photos[content.photos.length - 1];
    ctx.save();
    drawImageCover(ctx, bg, 0, 0, W, H, 1.08 + 0.08 * p, -0.3 + 0.6 * p, 0);
    ctx.fillStyle = "rgba(0,0,0,0.72)";
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  const r = m * (s.portrait ? 0.22 : 0.17);
  const cy = H * (s.portrait ? 0.34 : 0.33);
  drawAvatarCircle(s, W / 2, cy, r, easeOutBack(lt / 0.8));

  let y = cy + r * 1.45 + m * 0.05;
  ctx.font = theme.kickerFont(m * 0.032);
  setShadow(ctx, theme.textShadow, 10);
  const kickerFill = key === "pastel" ? theme.accent : key === "luxury" ? "#E9C866" : theme.accent;
  drawRevealText(ctx, `HAPPY BIRTHDAY  •  ${content.dateLabel}`, W / 2, y, (lt - 0.3) / 1, kickerFill, {
    stagger: 0.015,
    rise: 6,
    letterSpacing: m * 0.003,
  });

  y += m * 0.115;
  const size = fitFontSize(ctx, nameText, W * 0.88, theme.nameFont, m * (key === "pastel" ? 0.13 : 0.11), m * 0.05);
  ctx.font = theme.nameFont(size);
  const nw = ctx.measureText(nameText).width;
  const fill = themedFill(s, W / 2, y, nw, size, key === "pastel" ? theme.text : theme.text);
  if (key === "party") {
    ctx.save();
    ctx.globalAlpha *= easeOutCubic((lt - 0.5) / 0.5);
    ctx.translate(W / 2, y);
    const pop = easeOutBack((lt - 0.5) / 0.7);
    ctx.scale(pop, pop);
    ctx.fillStyle = "#5B1FA8";
    ctx.fillText(nameText, size * 0.05, size * 0.05);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText(nameText, 0, 0);
    ctx.restore();
  } else {
    drawRevealText(ctx, nameText, W / 2, y, (lt - 0.5) / 1.3, fill, { stagger: 0.04, rise: size * 0.15 });
  }
  setShadow(ctx, null, 0);

  // Chip vai trò + tuổi
  const sub = [content.jobTitle, content.ageLabel].filter(Boolean).join("  •  ");
  if (sub) {
    const cs = m * 0.03;
    ctx.font = theme.bodyFont(cs, 600);
    const cw = ctx.measureText(sub).width + cs * 2.2;
    const ch = cs * 2;
    const chipY = y + m * 0.045;
    ctx.save();
    ctx.globalAlpha *= easeOutCubic((lt - 1.3) / 0.7);
    ctx.fillStyle =
      key === "luxury" ? "rgba(212,175,55,0.14)" : key === "pastel" ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.2)";
    roundRect(ctx, W / 2 - cw / 2, chipY, cw, ch, ch / 2);
    ctx.fill();
    if (key === "luxury") {
      ctx.strokeStyle = "rgba(212,175,55,0.6)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = key === "pastel" ? theme.text : "#FFFFFF";
    ctx.textBaseline = "middle";
    ctx.fillText(sub, W / 2, chipY + ch / 2 + 1);
    ctx.restore();
  }
}

const PHOTO_CAPTIONS = ["✨", "🎉", "💖", "🎈", "🥳", "🌟", "🎁", "💐", "🍰", "🎊"];

function drawPhotoScene(s: SceneCtx, index: number) {
  const { ctx, W, H, m, lt, p, key, content } = s;
  const img = content.photos[index];
  if (!img) return;
  const dir = index % 2 === 0 ? 1 : -1;
  const zoom = 1.02 + 0.12 * easeInOutSine(p);
  const panX = dir * (-0.5 + p);

  if (key === "cinematic") {
    drawImageCover(ctx, img, 0, 0, W, H, zoom, panX * 0.6, 0);
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, "rgba(0,0,0,0.25)");
    shade.addColorStop(0.6, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
    return;
  }

  // Kích thước khung ảnh: giữ tỉ lệ ảnh gốc trong vùng cho phép
  const boxW = W * (s.portrait ? 0.84 : W === H ? 0.74 : 0.6);
  const boxH = H * (s.portrait ? 0.6 : W === H ? 0.66 : 0.72);
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const ratio = iw && ih ? iw / ih : 4 / 3;
  let fw = boxW;
  let fh = fw / ratio;
  if (fh > boxH) {
    fh = boxH;
    fw = fh * ratio;
  }
  // Tránh khung quá mảnh
  fw = Math.max(fw, boxW * 0.55);
  fh = Math.max(fh, boxH * 0.55);

  const enter = easeOutCubic(lt / 0.9);
  const cx = W / 2;
  const cy = H / 2 - (key === "party" ? m * 0.02 : 0);

  ctx.save();
  ctx.translate(cx, cy + (1 - enter) * m * 0.08);

  if (key === "party") {
    const rot = (dir * 3.5 * Math.PI) / 180;
    ctx.rotate(rot * enter + (1 - enter) * dir * 0.25);
    const padX = fw * 0.045;
    const padBottom = fh * 0.16;
    setShadow(ctx, "rgba(40,0,70,0.4)", 40, 18);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(-fw / 2 - padX, -fh / 2 - padX, fw + padX * 2, fh + padX + padBottom);
    setShadow(ctx, null, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(-fw / 2, -fh / 2, fw, fh);
    ctx.clip();
    drawImageCover(ctx, img, -fw / 2, -fh / 2, fw, fh, zoom, panX * 0.5, 0);
    ctx.restore();
    ctx.fillStyle = "#4A2A7A";
    ctx.font = `700 ${padBottom * 0.42}px ${FONT_SCRIPT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${content.shortName} ${PHOTO_CAPTIONS[index % PHOTO_CAPTIONS.length]}`, 0, fh / 2 + padBottom * 0.5);
    // Băng dính góc ảnh
    ctx.fillStyle = "rgba(255,225,77,0.85)";
    ctx.save();
    ctx.translate(0, -fh / 2 - padX);
    ctx.rotate(-0.06);
    ctx.fillRect(-fw * 0.12, -padX * 0.7, fw * 0.24, padX * 1.4);
    ctx.restore();
  } else {
    const radius = key === "luxury" ? 4 : m * 0.035;
    const border = key === "luxury" ? 3 : key === "pastel" ? m * 0.014 : m * 0.01;
    setShadow(
      ctx,
      key === "luxury" ? "rgba(0,0,0,0.7)" : key === "pastel" ? "rgba(255,127,168,0.35)" : "rgba(5,20,40,0.45)",
      40,
      14
    );
    if (key === "luxury") {
      ctx.fillStyle = goldGradient(ctx, 0, 0, fw, fh / 2, s.t);
    } else {
      ctx.fillStyle = key === "pastel" ? "#FFFFFF" : "#4DC0C4";
    }
    roundRect(ctx, -fw / 2 - border, -fh / 2 - border, fw + border * 2, fh + border * 2, radius + border);
    ctx.fill();
    setShadow(ctx, null, 0);
    ctx.save();
    roundRect(ctx, -fw / 2, -fh / 2, fw, fh, radius);
    ctx.clip();
    drawImageCover(ctx, img, -fw / 2, -fh / 2, fw, fh, zoom, panX * 0.5, 0);
    ctx.restore();
    if (key === "luxury") {
      // Góc trang trí kiểu khung tranh
      ctx.strokeStyle = "#E9C866";
      ctx.lineWidth = 2;
      const c = m * 0.04;
      const ox = fw / 2 + border + m * 0.018;
      const oy = fh / 2 + border + m * 0.018;
      ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.moveTo(sx * ox, sy * (oy - c));
        ctx.lineTo(sx * ox, sy * oy);
        ctx.lineTo(sx * (ox - c), sy * oy);
        ctx.stroke();
      });
    }
  }
  ctx.restore();
}

function drawWishesScene(s: SceneCtx) {
  const { ctx, W, H, m, lt, p, theme, key, content } = s;
  const wishes = content.wishes.slice(0, s.portrait ? 4 : 3);
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  const titleY = H * (s.portrait ? 0.2 : 0.17);
  ctx.font = theme.kickerFont(m * 0.034);
  setShadow(ctx, theme.textShadow, 10);
  drawRevealText(ctx, "💌  LỜI CHÚC TỪ ĐỒNG NGHIỆP", W / 2, titleY, lt / 1, key === "pastel" ? theme.accent : key === "luxury" ? "#E9C866" : theme.accent, {
    stagger: 0.015,
    rise: 6,
    letterSpacing: m * 0.003,
  });
  setShadow(ctx, null, 0);

  if (key === "cinematic") {
    // Lần lượt từng lời chúc, chữ nghiêng lớn giữa màn hình
    const slot = 1 / wishes.length;
    const idx = Math.min(wishes.length - 1, Math.floor(p / slot));
    const local = (p - idx * slot) / slot;
    const a = Math.min(easeOutCubic(local / 0.25), 1 - easeOutCubic((local - 0.8) / 0.2));
    const w = wishes[idx];
    ctx.save();
    ctx.globalAlpha *= Math.max(0, a);
    ctx.font = `italic 600 ${m * 0.05}px ${FONT_DISPLAY_SERIF}`;
    ctx.fillStyle = theme.text;
    const lines = wrapLines(ctx, `“${w.message}”`, W * 0.76, 4);
    const lh = m * 0.072;
    const startY = H / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((line, i) => ctx.fillText(line, W / 2, startY + i * lh));
    ctx.font = theme.kickerFont(m * 0.028);
    ctx.fillStyle = theme.accent;
    ctx.fillText(`— ${w.author.toUpperCase()} —`, W / 2, startY + lines.length * lh + m * 0.02);
    ctx.restore();
    return;
  }

  const cardW = Math.min(W * 0.84, m * 1.35);
  const fontSize = m * 0.03;
  const lineH = fontSize * 1.45;
  ctx.font = theme.bodyFont(fontSize, 500);
  const blocks = wishes.map((w) => ({ ...w, lines: wrapLines(ctx, w.message, cardW - m * 0.12, 2) }));
  const cardHeights = blocks.map((b) => m * 0.085 + b.lines.length * lineH);
  const gap = m * 0.03;
  const totalH = cardHeights.reduce((a, b) => a + b, 0) + gap * (blocks.length - 1);
  let y = Math.max(titleY + m * 0.06, (H - totalH) / 2 + m * 0.03);

  blocks.forEach((b, i) => {
    const h = cardHeights[i];
    const e = easeOutCubic((lt - 0.3 - i * 0.35) / 0.7);
    const x = W / 2 - cardW / 2;
    ctx.save();
    ctx.globalAlpha *= e;
    ctx.translate((1 - e) * (i % 2 === 0 ? -m * 0.08 : m * 0.08), 0);
    if (key === "party") {
      ctx.translate(W / 2, y + h / 2);
      ctx.rotate(((i % 2 === 0 ? -1 : 1) * 1.2 * Math.PI) / 180);
      ctx.translate(-W / 2, -(y + h / 2));
    }
    if (key === "luxury") {
      ctx.fillStyle = "rgba(20,16,8,0.72)";
      roundRect(ctx, x, y, cardW, h, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(212,175,55,0.65)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else {
      setShadow(ctx, key === "pastel" ? "rgba(255,127,168,0.25)" : "rgba(10,20,40,0.25)", 24, 8);
      ctx.fillStyle = key === "pastel" ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.96)";
      roundRect(ctx, x, y, cardW, h, m * 0.025);
      ctx.fill();
      setShadow(ctx, null, 0);
      ctx.fillStyle = key === "party" ? ["#FF4F7B", "#7B5CFF", "#3BCEAC", "#FFB443"][i % 4] : key === "pastel" ? "#FF9EBB" : "#4DC0C4";
      roundRect(ctx, x, y, m * 0.012, h, m * 0.006);
      ctx.fill();
    }
    ctx.textAlign = "left";
    ctx.font = theme.bodyFont(fontSize * 0.95, 800);
    ctx.fillStyle = key === "luxury" ? "#E9C866" : key === "pastel" ? "#C2457A" : "#102848";
    ctx.fillText(b.author, x + m * 0.05, y + m * 0.05);
    ctx.font = theme.bodyFont(fontSize, 500);
    ctx.fillStyle = key === "luxury" ? "#FBF3DC" : key === "pastel" ? "#6B3A5D" : "#294666";
    b.lines.forEach((line, li) => ctx.fillText(line, x + m * 0.05, y + m * 0.05 + lineH * (li + 1)));
    ctx.restore();
    y += h + gap;
  });
}

function drawOutro(s: SceneCtx) {
  const { ctx, W, H, m, lt, theme, key, content } = s;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  let y = H * (s.portrait ? 0.3 : 0.26);
  if (content.logo) {
    const r = m * 0.075;
    const e = easeOutBack(lt / 0.8);
    ctx.save();
    ctx.translate(W / 2, y);
    ctx.scale(e, e);
    ctx.fillStyle = "#FFFFFF";
    setShadow(ctx, "rgba(0,0,0,0.25)", 24, 6);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    setShadow(ctx, null, 0);
    ctx.drawImage(content.logo, -r * 0.78, -r * 0.78, r * 1.56, r * 1.56);
    if (key === "luxury") {
      ctx.strokeStyle = "#D4AF37";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
    y += r + m * 0.1;
  }

  // Lời nhắn chính
  const msgFont = key === "pastel" || key === "luxury"
    ? (sz: number) => `700 ${sz}px ${FONT_SCRIPT}`
    : key === "cinematic"
    ? (sz: number) => `italic 600 ${sz}px ${FONT_DISPLAY_SERIF}`
    : (sz: number) => theme.headlineFont(sz);
  const msgSize = m * (key === "pastel" || key === "luxury" ? 0.075 : key === "party" ? 0.058 : 0.06);
  ctx.font = msgFont(msgSize);
  const msg = content.message.trim() || `Chúc ${content.shortName} tuổi mới rực rỡ!`;
  const lines = wrapLines(ctx, msg, W * 0.82, s.portrait ? 5 : 3);
  const lh = msgSize * 1.3;
  setShadow(ctx, theme.textShadow, 16);
  lines.forEach((line, i) => {
    ctx.font = msgFont(msgSize);
    const lw = ctx.measureText(line).width;
    const fill = themedFill(s, W / 2, y + i * lh, lw, msgSize, key === "pastel" ? "#C2457A" : theme.text);
    drawRevealText(ctx, line, W / 2, y + i * lh, (lt - 0.5 - i * 0.35) / 1.3, fill, {
      stagger: 0.025,
      rise: msgSize * 0.2,
    });
  });
  setShadow(ctx, null, 0);
  y += lines.length * lh + m * 0.04;

  ctx.save();
  ctx.globalAlpha *= easeOutCubic((lt - 1.8) / 0.8);
  ctx.font = theme.bodyFont(m * 0.03, 600);
  ctx.fillStyle = theme.muted;
  ctx.fillText(
    key === "cinematic" ? "— FROM AN VIET MEDIA WITH LOVE —" : "From An Viet Media with love 💙",
    W / 2,
    y
  );
  ctx.restore();

  // Mờ dần ở cuối video
  const fadeOut = clamp01((lt - 4.2) / 0.8);
  if (fadeOut > 0) {
    ctx.save();
    ctx.globalAlpha = fadeOut * 0.85;
    ctx.fillStyle = key === "pastel" ? "#FFF5F8" : "#000000";
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

// ======================= Hàm vẽ 1 khung hình =======================

export function renderVideoFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  key: VideoStyleKey,
  content: VideoContent,
  timeline: Timeline
) {
  const theme = VIDEO_STYLES[key];
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.textBaseline = "alphabetic";
  drawBackground(ctx, W, H, t, key);

  for (const scene of timeline.scenes) {
    const lt = t - scene.start;
    if (lt < 0 || lt > scene.dur) continue;
    const isLast = scene === timeline.scenes[timeline.scenes.length - 1];
    const fadeIn = scene.start === 0 ? 1 : clamp01(lt / OVERLAP);
    const fadeOut = isLast ? 1 : clamp01((scene.dur - lt) / OVERLAP);
    const alpha = Math.min(fadeIn, fadeOut);
    if (alpha <= 0) continue;

    const s: SceneCtx = {
      ctx,
      W,
      H,
      // Khung dọc: phóng chữ & khối lớn hơn để lấp đầy chiều cao (chữ dài vẫn tự co theo chiều ngang)
      m: H > W ? W * 1.22 : Math.min(W, H),
      t,
      lt,
      p: clamp01(lt / scene.dur),
      key,
      theme,
      content,
      portrait: H > W,
    };
    ctx.save();
    ctx.globalAlpha = alpha;
    switch (scene.kind) {
      case "intro":
        drawIntro(s);
        break;
      case "name":
        drawNameScene(s);
        break;
      case "photo":
        drawPhotoScene(s, scene.index);
        break;
      case "wishes":
        drawWishesScene(s);
        break;
      case "outro":
        drawOutro(s);
        break;
    }
    ctx.restore();
  }

  drawForeground(ctx, W, H, t, key, content.logo);
  ctx.restore();
}
