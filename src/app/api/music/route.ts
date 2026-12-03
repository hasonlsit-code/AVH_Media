import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbAll, dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { broadcastRealtime } from "@/server/realtime";

export const dynamic = "force-dynamic";

function mapTrackRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    title: String(row.title),
    artist: String(row.artist || "An Viet Media"),
    audioUrl: String(row.audio_url),
    coverUrl: String(row.cover_url || "/music/cover-default.svg"),
    durationSec: Number(row.duration_sec || 0),
    uploadedBy: row.uploaded_by ? String(row.uploaded_by) : null,
    createdAt: String(row.created_at),
  };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const rows = await dbAll<Record<string, unknown>>(
    "SELECT * FROM music_tracks ORDER BY created_at ASC"
  );
  return NextResponse.json({ tracks: rows.map(mapTrackRow) });
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }
    if (user.role !== "admin") {
      return NextResponse.json(
        { error: "Chỉ Quản trị viên mới có thể thêm nhạc vào Playlist." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const title = String(body.title || "").trim();
    const artist = String(body.artist || "").trim() || user.fullName;
    const audioUrl = String(body.audioUrl || "").trim();
    const coverUrl =
      String(body.coverUrl || "").trim() || "/music/cover-default.svg";
    const durationSec = Math.max(0, Math.round(Number(body.durationSec || 0)));

    if (!title) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên bài hát." },
        { status: 400 }
      );
    }
    if (!audioUrl) {
      return NextResponse.json(
        { error: "Thiếu file nhạc để tải lên." },
        { status: 400 }
      );
    }

    const id = `track-${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();

    await dbRun(
      `INSERT INTO music_tracks (id, title, artist, audio_url, cover_url, duration_sec, uploaded_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, title, artist, audioUrl, coverUrl, durationSec, user.id, now]
    );

    broadcastRealtime("music_updated");

    return NextResponse.json({
      ok: true,
      track: {
        id,
        title,
        artist,
        audioUrl,
        coverUrl,
        durationSec,
        uploadedBy: user.id,
        createdAt: now,
      },
    });
  } catch (err) {
    console.error("[POST /api/music]", err);
    return NextResponse.json(
      { error: "Không thể thêm bài hát vào playlist." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  if (user.role !== "admin") {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên mới có thể xóa nhạc khỏi Playlist." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Thiếu mã bài hát." }, { status: 400 });
  }

  const row = await dbGet<{ id: string }>(
    "SELECT id FROM music_tracks WHERE id = ?",
    [id]
  );
  if (!row) {
    return NextResponse.json(
      { error: "Bài hát không tồn tại." },
      { status: 404 }
    );
  }

  await dbRun("DELETE FROM music_tracks WHERE id = ?", [id]);
  broadcastRealtime("music_updated");
  return NextResponse.json({ ok: true });
}
