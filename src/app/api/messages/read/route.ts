import { NextResponse } from "next/server";
import { dbGet, dbRun } from "@/server/db";
import { getSessionUser, touchUserPresence } from "@/server/auth";
import { broadcastRealtime } from "@/server/realtime";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const body = await req.json();
    const rawKeys: string[] = Array.isArray(body.roomKeys)
      ? body.roomKeys.map((k: unknown) => String(k || "").trim()).filter(Boolean)
      : body.roomKey
      ? [String(body.roomKey).trim()]
      : [];

    const uniqueKeys = Array.from(new Set(rawKeys)).slice(0, 50);
    if (uniqueKeys.length === 0) {
      return NextResponse.json({ error: "Thiếu mã phòng chat." }, { status: 400 });
    }

    const clientStamp = body.lastReadAt ? String(body.lastReadAt).trim() : "";
    const nowIso = new Date().toISOString();
    const updated: Array<{ roomKey: string; lastReadAt: string }> = [];

    for (const roomKey of uniqueKeys) {
      if (roomKey.startsWith("dm:") && !roomKey.includes(user.id)) {
        continue;
      }

      if (roomKey.startsWith("group:")) {
        const groupId = roomKey.replace("group:", "");
        const member = await dbGet(
          "SELECT 1 as ok FROM chat_group_members WHERE group_id = ? AND user_id = ?",
          [groupId, user.id]
        );
        if (!member) continue;
      }

      const [latestMsgRow, existingReadRow] = await Promise.all([
        dbGet<{ max_at: string | null }>(
          "SELECT MAX(created_at) as max_at FROM messages WHERE room_key = ?",
          [roomKey]
        ),
        dbGet<{ last_read_at: string }>(
          "SELECT last_read_at FROM chat_room_reads WHERE room_key = ? AND user_id = ?",
          [roomKey, user.id]
        ),
      ]);

      let effective = nowIso;
      if (latestMsgRow?.max_at && latestMsgRow.max_at > effective) {
        effective = latestMsgRow.max_at;
      }
      if (clientStamp && clientStamp > effective && clientStamp <= nowIso) {
        effective = clientStamp;
      }
      if (existingReadRow?.last_read_at && existingReadRow.last_read_at >= effective) {
        updated.push({ roomKey, lastReadAt: existingReadRow.last_read_at });
        continue;
      }

      await dbRun(
        `INSERT INTO chat_room_reads (room_key, user_id, last_read_at)
         VALUES (?, ?, ?)
         ON CONFLICT (room_key, user_id) DO UPDATE SET last_read_at = ?`,
        [roomKey, user.id, effective, effective]
      );

      updated.push({ roomKey, lastReadAt: effective });

      broadcastRealtime("room_read", {
        roomKey,
        userId: user.id,
        lastReadAt: effective,
      });
    }

    await touchUserPresence(user.id);

    return NextResponse.json({
      ok: true,
      userId: user.id,
      updated,
    });
  } catch (err) {
    console.error("[POST /api/messages/read]", err);
    return NextResponse.json(
      { error: "Không thể cập nhật trạng thái đã xem." },
      { status: 500 }
    );
  }
}
