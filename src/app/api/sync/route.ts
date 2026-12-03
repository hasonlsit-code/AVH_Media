import { NextResponse } from "next/server";
import { dbAll, isRecentlyOnline } from "@/server/db";
import { getSessionUser, touchUserPresence } from "@/server/auth";
import { getOnlineUserIds } from "@/server/realtime";

export const dynamic = "force-dynamic";

/**
 * Endpoint đồng bộ nhẹ phục vụ Realtime Chat + Online Presence trên Vercel Serverless.
 */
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

  const [userRows, newMsgRows] = await Promise.all([
    dbAll<{ id: string; last_seen_at: string }>(
      "SELECT id, last_seen_at FROM users WHERE is_verified = 1"
    ),
    afterMessageAt
      ? dbAll<Record<string, unknown>>(
          `SELECT id, room_key, sender_id, content, image_url, created_at
           FROM messages
           WHERE created_at > ? AND (room_key LIKE 'channel:%' OR room_key LIKE ?)
           ORDER BY created_at ASC`,
          [afterMessageAt, `%${user.id}%`]
        )
      : Promise.resolve([]),
  ]);

  const onlineUserIds = userRows
    .filter((u) => isRecentlyOnline(String(u.last_seen_at || ""), onlineSet, u.id))
    .map((u) => u.id);

  const newMessages = newMsgRows.map((m) => ({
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
