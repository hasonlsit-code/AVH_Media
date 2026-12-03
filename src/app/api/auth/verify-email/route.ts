import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbAll, dbGet, dbRun, mapUserRow } from "@/server/db";
import {
  createSessionToken,
  setSessionCookie,
  touchUserPresence,
} from "@/server/auth";
import { broadcastRealtime, getOnlineUserIds } from "@/server/realtime";
import { checkAndProcessTodayBirthdays } from "@/server/birthdayCron";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const code = String(body.code || "").replace(/\s+/g, "");

    if (!email || !/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { error: "Vui lòng nhập đúng mã kích hoạt gồm 6 chữ số." },
        { status: 400 }
      );
    }

    const record = await dbGet<{
      id: string;
      user_id: string;
      code: string;
      expires_at: string;
    }>(
      `SELECT id, user_id, code, expires_at FROM email_verifications
       WHERE LOWER(email) = LOWER(?) AND used_at IS NULL
       ORDER BY created_at DESC LIMIT 1`,
      [email]
    );

    if (!record) {
      return NextResponse.json(
        { error: "Không tìm thấy mã kích hoạt hợp lệ. Vui lòng gửi lại mã mới." },
        { status: 400 }
      );
    }

    if (new Date(record.expires_at).getTime() < Date.now()) {
      return NextResponse.json(
        { error: "Mã kích hoạt đã hết hạn. Vui lòng gửi lại mã mới." },
        { status: 400 }
      );
    }

    if (record.code !== code) {
      return NextResponse.json(
        { error: "Mã kích hoạt không chính xác." },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    await dbRun("UPDATE email_verifications SET used_at = ? WHERE id = ?", [
      nowIso,
      record.id,
    ]);
    await dbRun(
      "UPDATE users SET is_verified = 1, last_seen_at = ?, updated_at = ? WHERE id = ?",
      [nowIso, nowIso, record.user_id]
    );

    const userRow = await dbGet<Record<string, unknown>>(
      "SELECT * FROM users WHERE id = ?",
      [record.user_id]
    );

    const otherUsers = await dbAll<{ id: string }>(
      "SELECT id FROM users WHERE is_verified = 1 AND id != ?",
      [record.user_id]
    );

    for (const other of otherUsers) {
      await dbRun(
        `INSERT INTO notifications
          (id, user_id, type, title, body, target_tab, target_user_id, is_read, created_at)
         VALUES (?, ?, 'system', ?, ?, 'members', ?, 0, ?)`,
        [
          `notif-${crypto.randomUUID()}`,
          other.id,
          `👋 Thành viên mới: ${String(userRow?.full_name || "")}`,
          `${String(userRow?.job_title || "")} vừa tham gia An Viet Media`,
          record.user_id,
          nowIso,
        ]
      );
    }

    const token = await createSessionToken(record.user_id);
    await setSessionCookie(token);
    await touchUserPresence(record.user_id);

    broadcastRealtime("users_updated");
    broadcastRealtime("notifications_updated");

    checkAndProcessTodayBirthdays(true).catch(() => {});

    return NextResponse.json({
      ok: true,
      user: userRow ? mapUserRow(userRow, getOnlineUserIds()) : null,
    });
  } catch (err) {
    console.error("[POST /api/auth/verify-email]", err);
    return NextResponse.json(
      { error: "Không thể xác thực mã kích hoạt." },
      { status: 500 }
    );
  }
}
