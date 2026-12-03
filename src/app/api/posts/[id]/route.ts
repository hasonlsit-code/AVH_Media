import { NextResponse } from "next/server";
import { dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { broadcastRealtime } from "@/server/realtime";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  if (user.role !== "admin") {
    return NextResponse.json(
      { error: "Chỉ Admin mới có quyền ghim bài viết." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const body = await req.json();
  await dbRun("UPDATE posts SET is_pinned = ? WHERE id = ?", [
    body.isPinned ? 1 : 0,
    id,
  ]);
  broadcastRealtime("posts_updated");
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const { id } = await context.params;
  const post = await dbGet<{ author_id: string }>(
    "SELECT author_id FROM posts WHERE id = ?",
    [id]
  );

  if (!post) {
    return NextResponse.json(
      { error: "Không tìm thấy bài viết." },
      { status: 404 }
    );
  }

  if (post.author_id !== user.id && user.role !== "admin") {
    return NextResponse.json(
      { error: "Bạn không có quyền xóa bài viết này." },
      { status: 403 }
    );
  }

  await dbRun("DELETE FROM posts WHERE id = ?", [id]);
  broadcastRealtime("posts_updated");
  return NextResponse.json({ ok: true });
}
