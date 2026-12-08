import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbAll, dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { broadcastRealtime } from "@/server/realtime";

export const dynamic = "force-dynamic";

// Mỗi tin (Story/Reel) chỉ hiển thị công khai trong đúng 24 tiếng, sau đó lưu vào kho cá nhân
const STORY_ACTIVE_MS = 24 * 60 * 60 * 1000;

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const rows = await dbAll<Record<string, unknown>>(
      `SELECT id, author_id, media_url, media_type, caption, created_at, expires_at
       FROM stories
       WHERE author_id = ?
       ORDER BY created_at DESC
       LIMIT 120`,
      [user.id]
    );

    const myStories = rows.map((s) => {
      const createdAt = String(s.created_at);
      const createdMs = Date.parse(createdAt);
      const effectiveExpiresAt = Number.isFinite(createdMs)
        ? new Date(
            Math.min(
              createdMs + STORY_ACTIVE_MS,
              Date.parse(String(s.expires_at)) || createdMs + STORY_ACTIVE_MS
            )
          ).toISOString()
        : String(s.expires_at);

      return {
        id: String(s.id),
        authorId: String(s.author_id),
        mediaUrl: String(s.media_url),
        mediaType: s.media_type === "video" ? "video" : "image",
        caption: String(s.caption || ""),
        createdAt,
        expiresAt: effectiveExpiresAt,
      };
    });

    return NextResponse.json({ ok: true, myStories });
  } catch (err) {
    console.error("[GET /api/stories]", err);
    return NextResponse.json(
      { error: "Không thể tải kho tin đã đăng." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const body = await req.json();
    const mediaUrl = String(body.mediaUrl || "").trim();
    const mediaType = body.mediaType === "video" ? "video" : "image";
    const caption = String(body.caption || "").trim().slice(0, 180);

    if (!mediaUrl) {
      return NextResponse.json(
        { error: "Vui lòng chọn ảnh hoặc video để đăng tin." },
        { status: 400 }
      );
    }

    const id = `story-${crypto.randomUUID()}`;
    const now = new Date();
    const expires = new Date(now.getTime() + STORY_ACTIVE_MS); // Đúng 24 tiếng

    await dbRun(
      `INSERT INTO stories (id, author_id, media_url, media_type, caption, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        user.id,
        mediaUrl,
        mediaType,
        caption,
        now.toISOString(),
        expires.toISOString(),
      ]
    );

    broadcastRealtime("posts_updated");
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    console.error("[POST /api/stories]", err);
    return NextResponse.json(
      { error: "Không thể đăng tin." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = String(searchParams.get("id") || "");
    if (!id) {
      return NextResponse.json({ error: "Thiếu mã tin." }, { status: 400 });
    }

    const row = await dbGet<{ author_id: string }>(
      "SELECT author_id FROM stories WHERE id = ?",
      [id]
    );
    if (!row) {
      return NextResponse.json({ error: "Không tìm thấy tin." }, { status: 404 });
    }
    if (row.author_id !== user.id && user.role !== "admin") {
      return NextResponse.json(
        { error: "Bạn không có quyền xóa tin này." },
        { status: 403 }
      );
    }

    await dbRun("DELETE FROM stories WHERE id = ?", [id]);
    broadcastRealtime("posts_updated");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/stories]", err);
    return NextResponse.json(
      { error: "Không thể xóa tin." },
      { status: 500 }
    );
  }
}
