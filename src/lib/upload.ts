"use client";

import { upload } from "@vercel/blob/client";

export type UploadKind = "post" | "avatar" | "chat" | "video" | "audio";

type UploadMode = "blob" | "cloudinary" | "local" | "none";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const VIDEO_TYPES = ["video/webm", "video/mp4"];
const AUDIO_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/x-m4a",
  "audio/m4a",
  "audio/wav",
  "audio/ogg",
  "audio/webm",
  "audio/aac",
];

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

// Kích thước cạnh dài tối đa sau khi nén, theo loại ảnh
const MAX_DIMENSION: Record<UploadKind, number> = {
  post: 2048,
  chat: 1600,
  avatar: 512,
  video: 0,
  audio: 0,
};

let modePromise: Promise<UploadMode> | null = null;

function getUploadMode(): Promise<UploadMode> {
  if (!modePromise) {
    modePromise = fetch("/api/upload", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { mode: "local" }))
      .then((d) => (d.mode as UploadMode) || "local")
      .catch(() => {
        modePromise = null;
        return "local" as UploadMode;
      });
  }
  return modePromise;
}

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Không đọc được ảnh."));
    };
    img.src = url;
  });
}

function canEncodeWebp(): boolean {
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    return c.toDataURL("image/webp").startsWith("data:image/webp");
  } catch {
    return false;
  }
}

/**
 * Thu nhỏ & nén ảnh trước khi tải lên (giữ nguyên GIF động).
 * Trả về file gốc nếu bản nén không nhỏ hơn.
 */
export async function compressImage(
  file: File,
  maxDimension: number,
  quality = 0.86
): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;

  let img: HTMLImageElement;
  try {
    img = await loadImage(file);
  } catch {
    return file;
  }

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;

  const useWebp = canEncodeWebp();
  if (!useWebp) {
    // JPEG không có nền trong suốt → phủ nền trắng
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);

  const outType = useWebp ? "image/webp" : "image/jpeg";
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, outType, quality)
  );
  if (!blob || (blob.size >= file.size && scale === 1)) return file;

  const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
  return new File([blob], `${baseName}.${useWebp ? "webp" : "jpg"}`, {
    type: outType,
  });
}

function safeFileName(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/-+/g, "-")
      .slice(-80) || "file"
  );
}

export interface UploadOptions {
  kind?: UploadKind;
  onProgress?: (percent: number) => void;
}

/**
 * Tải ảnh / video lên kho lưu trữ đang được cấu hình
 * (Vercel Blob → Cloudinary → thư mục public/uploads khi chạy trên máy).
 * Trả về URL công khai của file.
 */
export async function uploadMediaFile(
  input: File,
  { kind = "post", onProgress }: UploadOptions = {}
): Promise<string> {
  const isImage = IMAGE_TYPES.includes(input.type);
  const isVideo = VIDEO_TYPES.includes(input.type);
  const isAudio =
    AUDIO_TYPES.includes(input.type) ||
    (kind === "audio" && /\.(mp3|m4a|wav|ogg|aac|mp4)$/i.test(input.name));
  if (!isImage && !isVideo && !isAudio) {
    throw new Error(
      "Chỉ hỗ trợ ảnh JPG, PNG, WebP, GIF, nhạc MP3/M4A/WAV hoặc video MP4, WebM."
    );
  }

  const file =
    isImage && MAX_DIMENSION[kind] > 0
      ? await compressImage(input, MAX_DIMENSION[kind])
      : input;

  if (isImage && file.size > MAX_IMAGE_BYTES) {
    throw new Error("Ảnh quá lớn (tối đa 15MB).");
  }
  if (isVideo && file.size > MAX_VIDEO_BYTES) {
    throw new Error("Video quá lớn (tối đa 100MB).");
  }
  if (isAudio && file.size > MAX_AUDIO_BYTES) {
    throw new Error("File nhạc quá lớn (tối đa 25MB).");
  }

  const mode = await getUploadMode();

  if (mode === "none") {
    throw new Error(
      "Máy chủ chưa cấu hình nơi lưu ảnh. Vui lòng báo Admin."
    );
  }

  if (mode === "blob") {
    try {
      const result = await upload(
        `an-viet-media/${kind}/${safeFileName(file.name)}`,
        file,
        {
          access: "public",
          handleUploadUrl: "/api/upload/blob",
          contentType: file.type,
          multipart: file.size > 8 * 1024 * 1024,
          onUploadProgress: onProgress
            ? ({ percentage }) => onProgress(Math.round(percentage))
            : undefined,
        }
      );
      onProgress?.(100);
      return result.url;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      throw new Error(
        msg && !/^Vercel Blob/i.test(msg)
          ? msg
          : "Tải file lên thất bại. Vui lòng kiểm tra mạng và thử lại."
      );
    }
  }

  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: formData });
  let data: { url?: string; error?: string } = {};
  try {
    data = await res.json();
  } catch {
    // Phản hồi không phải JSON (ví dụ file vượt giới hạn của máy chủ)
  }
  if (!res.ok || !data.url) {
    throw new Error(
      data.error ||
        (res.status === 413
          ? "File quá lớn so với giới hạn của máy chủ."
          : "Tải file lên thất bại.")
    );
  }
  onProgress?.(100);
  return data.url;
}
