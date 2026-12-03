import { NextResponse } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { getSessionUser } from "@/server/auth";

// Cấp token để trình duyệt tải file THẲNG lên Vercel Blob
// (không đi qua serverless function nên không bị giới hạn 4.5MB của Vercel).
const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/webm",
  "video/mp4",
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
const MAX_BYTES = 100 * 1024 * 1024;

export async function POST(req: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      { error: "Chưa cấu hình Vercel Blob (BLOB_READ_WRITE_TOKEN)." },
      { status: 501 }
    );
  }

  const body = (await req.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async () => {
        const user = await getSessionUser();
        if (!user) {
          throw new Error("Vui lòng đăng nhập để tải file lên.");
        }
        return {
          allowedContentTypes: ALLOWED_TYPES,
          maximumSizeInBytes: MAX_BYTES,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ userId: user.id }),
        };
      },
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[POST /api/upload/blob]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Không thể tải file lên." },
      { status: 400 }
    );
  }
}
