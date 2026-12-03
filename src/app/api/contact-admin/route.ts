import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbGet, dbRun } from "@/server/db";
import { getSessionUser, touchUserPresence } from "@/server/auth";
import { broadcastRealtime } from "@/server/realtime";
import { makeDmRoomKey } from "@/types";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const body = await req.json();
    const category = String(body.category || "Đề xuất cập nhật").trim();
    const message = String(body.message || "").trim();

    if (!message) {
      return NextResponse.json(
        { error: "Vui lòng nhập nội dung cần gửi Quản trị viên." },
        { status: 400 }
      );
    }

    const admin = await dbGet<{ id: string; full_name: string }>(
      "SELECT id, full_name FROM users WHERE role = 'admin' AND is_verified = 1 ORDER BY created_at ASC LIMIT 1"
    );

    if (!admin) {
      return NextResponse.json(
        { error: "Hiện chưa có tài khoản Quản trị viên khả dụng." },
        { status: 404 }
      );
    }

    const roomKey = makeDmRoomKey(user.id, admin.id);
    const id = `msg-${crypto.randomUUID()}`;
    const createdAt = new Date().toISOString();
    const formattedContent = `[${category}]\n${message}`;

    await dbRun(
      "INSERT INTO messages (id, room_key, sender_id, content, image_url, created_at) VALUES (?, ?, ?, ?, NULL, ?)",
      [id, roomKey, user.id, formattedContent, createdAt]
    );
    await touchUserPresence(user.id);

    if (admin.id !== user.id) {
      await dbRun(
        `INSERT INTO notifications
          (id, user_id, type, title, body, target_tab, is_read, created_at)
         VALUES (?, ?, 'chat', ?, ?, 'chat', 0, ?)`,
        [
          `notif-${crypto.randomUUID()}`,
          admin.id,
          `🎧 [${category}] từ ${user.fullName}`,
          message.slice(0, 120),
          createdAt,
        ]
      );
      broadcastRealtime("notifications_updated");
    }

    const messageObj = {
      id,
      roomKey,
      senderId: user.id,
      content: formattedContent,
      createdAt,
    };

    broadcastRealtime("message_created", messageObj);

    return NextResponse.json({
      ok: true,
      roomKey,
      adminId: admin.id,
      message: messageObj,
    });
  } catch (err) {
    console.error("[POST /api/contact-admin]", err);
    return NextResponse.json(
      { error: "Không thể gửi tin nhắn tới Quản trị viên." },
      { status: 500 }
    );
  }
}
