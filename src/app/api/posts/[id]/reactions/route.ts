import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { broadcastRealtime } from "@/server/realtime";

const ALLOWED = new Set(["heart", "fire", "party", "laugh"]);
const EMOJI_LABELS: Record<string, string> = {
  heart: "❤️ Thích",
  fire: "🔥 Cháy",
  party: "🎉 Chúc mừng",
  laugh: "😂 Haha",
};

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const { id: postId } = await context.params;
  const body = await req.json();
  const emoji = String(body.emoji || "");
  if (!ALLOWED.has(emoji)) {
    return NextResponse.json(
      { error: "Cảm xúc không hợp lệ." },
      { status: 400 }
    );
  }

  const exists = await dbGet(
    "SELECT 1 as ok FROM post_reactions WHERE post_id = ? AND user_id = ? AND emoji = ?",
    [postId, user.id, emoji]
  );

  if (exists) {
    await dbRun(
      "DELETE FROM post_reactions WHERE post_id = ? AND user_id = ? AND emoji = ?",
      [postId, user.id, emoji]
    );
  } else {
    const nowIso = new Date().toISOString();
    await dbRun(
      "INSERT INTO post_reactions (post_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING",
      [postId, user.id, emoji, nowIso]
    );

    // Gửi thông báo cảm xúc cho chủ bài viết (tránh tạo trùng nếu đã có thông báo cảm xúc chưa đọc từ cùng người này)
    const post = await dbGet<{ author_id: string; content: string }>(
      "SELECT author_id, content FROM posts WHERE id = ?",
      [postId]
    );
    if (post && post.author_id !== user.id) {
      const notifTitle = `${EMOJI_LABELS[emoji] || "❤️"} — ${user.fullName} đã thả cảm xúc bài viết của bạn`;
      const dupUnread = await dbGet<{ id: string }>(
        "SELECT id FROM notifications WHERE user_id = ? AND type = 'reaction' AND is_read = 0 AND title = ? LIMIT 1",
        [post.author_id, notifTitle]
      );
      if (!dupUnread) {
        await dbRun(
          `INSERT INTO notifications
            (id, user_id, type, title, body, target_tab, is_read, created_at)
           VALUES (?, ?, 'reaction', ?, ?, 'feed', 0, ?)`,
          [
            `notif-${crypto.randomUUID()}`,
            post.author_id,
            notifTitle,
            String(post.content || "").slice(0, 100),
            nowIso,
          ]
        );
        broadcastRealtime("notifications_updated");
      }
    }
  }

  broadcastRealtime("posts_updated");
  return NextResponse.json({ ok: true });
}
