import { NextResponse } from "next/server";
import { dbAll, isRecentlyOnline } from "@/server/db";
import { getSessionUser, touchUserPresence } from "@/server/auth";
import { getOnlineUserIds } from "@/server/realtime";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  await touchUserPresence(user.id);

  const { searchParams } = new URL(req.url);
  const afterMessageAt = String(searchParams.get("afterMessageAt") || "");

  const onlineSet = getOnlineUserIds();
  onlineSet.add(user.id);

  const [userRows, myGroups, newMsgRows] = await Promise.all([
    dbAll<{ id: string; role: string; last_seen_at: string }>(
      "SELECT id, role, last_seen_at FROM users WHERE is_verified = 1"
    ),
    dbAll<{ group_id: string }>(
      "SELECT group_id FROM chat_group_members WHERE user_id = ?",
      [user.id]
    ),
    afterMessageAt
      ? dbAll<Record<string, unknown>>(
          `SELECT id, room_key, sender_id, content, image_url, created_at
           FROM messages
           WHERE created_at > ?
             AND (room_key LIKE 'channel:%' OR room_key LIKE ? OR room_key LIKE 'group:%')
           ORDER BY created_at ASC`,
          [afterMessageAt, `%${user.id}%`]
        )
      : Promise.resolve([]),
  ]);

  const myGroupRoomKeys = new Set(myGroups.map((g) => `group:${g.group_id}`));

  // Người dùng thường không xem được trạng thái hoạt động của Admin
  const onlineUserIds = userRows
    .filter((u) => {
      if (u.role === "admin" && user.role !== "admin") return false;
      return isRecentlyOnline(String(u.last_seen_at || ""), onlineSet, u.id);
    })
    .map((u) => u.id);

  const newMessages = newMsgRows
    .filter((m) => {
      const rk = String(m.room_key);
      if (rk.startsWith("group:")) return myGroupRoomKeys.has(rk);
      return true;
    })
    .map((m) => ({
      id: String(m.id),
      roomKey: String(m.room_key),
      senderId: String(m.sender_id),
      content: String(m.content || ""),
      imageUrl: m.image_url ? String(m.image_url) : undefined,
      createdAt: String(m.created_at),
    }));

  return NextResponse.json({
    onlineUserIds,
    newMessages,
  });
}
