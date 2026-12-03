import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { broadcastRealtime } from "@/server/realtime";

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
  const content = String(body.content || "").trim();
  if (!content) {
    return NextResponse.json(
      { error: "Nội dung bình luận không được trống." },
      { status: 400 }
    );
  }

  const post = await dbGet<{ author_id: string }>(
    "SELECT author_id FROM posts WHERE id = ?",
    [postId]
  );
  if (!post) {
    return NextResponse.json(
      { error: "Không tìm thấy bài viết." },
      { status: 404 }
    );
  }

  const nowIso = new Date().toISOString();
  const id = `c-${crypto.randomUUID()}`;

  await dbRun(
    "INSERT INTO post_comments (id, post_id, author_id, content, created_at) VALUES (?, ?, ?, ?, ?)",
    [id, postId, user.id, content, nowIso]
  );

  if (post.author_id !== user.id) {
    await dbRun(
      `INSERT INTO notifications
        (id, user_id, type, title, body, target_tab, is_read, created_at)
       VALUES (?, ?, 'comment', ?, ?, 'feed', 0, ?)`,
      [
        `notif-${crypto.randomUUID()}`,
        post.author_id,
        `💬 ${user.fullName} đã bình luận bài viết của bạn`,
        content.slice(0, 100),
        nowIso,
      ]
    );
    broadcastRealtime("notifications_updated");
  }

  broadcastRealtime("posts_updated");
  return NextResponse.json({ ok: true, id });
}
