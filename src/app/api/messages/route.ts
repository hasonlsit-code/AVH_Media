import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbRun } from "@/server/db";
import { getSessionUser, touchUserPresence } from "@/server/auth";
import { broadcastRealtime } from "@/server/realtime";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const body = await req.json();
    const roomKey = String(body.roomKey || "").trim();
    const content = String(body.content || "").trim();
    const imageUrl = body.imageUrl ? String(body.imageUrl).trim() : null;

    if (!roomKey) {
      return NextResponse.json({ error: "Thiếu phòng chat." }, { status: 400 });
    }
    if (!content && !imageUrl) {
      return NextResponse.json({ error: "Tin nhắn trống." }, { status: 400 });
    }

    if (roomKey.startsWith("dm:") && !roomKey.includes(user.id)) {
      return NextResponse.json(
        { error: "Không có quyền truy cập phòng chat này." },
        { status: 403 }
      );
    }

    const id = `msg-${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();

    await dbRun(
      "INSERT INTO messages (id, room_key, sender_id, content, image_url, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      [id, roomKey, user.id, content, imageUrl, createdAt]
    );
    await touchUserPresence(user.id);

    const messageObj = {
      id,
      roomKey,
      senderId: user.id,
      content,
      imageUrl: imageUrl || undefined,
      createdAt,
    };

    broadcastRealtime("message_created", messageObj);

    return NextResponse.json({ ok: true, message: messageObj });
  } catch (err) {
    console.error("[POST /api/messages]", err);
    return NextResponse.json(
      { error: "Không thể gửi tin nhắn." },
      { status: 500 }
    );
  }
}
