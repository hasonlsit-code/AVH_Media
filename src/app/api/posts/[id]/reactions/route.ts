import { NextResponse } from "next/server";
import { dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { broadcastRealtime } from "@/server/realtime";

const ALLOWED = new Set(["heart", "fire", "party", "laugh"]);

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
    return NextResponse.json({ error: "Cảm xúc không hợp lệ." }, { status: 400 });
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
    await dbRun(
      "INSERT INTO post_reactions (post_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING",
      [postId, user.id, emoji, new Date().toISOString()]
    );
  }

  broadcastRealtime("posts_updated");
  return NextResponse.json({ ok: true });
}
