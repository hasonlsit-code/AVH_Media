import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbAll, dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { broadcastRealtime } from "@/server/realtime";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const { id: groupId } = await context.params;
    const membership = await dbGet(
      "SELECT 1 as ok FROM chat_group_members WHERE group_id = ? AND user_id = ?",
      [groupId, user.id]
    );
    if (!membership) {
      return NextResponse.json(
        { error: "Bạn không thuộc nhóm chat này." },
        { status: 403 }
      );
    }

    const group = await dbGet<{ id: string; name: string }>(
      "SELECT id, name FROM chat_groups WHERE id = ?",
      [groupId]
    );
    if (!group) {
      return NextResponse.json(
        { error: "Không tìm thấy nhóm chat." },
        { status: 404 }
      );
    }

    const body = await req.json();
    const memberIds: string[] = Array.isArray(body.memberIds)
      ? body.memberIds.map(String)
      : [];
    if (memberIds.length === 0) {
      return NextResponse.json(
        { error: "Vui lòng chọn thành viên cần thêm." },
        { status: 400 }
      );
    }

    const verified = await dbAll<{ id: string }>(
      "SELECT id FROM users WHERE is_verified = 1"
    );
    const validSet = new Set(verified.map((u) => u.id));
    const nowIso = new Date().toISOString();

    let added = 0;
    for (const targetId of memberIds) {
      if (!validSet.has(targetId)) continue;
      const already = await dbGet(
        "SELECT 1 as ok FROM chat_group_members WHERE group_id = ? AND user_id = ?",
        [groupId, targetId]
      );
      if (already) continue;

      await dbRun(
        "INSERT INTO chat_group_members (group_id, user_id, added_by, joined_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING",
        [groupId, targetId, user.id, nowIso]
      );
      added++;

      await dbRun(
        `INSERT INTO notifications
          (id, user_id, type, title, body, target_tab, is_read, created_at)
         VALUES (?, ?, 'chat', ?, ?, 'chat', 0, ?)`,
        [
          `notif-${crypto.randomUUID()}`,
          targetId,
          `💬 ${user.fullName} đã thêm bạn vào nhóm "${group.name}"`,
          "Bấm để tham gia trò chuyện cùng nhóm.",
          nowIso,
        ]
      );
    }

    broadcastRealtime("channels_updated");
    if (added > 0) broadcastRealtime("notifications_updated");

    return NextResponse.json({ ok: true, added });
  } catch (err) {
    console.error("[POST /api/groups/[id]/members]", err);
    return NextResponse.json(
      { error: "Không thể thêm thành viên vào nhóm." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const { id: groupId } = await context.params;
    const { searchParams } = new URL(req.url);
    const targetUserId = searchParams.get("userId") || user.id;

    const group = await dbGet<{ id: string; created_by: string }>(
      "SELECT id, created_by FROM chat_groups WHERE id = ?",
      [groupId]
    );
    if (!group) {
      return NextResponse.json(
        { error: "Không tìm thấy nhóm chat." },
        { status: 404 }
      );
    }

    // Tự rời nhóm hoặc người tạo nhóm xóa thành viên khác
    if (
      targetUserId !== user.id &&
      group.created_by !== user.id &&
      user.role !== "admin"
    ) {
      return NextResponse.json(
        { error: "Bạn không có quyền xóa thành viên này khỏi nhóm." },
        { status: 403 }
      );
    }

    await dbRun(
      "DELETE FROM chat_group_members WHERE group_id = ? AND user_id = ?",
      [groupId, targetUserId]
    );

    const remaining = await dbAll<{ user_id: string }>(
      "SELECT user_id FROM chat_group_members WHERE group_id = ?",
      [groupId]
    );
    if (remaining.length === 0) {
      await dbRun("DELETE FROM chat_groups WHERE id = ?", [groupId]);
    }

    broadcastRealtime("channels_updated");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[DELETE /api/groups/[id]/members]", err);
    return NextResponse.json(
      { error: "Không thể rời/xóa khỏi nhóm." },
      { status: 500 }
    );
  }
}
