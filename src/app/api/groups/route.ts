import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbAll, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { broadcastRealtime } from "@/server/realtime";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const body = await req.json();
    const name = String(body.name || "").trim();
    const rawMemberIds: string[] = Array.isArray(body.memberIds)
      ? body.memberIds.map(String)
      : [];

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: "Tên nhóm chat cần ít nhất 2 ký tự." },
        { status: 400 }
      );
    }

    // Xác thực danh sách thành viên hợp lệ
    const verifiedUsers = await dbAll<{ id: string }>(
      "SELECT id FROM users WHERE is_verified = 1"
    );
    const validSet = new Set(verifiedUsers.map((u) => u.id));

    const uniqueMemberIds = new Set<string>([user.id]);
    for (const id of rawMemberIds) {
      if (validSet.has(id)) uniqueMemberIds.add(id);
    }

    if (uniqueMemberIds.size < 2) {
      return NextResponse.json(
        { error: "Vui lòng chọn ít nhất 1 thành viên khác vào nhóm." },
        { status: 400 }
      );
    }

    const groupId = `grp-${crypto.randomUUID().slice(0, 10)}`;
    const nowIso = new Date().toISOString();

    await dbRun(
      "INSERT INTO chat_groups (id, name, created_by, created_at) VALUES (?, ?, ?, ?)",
      [groupId, name.slice(0, 60), user.id, nowIso]
    );

    for (const memberId of uniqueMemberIds) {
      await dbRun(
        "INSERT INTO chat_group_members (group_id, user_id, added_by, joined_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING",
        [groupId, memberId, user.id, nowIso]
      );

      if (memberId !== user.id) {
        await dbRun(
          `INSERT INTO notifications
            (id, user_id, type, title, body, target_tab, is_read, created_at)
           VALUES (?, ?, 'chat', ?, ?, 'chat', 0, ?)`,
          [
            `notif-${crypto.randomUUID()}`,
            memberId,
            `💬 ${user.fullName} đã thêm bạn vào nhóm "${name.slice(0, 50)}"`,
            "Bấm để vào trò chuyện cùng nhóm.",
            nowIso,
          ]
        );
      }
    }

    broadcastRealtime("channels_updated");
    broadcastRealtime("notifications_updated");

    return NextResponse.json({
      ok: true,
      group: {
        id: groupId,
        name: name.slice(0, 60),
        createdBy: user.id,
        memberIds: Array.from(uniqueMemberIds),
        createdAt: nowIso,
      },
    });
  } catch (err) {
    console.error("[POST /api/groups]", err);
    return NextResponse.json(
      { error: "Không thể tạo nhóm chat." },
      { status: 500 }
    );
  }
}
