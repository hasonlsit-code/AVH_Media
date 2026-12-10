import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbAll, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { broadcastRealtime } from "@/server/realtime";

const ADMIN_ONLY_TAGS = new Set(["ThôngBáoCậpNhật", "ThôngBáoBảoTrì"]);

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const body = await req.json();
    const content = String(body.content || "").trim();
    const rawTag = String(body.tag || "").trim();
    const images: string[] = Array.isArray(body.images)
      ? body.images.map(String).slice(0, 6)
      : [];
    const isPinned = user.role === "admin" && Boolean(body.isPinned) ? 1 : 0;
    const isBirthdayPost = Boolean(body.isBirthdayPost) ? 1 : 0;
    const birthdayUserId = body.birthdayUserId
      ? String(body.birthdayUserId)
      : null;
    const birthdayVideoUrl = body.birthdayVideoUrl
      ? String(body.birthdayVideoUrl)
      : null;

    // Chỉ Admin mới được chọn loại bài Thông báo cập nhật hoặc Thông báo bảo trì
    let tag = "";
    if (isBirthdayPost) {
      tag = "SinhNhật";
    } else if (ADMIN_ONLY_TAGS.has(rawTag) && user.role === "admin") {
      tag = rawTag;
    }

    if (!content && images.length === 0) {
      return NextResponse.json(
        { error: "Bài viết cần có nội dung hoặc ít nhất 1 ảnh." },
        { status: 400 }
      );
    }

    const id = `post-${crypto.randomUUID()}`;
    const nowIso = new Date().toISOString();

    await dbRun(
      `INSERT INTO posts
        (id, author_id, content, tag, images_json, is_pinned, is_birthday_post, birthday_user_id, birthday_video_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        user.id,
        content || "Chia sẻ khoảnh khắc cùng An Viet Media 📸",
        tag,
        JSON.stringify(images),
        isPinned,
        isBirthdayPost,
        birthdayUserId,
        birthdayVideoUrl,
        nowIso,
      ]
    );

    broadcastRealtime("posts_updated");

    // Khi Admin đăng Thông báo cập nhật hoặc Thông báo bảo trì -> gửi thông báo chuông cho toàn bộ thành viên
    if (tag === "ThôngBáoCậpNhật" || tag === "ThôngBáoBảoTrì") {
      const members = await dbAll<{ id: string }>(
        "SELECT id FROM users WHERE is_verified = 1 AND id <> ?",
        [user.id]
      );
      const notifTitle =
        tag === "ThôngBáoBảoTrì"
          ? `🛠️ Thông báo bảo trì từ ${user.fullName}`
          : `📢 Thông báo cập nhật mới từ ${user.fullName}`;
      const snippet = (content || "Bấm để xem chi tiết trên Bảng tin.").slice(
        0,
        130
      );
      for (const m of members) {
        await dbRun(
          `INSERT INTO notifications
            (id, user_id, type, title, body, target_tab, is_read, created_at)
           VALUES (?, ?, 'system', ?, ?, 'feed', 0, ?)`,
          [`notif-${crypto.randomUUID()}`, m.id, notifTitle, snippet, nowIso]
        );
      }
      if (members.length > 0) {
        broadcastRealtime("notifications_updated");
      }
    }

    return NextResponse.json({ ok: true, id });
  } catch (err) {
    console.error("[POST /api/posts]", err);
    return NextResponse.json(
      { error: "Không thể đăng bài viết." },
      { status: 500 }
    );
  }
}
