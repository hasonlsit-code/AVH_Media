"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { BirthdayInfo } from "@/lib/birthdays";
import { BirthdayWish } from "@/types";
import { compressImage, uploadMediaFile } from "@/lib/upload";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import {
  VIDEO_FONT_SPECS,
  VIDEO_FORMATS,
  VIDEO_STYLES,
  VideoContent,
  VideoFormatKey,
  VideoStyleKey,
  buildTimeline,
  posterTime,
  renderVideoFrame,
} from "@/lib/birthdayVideo/styles";
import { MusicHandle, startBirthdayMusic } from "@/lib/birthdayVideo/music";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  ImagePlus,
  Loader2,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";

interface BirthdayVideoStudioProps {
  birthdayInfo: BirthdayInfo;
  wishes: (BirthdayWish & { authorName: string })[];
  onPublishToFeed: (videoUrl: string) => Promise<void>;
}

interface PhotoItem {
  id: string;
  url: string;
  img: HTMLImageElement;
}

interface RenderedVideo {
  key: string;
  blob: Blob;
  ext: "mp4" | "webm";
}

const MAX_PHOTOS = 10;
const STYLE_ORDER: VideoStyleKey[] = ["luxury", "party", "pastel", "cinematic", "brand"];
// Ảnh xem trước mặc định: giữa cảnh giới thiệu nhân vật
const INITIAL_TIME = posterTime(buildTimeline({ photos: [], wishes: [] }));

function loadImage(src: string, crossOrigin = false): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (crossOrigin && !src.startsWith("data:") && !src.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function ensureFonts() {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all(
    VIDEO_FONT_SPECS.map((spec) =>
      document.fonts.load(spec, "Chúc mừng sinh nhật ẠẶỄ").catch(() => [])
    )
  );
}

function pickRecorderMime(): { mime: string; ext: "mp4" | "webm" } | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates: [string, "mp4" | "webm"][] = [
    ["video/mp4;codecs=avc1,mp4a.40.2", "mp4"],
    ["video/mp4;codecs=avc1,opus", "mp4"],
    ["video/mp4", "mp4"],
    ["video/webm;codecs=vp9,opus", "webm"],
    ["video/webm;codecs=vp8,opus", "webm"],
    ["video/webm", "webm"],
  ];
  for (const [mime, ext] of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return { mime, ext };
  }
  return null;
}

function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function BirthdayVideoStudio({
  birthdayInfo,
  wishes,
  onPublishToFeed,
}: BirthdayVideoStudioProps) {
  const { confirm, toast } = useUi();
  const user = birthdayInfo.user;
  const shortName = user.fullName.trim().split(/\s+/).slice(-1)[0] || user.fullName;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const musicRef = useRef<MusicHandle | null>(null);
  const cacheRef = useRef<RenderedVideo | null>(null);
  const timeRef = useRef(INITIAL_TIME);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const [styleKey, setStyleKey] = useState<VideoStyleKey>("luxury");
  const [formatKey, setFormatKey] = useState<VideoFormatKey>("landscape");
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [addingPhotos, setAddingPhotos] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [headline, setHeadline] = useState("Happy Birthday");
  const [message, setMessage] = useState(
    `Chúc ${shortName} tuổi mới thật nhiều sức khỏe, hạnh phúc và thành công rực rỡ!`
  );
  const [includeWishes, setIncludeWishes] = useState(true);
  const [musicOn, setMusicOn] = useState(true);

  const [avatarImg, setAvatarImg] = useState<HTMLImageElement | null>(null);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [fontsReady, setFontsReady] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [time, setTime] = useState(INITIAL_TIME);
  const [busy, setBusy] = useState<{ phase: "render" | "upload"; pct: number } | null>(null);

  const format = VIDEO_FORMATS[formatKey];
  const W = format.width;
  const H = format.height;

  // Tải logo, ảnh đại diện và font
  useEffect(() => {
    let alive = true;
    loadImage("/logo-mark.png").then((img) => alive && setLogoImg(img));
    ensureFonts().then(() => alive && setFontsReady(true));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    loadImage(user.avatarUrl, true).then((img) => alive && setAvatarImg(img));
    return () => {
      alive = false;
    };
  }, [user.avatarUrl]);

  // Thu hồi URL ảnh tạm khi rời trang
  const photosRef = useRef<PhotoItem[]>([]);
  photosRef.current = photos;
  useEffect(() => {
    return () => {
      photosRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, []);

  const wishItems = useMemo(
    () =>
      includeWishes
        ? wishes.map((w) => ({ author: w.authorName, message: w.message }))
        : [],
    [includeWishes, wishes]
  );

  const content: VideoContent = useMemo(
    () => ({
      fullName: user.fullName,
      shortName,
      dateLabel: birthdayInfo.formattedDate,
      jobTitle: user.jobTitle,
      ageLabel: birthdayInfo.turningAge ? `Tuổi ${birthdayInfo.turningAge}` : null,
      headline,
      message,
      wishes: wishItems,
      avatar: avatarImg,
      logo: logoImg,
      photos: photos.map((p) => p.img),
    }),
    [user.fullName, user.jobTitle, shortName, birthdayInfo, headline, message, wishItems, avatarImg, logoImg, photos]
  );

  const timeline = useMemo(() => buildTimeline(content), [content]);
  const duration = timeline.duration;

  // Khóa nhận diện cấu hình hiện tại (để dùng lại video đã dựng nếu không đổi gì)
  const configKey = useMemo(
    () =>
      JSON.stringify({
        styleKey,
        formatKey,
        photos: photos.map((p) => p.id),
        headline,
        message,
        wishItems,
        musicOn,
        avatar: Boolean(avatarImg),
        fontsReady,
      }),
    [styleKey, formatKey, photos, headline, message, wishItems, musicOn, avatarImg, fontsReady]
  );

  const renderAt = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) return;
      renderVideoFrame(ctx, W, H, t, styleKey, content, timeline);
    },
    // fontsReady: vẽ lại khi font tải xong
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [W, H, styleKey, content, timeline, fontsReady]
  );
  const renderRef = useRef(renderAt);
  renderRef.current = renderAt;

  // Khi đổi cấu hình lúc đang dừng: vẽ lại khung hình hiện tại
  useEffect(() => {
    if (isPlaying || busy) return;
    if (timeRef.current > duration) {
      timeRef.current = posterTime(timeline);
      setTime(timeRef.current);
    }
    renderAt(timeRef.current);
  }, [renderAt, isPlaying, busy, duration, timeline]);

  const stopMusic = useCallback(() => {
    musicRef.current?.stop();
    musicRef.current = null;
  }, []);

  const stopPlayback = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    stopMusic();
    setIsPlaying(false);
  }, [stopMusic]);

  useEffect(() => () => stopPlayback(), [stopPlayback]);

  function startPlayback(fromStart = false) {
    if (busy) return;
    stopPlayback();
    const from = fromStart || timeRef.current >= duration - 0.1 ? 0 : timeRef.current;
    if (musicOn) {
      musicRef.current = startBirthdayMusic(styleKey, duration, { offsetSec: from });
    }
    setIsPlaying(true);
    const startAt = performance.now() - from * 1000;
    let lastUi = 0;
    const step = (now: number) => {
      const t = (now - startAt) / 1000;
      if (t >= duration) {
        timeRef.current = duration;
        renderRef.current(duration - 0.001);
        setTime(duration);
        stopPlayback();
        return;
      }
      timeRef.current = t;
      renderRef.current(t);
      if (now - lastUi > 120) {
        lastUi = now;
        setTime(t);
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }

  function handleSeek(e: React.ChangeEvent<HTMLInputElement>) {
    const t = Number(e.target.value);
    if (isPlaying) stopPlayback();
    timeRef.current = t;
    setTime(t);
    renderAt(t);
  }

  // ===================== Ảnh kỷ niệm =====================

  async function addPhotos(fileList: FileList | File[]) {
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) {
      toast("Vui lòng chọn file ảnh (JPG, PNG, WebP).", "error");
      return;
    }
    const room = MAX_PHOTOS - photosRef.current.length;
    if (room <= 0) {
      toast(`Tối đa ${MAX_PHOTOS} ảnh cho mỗi video.`, "info");
      return;
    }
    if (files.length > room) {
      toast(`Chỉ thêm ${room} ảnh đầu tiên (tối đa ${MAX_PHOTOS} ảnh).`, "info");
    }
    setAddingPhotos(true);
    try {
      const items: PhotoItem[] = [];
      for (const f of files.slice(0, room)) {
        const small = await compressImage(f, 1600, 0.9);
        const url = URL.createObjectURL(small);
        const img = await loadImage(url);
        if (img) {
          items.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, url, img });
        } else {
          URL.revokeObjectURL(url);
        }
      }
      if (items.length < Math.min(files.length, room)) {
        toast("Có ảnh không đọc được và đã bị bỏ qua.", "error");
      }
      setPhotos((prev) => [...prev, ...items].slice(0, MAX_PHOTOS));
    } finally {
      setAddingPhotos(false);
    }
  }

  function removePhoto(id: string) {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((p) => p.id !== id);
    });
  }

  function movePhoto(id: string, delta: -1 | 1) {
    setPhotos((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      const to = idx + delta;
      if (idx < 0 || to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[to]] = [next[to], next[idx]];
      return next;
    });
  }

  // ===================== Xuất video =====================

  async function recordVideo(): Promise<RenderedVideo> {
    if (cacheRef.current?.key === configKey) return cacheRef.current;

    const canvas = canvasRef.current;
    const picked = pickRecorderMime();
    if (!canvas || !picked || typeof canvas.captureStream !== "function") {
      throw new Error(
        "Trình duyệt này chưa hỗ trợ xuất video. Vui lòng dùng Chrome, Edge hoặc Safari bản mới trên máy tính."
      );
    }

    stopPlayback();
    await ensureFonts();
    setBusy({ phase: "render", pct: 0 });

    const videoStream = canvas.captureStream(30);
    const music = musicOn
      ? startBirthdayMusic(styleKey, duration, { forRecording: true, toSpeakers: false })
      : null;
    const tracks = [
      ...videoStream.getVideoTracks(),
      ...(music?.stream ? music.stream.getAudioTracks() : []),
    ];
    const recorder = new MediaRecorder(new MediaStream(tracks), {
      mimeType: picked.mime,
      videoBitsPerSecond: 6_000_000,
    });

    return new Promise<RenderedVideo>((resolve, reject) => {
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onerror = () => {
        music?.stop();
        tracks.forEach((tr) => tr.stop());
        reject(new Error("Xuất video thất bại. Vui lòng thử lại."));
      };
      recorder.onstop = () => {
        music?.stop();
        tracks.forEach((tr) => tr.stop());
        const blob = new Blob(chunks, { type: picked.mime.split(";")[0] });
        if (blob.size === 0) {
          reject(new Error("Video xuất ra bị rỗng. Vui lòng giữ tab này mở khi đang dựng video."));
          return;
        }
        const result: RenderedVideo = { key: configKey, blob, ext: picked.ext };
        cacheRef.current = result;
        resolve(result);
      };

      renderRef.current(0);
      recorder.start(250);
      const startAt = performance.now();
      let lastPct = -1;
      const step = (now: number) => {
        const t = (now - startAt) / 1000;
        if (t >= duration) {
          renderRef.current(duration - 0.001);
          timeRef.current = duration;
          setTime(duration);
          setBusy({ phase: "render", pct: 100 });
          rafRef.current = null;
          setTimeout(() => recorder.state !== "inactive" && recorder.stop(), 250);
          return;
        }
        renderRef.current(t);
        const pct = Math.floor((t / duration) * 100);
        if (pct !== lastPct) {
          lastPct = pct;
          setBusy({ phase: "render", pct });
        }
        rafRef.current = requestAnimationFrame(step);
      };
      rafRef.current = requestAnimationFrame(step);
    });
  }

  async function handleDownload() {
    try {
      const video = await recordVideo();
      const url = URL.createObjectURL(video.blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `chuc-mung-sinh-nhat-${slugify(user.fullName)}-an-viet-media.${video.ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast("Đã tải video về máy!", "success");
    } catch (err) {
      toast(errorMessage(err, "Không xuất được video."), "error");
    } finally {
      setBusy(null);
    }
  }

  async function handlePublish() {
    const ok = await confirm({
      title: `Đăng video chúc mừng ${user.fullName} lên Bảng tin?`,
      message: (
        <>
          Video phong cách <b>{VIDEO_STYLES[styleKey].name}</b>, khung{" "}
          <b>{format.label}</b>, dài khoảng <b>{Math.round(duration)} giây</b>{" "}
          sẽ được dựng rồi đăng cho cả công ty cùng xem. Vui lòng giữ tab này mở
          trong lúc dựng video.
        </>
      ),
      confirmText: "Dựng & đăng video",
    });
    if (!ok) return;

    try {
      const video = await recordVideo();
      setBusy({ phase: "upload", pct: 0 });
      const file = new File(
        [video.blob],
        `chuc-mung-sinh-nhat-${slugify(user.fullName)}.${video.ext}`,
        { type: video.blob.type }
      );
      const url = await uploadMediaFile(file, {
        kind: "video",
        onProgress: (pct) => setBusy({ phase: "upload", pct }),
      });
      await onPublishToFeed(url);
      confetti({
        particleCount: 90,
        spread: 80,
        origin: { y: 0.6 },
        colors: ["#4DC0C4", "#102848", "#F4D03F", "#FFFFFF"],
      });
      toast("Đã đăng video chúc mừng lên Bảng tin!", "success");
    } catch (err) {
      toast(errorMessage(err, "Đăng video thất bại."), "error");
    } finally {
      setBusy(null);
    }
  }

  const locked = Boolean(busy);

  return (
    <div className="bg-white rounded-2xl border border-[#DFF0F1] overflow-hidden shadow-sm">
      {/* Tiêu đề */}
      <div className="p-4 sm:p-5 border-b border-[#DFF0F1] flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#4DC0C4]">
            <Film className="w-4 h-4" />
            Studio video sinh nhật
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-[#102848] mt-0.5">
            {user.fullName}
          </h3>
        </div>
        <div className="text-xs font-semibold text-[#102848]/60">
          {photos.length} ảnh • {Math.round(duration)} giây • {format.label}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12">
        {/* Khung xem trước */}
        <div className="xl:col-span-7 border-b xl:border-b-0 xl:border-r border-[#DFF0F1]">
          <div className="relative bg-[#0B1C33] flex items-center justify-center p-3 sm:p-4 min-h-[260px]">
            <canvas
              ref={canvasRef}
              width={W}
              height={H}
              className="block rounded-xl shadow-2xl max-w-full"
              style={{
                aspectRatio: `${W} / ${H}`,
                width: formatKey === "landscape" ? "100%" : "auto",
                height: formatKey === "landscape" ? "auto" : "min(68vh, 620px)",
              }}
            />

            {!isPlaying && !busy && (
              <button
                type="button"
                onClick={() => startPlayback(timeRef.current >= duration - 0.1)}
                className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-white/90 hover:bg-[#F4D03F] text-[#102848] flex items-center justify-center shadow-2xl transition hover:scale-105 cursor-pointer"
                title="Phát video"
              >
                <Play className="w-7 h-7 fill-current ml-1" />
              </button>
            )}

            {busy && (
              <div className="absolute inset-x-3 sm:inset-x-4 top-3 sm:top-4 flex justify-center pointer-events-none">
                <div className="inline-flex items-center gap-2 bg-[#102848]/90 text-white text-xs font-bold px-3.5 py-2 rounded-full shadow-lg">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {busy.phase === "render"
                    ? `Đang dựng video ${busy.pct}% — giữ tab này mở`
                    : `Đang tải video lên ${busy.pct}%...`}
                </div>
              </div>
            )}
          </div>

          {/* Điều khiển phát */}
          <div className="px-4 py-3 bg-[#F9FDFD] flex items-center gap-3">
            <button
              type="button"
              disabled={locked}
              onClick={() => (isPlaying ? stopPlayback() : startPlayback(false))}
              className="p-2 rounded-xl bg-[#102848] hover:bg-[#1B3E6A] text-white transition cursor-pointer disabled:opacity-50"
              title={isPlaying ? "Tạm dừng" : "Phát"}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
            </button>
            <button
              type="button"
              disabled={locked}
              onClick={() => startPlayback(true)}
              title="Phát lại từ đầu"
              className="p-2 rounded-xl border border-[#DFF0F1] bg-white hover:border-[#4DC0C4] text-[#102848] transition cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <input
              type="range"
              min={0}
              max={duration}
              step={0.05}
              value={Math.min(time, duration)}
              disabled={locked}
              onChange={handleSeek}
              className="flex-1 accent-[#4DC0C4] cursor-pointer"
              aria-label="Tua video"
            />
            <span className="text-xs font-semibold text-[#102848]/60 tabular-nums w-20 text-right">
              {formatTime(time)} / {formatTime(duration)}
            </span>
            <button
              type="button"
              onClick={() => {
                setMusicOn((v) => !v);
                if (isPlaying) stopPlayback();
              }}
              disabled={locked}
              title={musicOn ? "Tắt nhạc nền" : "Bật nhạc nền"}
              className="p-2 rounded-xl border border-[#DFF0F1] bg-white hover:border-[#4DC0C4] transition cursor-pointer disabled:opacity-50"
            >
              {musicOn ? (
                <Volume2 className="w-4 h-4 text-[#4DC0C4]" />
              ) : (
                <VolumeX className="w-4 h-4 text-red-500" />
              )}
            </button>
          </div>

          {/* Xuất & đăng */}
          <div className="px-4 pb-4 pt-1 bg-[#F9FDFD] flex flex-wrap gap-2">
            <button
              type="button"
              disabled={locked}
              onClick={handleDownload}
              className="flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#4DC0C4] bg-white hover:bg-[#E6F7F8] text-[#102848] text-sm font-bold transition cursor-pointer disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Tải video về máy
            </button>
            <button
              type="button"
              disabled={locked}
              onClick={handlePublish}
              className="flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-sm font-bold shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              <Share2 className="w-4 h-4" />
              Đăng lên Bảng tin
            </button>
          </div>
        </div>

        {/* Bảng tùy chỉnh */}
        <div className="xl:col-span-5 p-4 sm:p-5 space-y-6">
          {/* 1. Phong cách */}
          <section>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#102848]/60 mb-2.5">
              1. Chọn phong cách
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-2 gap-2">
              {STYLE_ORDER.map((key) => {
                const st = VIDEO_STYLES[key];
                const active = styleKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={locked}
                    onClick={() => setStyleKey(key)}
                    className={`text-left rounded-xl border p-2 transition cursor-pointer disabled:opacity-60 ${
                      active
                        ? "border-[#4DC0C4] ring-2 ring-[#4DC0C4]/40 bg-[#F4FBFB]"
                        : "border-[#DFF0F1] hover:border-[#4DC0C4]"
                    }`}
                  >
                    <div
                      className="h-10 rounded-lg mb-2"
                      style={{
                        background: `linear-gradient(135deg, ${st.swatch[0]}, ${st.swatch[1]} 60%, ${st.swatch[2]})`,
                      }}
                    />
                    <div className="text-xs font-extrabold text-[#102848]">{st.name}</div>
                    <div className="text-[11px] leading-snug text-[#102848]/55 mt-0.5">
                      {st.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Khung hình */}
          <section>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#102848]/60 mb-2.5">
              2. Khung hình
            </h4>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(VIDEO_FORMATS) as VideoFormatKey[]).map((key) => {
                const f = VIDEO_FORMATS[key];
                const active = formatKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={locked}
                    onClick={() => setFormatKey(key)}
                    className={`rounded-xl border px-2 py-2.5 flex flex-col items-center gap-1.5 transition cursor-pointer disabled:opacity-60 ${
                      active
                        ? "border-[#4DC0C4] ring-2 ring-[#4DC0C4]/40 bg-[#F4FBFB]"
                        : "border-[#DFF0F1] hover:border-[#4DC0C4]"
                    }`}
                  >
                    <span
                      className={`block border-2 rounded ${active ? "border-[#4DC0C4]" : "border-[#102848]/40"}`}
                      style={{ width: f.width > f.height ? 28 : f.width === f.height ? 20 : 14, height: f.width > f.height ? 16 : f.width === f.height ? 20 : 24 }}
                    />
                    <span className="text-xs font-bold text-[#102848]">{f.label}</span>
                    <span className="text-[10px] text-[#102848]/50 text-center leading-tight">{f.hint}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Ảnh */}
          <section>
            <div className="flex items-center justify-between mb-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#102848]/60">
                3. Ảnh kỷ niệm ({photos.length}/{MAX_PHOTOS})
              </h4>
            </div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) addPhotos(e.target.files);
                e.target.value = "";
              }}
            />
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                if (!locked) addPhotos(e.dataTransfer.files);
              }}
              className={`rounded-xl border-2 border-dashed p-3 transition ${
                dragOver ? "border-[#4DC0C4] bg-[#E6F7F8]" : "border-[#CBE5E7] bg-[#F9FDFD]"
              }`}
            >
              {photos.length > 0 && (
                <div className="grid grid-cols-4 sm:grid-cols-5 xl:grid-cols-4 gap-2 mb-3">
                  {photos.map((p, i) => (
                    <div key={p.id} className="relative aspect-square rounded-lg overflow-hidden group border border-[#DFF0F1]">
                      <img src={p.url} alt={`Ảnh ${i + 1}`} className="w-full h-full object-cover" />
                      <span className="absolute top-1 left-1 text-[10px] font-bold bg-[#102848]/80 text-white rounded px-1.5">
                        {i + 1}
                      </span>
                      <div className="absolute inset-x-0 bottom-0 flex justify-between p-1 bg-gradient-to-t from-black/60 to-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition">
                        <button
                          type="button"
                          disabled={locked || i === 0}
                          onClick={() => movePhoto(p.id, -1)}
                          className="p-0.5 rounded bg-white/90 text-[#102848] disabled:opacity-30 cursor-pointer"
                          title="Đưa lên trước"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => removePhoto(p.id)}
                          className="p-0.5 rounded bg-white/90 text-red-600 cursor-pointer"
                          title="Bỏ ảnh"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={locked || i === photos.length - 1}
                          onClick={() => movePhoto(p.id, 1)}
                          className="p-0.5 rounded bg-white/90 text-[#102848] disabled:opacity-30 cursor-pointer"
                          title="Đưa ra sau"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <button
                type="button"
                disabled={locked || addingPhotos || photos.length >= MAX_PHOTOS}
                onClick={() => photoInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-white border border-[#DFF0F1] hover:border-[#4DC0C4] text-[#102848] text-xs font-bold transition cursor-pointer disabled:opacity-50"
              >
                {addingPhotos ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ImagePlus className="w-4 h-4 text-[#4DC0C4]" />
                )}
                {photos.length === 0
                  ? "Chọn ảnh hoặc kéo thả vào đây"
                  : photos.length >= MAX_PHOTOS
                  ? "Đã đủ 10 ảnh"
                  : "Thêm ảnh"}
              </button>
              <p className="text-[11px] text-[#102848]/50 mt-2 text-center">
                Mỗi ảnh xuất hiện ~3 giây với hiệu ứng chuyển động. Không có ảnh thì video dùng ảnh đại diện.
              </p>
            </div>
          </section>

          {/* 4. Lời chúc */}
          <section className="space-y-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#102848]/60">
              4. Nội dung
            </h4>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#102848]">
                Tiêu đề mở đầu
              </label>
              <input
                type="text"
                value={headline}
                maxLength={40}
                disabled={locked}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="Happy Birthday"
                className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm focus:outline-none focus:border-[#4DC0C4]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1 text-[#102848]">
                Lời chúc cuối video
              </label>
              <textarea
                rows={3}
                value={message}
                maxLength={180}
                disabled={locked}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full resize-none px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm focus:outline-none focus:border-[#4DC0C4]"
              />
              <div className="text-[10px] text-right text-[#102848]/40">{message.length}/180</div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-[#102848]/80 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeWishes}
                disabled={locked || wishes.length === 0}
                onChange={(e) => setIncludeWishes(e.target.checked)}
                className="accent-[#4DC0C4]"
              />
              Chèn lời chúc của đồng nghiệp ({wishes.length})
              {wishes.length === 0 && (
                <span className="text-[#102848]/45">— chưa có ai gửi</span>
              )}
            </label>
            <div className="flex items-center gap-2 text-xs text-[#102848]/60">
              <Music2 className="w-3.5 h-3.5 text-[#4DC0C4]" />
              Nhạc nền Happy Birthday phối riêng theo từng phong cách
              {!musicOn && <span className="text-red-500 font-semibold">(đang tắt)</span>}
            </div>
            <div className="flex items-start gap-2 text-[11px] text-[#102848]/55 bg-[#F4FAFA] rounded-xl p-2.5">
              <Sparkles className="w-3.5 h-3.5 text-[#4DC0C4] shrink-0 mt-0.5" />
              Ảnh bạn chọn chỉ dùng để dựng video ngay trên máy bạn; chỉ file video hoàn chỉnh được đăng lên.
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
