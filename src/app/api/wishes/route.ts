import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { broadcastRealtime } from "@/server/realtime";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const body = await req.json();
  const targetUserId = String(body.targetUserId || "");
  const message = String(body.message || "").trim();

  if (!targetUserId || !message) {
    return NextResponse.json(
      { error: "Vui lòng nhập lời chúc sinh nhật." },
      { status: 400 }
    );
  }

  const target = await dbGet<{ id: string; full_name: string }>(
    "SELECT id, full_name FROM users WHERE id = ? AND is_verified = 1",
    [targetUserId]
  );

  if (!target) {
    return NextResponse.json(
      { error: "Không tìm thấy thành viên nhận lời chúc." },
      { status: 404 }
    );
  }

  const id = `wish-${crypto.randomUUID()}`;
  const year = new Date().getFullYear();
  const nowIso = new Date().toISOString();

  await dbRun(
    "INSERT INTO birthday_wishes (id, target_user_id, author_id, year, message, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    [id, targetUserId, user.id, year, message, nowIso]
  );

  if (targetUserId !== user.id) {
    await dbRun(
      `INSERT INTO notifications
        (id, user_id, type, title, body, target_tab, target_user_id, is_read, created_at)
       VALUES (?, ?, 'birthday', ?, ?, 'birthdays', ?, 0, ?)`,
      [
        `notif-${crypto.randomUUID()}`,
        targetUserId,
        `🎉 ${user.fullName} vừa gửi lời chúc sinh nhật cho bạn!`,
        message.slice(0, 100),
        targetUserId,
        nowIso,
      ]
    );
    broadcastRealtime("notifications_updated");
  }

  broadcastRealtime("wishes_updated");
  return NextResponse.json({ ok: true, id });
}
