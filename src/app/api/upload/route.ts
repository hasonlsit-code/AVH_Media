import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUser } from "@/server/auth";

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");
const MAX_BYTES = 25 * 1024 * 1024;

const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "video/webm": ".webm",
  "video/mp4": ".mp4",
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/mp4": ".m4a",
  "audio/x-m4a": ".m4a",
  "audio/m4a": ".m4a",
  "audio/wav": ".wav",
  "audio/ogg": ".ogg",
  "audio/webm": ".weba",
  "audio/aac": ".aac",
};

// Cho trình duyệt biết nên tải file lên đâu:
// "blob" = Vercel Blob (tải thẳng từ trình duyệt), "cloudinary"/"local" = gửi qua POST /api/upload.
export async function GET() {
  const mode = process.env.BLOB_READ_WRITE_TOKEN
    ? "blob"
    : process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME &&
      process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET
    ? "cloudinary"
    : process.env.VERCEL
    ? "none"
    : "local";
  return NextResponse.json({ mode });
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Thiếu file tải lên." }, { status: 400 });
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File quá lớn (tối đa 25MB)." },
        { status: 400 }
      );
    }

    const ext = MIME_TO_EXT[file.type];
    if (!ext) {
      return NextResponse.json(
        {
          error:
            "Chỉ hỗ trợ ảnh (JPG, PNG, WebP, GIF), nhạc (MP3, M4A, WAV, OGG) hoặc video (WebM, MP4).",
        },
        { status: 400 }
      );
    }

    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

    if (cloudName && uploadPreset) {
      const cloudForm = new FormData();
      cloudForm.append("file", file);
      cloudForm.append("upload_preset", uploadPreset);
      cloudForm.append("folder", "an-viet-media");
      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
        { method: "POST", body: cloudForm }
      );
      if (!res.ok) {
        return NextResponse.json(
          { error: "Upload lên Cloudinary thất bại. Kiểm tra lại Cloud Name & Unsigned Upload Preset." },
          { status: 502 }
        );
      }
      const data = await res.json();
      return NextResponse.json({ url: data.secure_url });
    }

    if (process.env.VERCEL) {
      return NextResponse.json(
        {
          error:
            "Chưa cấu hình Cloudinary trên Vercel (NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME & NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET).",
        },
        { status: 500 }
      );
    }

    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
    const fullPath = path.join(UPLOAD_DIR, filename);
    const arrayBuffer = await file.arrayBuffer();
    fs.writeFileSync(fullPath, Buffer.from(arrayBuffer));

    return NextResponse.json({ url: `/uploads/${filename}` });
  } catch (err) {
    console.error("[POST /api/upload]", err);
    return NextResponse.json(
      { error: "Không thể lưu file tải lên." },
      { status: 500 }
    );
  }
}
