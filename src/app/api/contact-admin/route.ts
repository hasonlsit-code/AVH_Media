import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbAll, dbGet, dbRun } from "@/server/db";
import { getSessionUser, touchUserPresence } from "@/server/auth";
import { broadcastRealtime } from "@/server/realtime";
import { SupportTicketStatus } from "@/types";

export const dynamic = "force-dynamic";

const ALLOWED_STATUSES: SupportTicketStatus[] = [
  "open",
  "in_progress",
  "resolved",
];

function mapTicketRow(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    senderId: String(row.sender_id),
    senderName: String(row.sender_name || "Thành viên"),
    senderAvatar: String(row.sender_avatar || "/logo-mark.png"),
    senderJobTitle: String(row.sender_job_title || ""),
    senderEmail: String(row.sender_email || ""),
    category: String(row.category || "Đề xuất cập nhật"),
    message: String(row.message || ""),
    status: (ALLOWED_STATUSES.includes(row.status as SupportTicketStatus)
      ? row.status
      : "open") as SupportTicketStatus,
    adminReply: String(row.admin_reply || ""),
    repliedBy: row.replied_by ? String(row.replied_by) : null,
    repliedAt: row.replied_at ? String(row.replied_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const baseSql = `
    SELECT
      t.*,
      u.full_name AS sender_name,
      u.avatar_url AS sender_avatar,
      u.job_title AS sender_job_title,
      u.email AS sender_email
    FROM support_tickets t
    LEFT JOIN users u ON u.id = t.sender_id
  `;

  const rows =
    user.role === "admin"
      ? await dbAll<Record<string, unknown>>(
          `${baseSql} ORDER BY CASE t.status WHEN 'open' THEN 0 WHEN 'in_progress' THEN 1 ELSE 2 END, t.created_at DESC`
        )
      : await dbAll<Record<string, unknown>>(
          `${baseSql} WHERE t.sender_id = ? ORDER BY t.created_at DESC`,
          [user.id]
        );

  const tickets = rows.map(mapTicketRow);
  const counts = {
    open: tickets.filter((t) => t.status === "open").length,
    inProgress: tickets.filter((t) => t.status === "in_progress").length,
    resolved: tickets.filter((t) => t.status === "resolved").length,
    total: tickets.length,
  };

  return NextResponse.json({ tickets, counts });
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const body = await req.json();
    const category = String(body.category || "Đề xuất cập nhật").trim();
    const message = String(body.message || "").trim();

    if (!message) {
      return NextResponse.json(
        { error: "Vui lòng nhập nội dung cần gửi Quản trị viên." },
        { status: 400 }
      );
    }

    const admins = await dbAll<{ id: string }>(
      "SELECT id FROM users WHERE role = 'admin' AND is_verified = 1 ORDER BY created_at ASC"
    );
    if (admins.length === 0) {
      return NextResponse.json(
        { error: "Hiện chưa có tài khoản Quản trị viên khả dụng." },
        { status: 404 }
      );
    }

    const id = `tk-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const now = new Date().toISOString();

    await dbRun(
      `INSERT INTO support_tickets
        (id, sender_id, category, message, status, admin_reply, replied_by, replied_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'open', '', NULL, NULL, ?, ?)`,
      [id, user.id, category, message, now, now]
    );
    await touchUserPresence(user.id);

    // Gửi thông báo tới tất cả Admin, nhấn vào nhảy thẳng sang Quản trị (Hộp thư hỗ trợ)
    for (const adm of admins) {
      if (adm.id === user.id) continue;
      await dbRun(
        `INSERT INTO notifications
          (id, user_id, type, title, body, target_tab, is_read, created_at)
         VALUES (?, ?, 'system', ?, ?, 'admin', 0, ?)`,
        [
          `notif-${crypto.randomUUID()}`,
          adm.id,
          `🎧 [${category}] từ ${user.fullName}`,
          message.slice(0, 120),
          now,
        ]
      );
    }

    broadcastRealtime("notifications_updated");
    broadcastRealtime("support_updated");

    return NextResponse.json({
      ok: true,
      ticket: {
        id,
        senderId: user.id,
        senderName: user.fullName,
        senderAvatar: user.avatarUrl,
        senderJobTitle: user.jobTitle,
        senderEmail: user.email,
        category,
        message,
        status: "open",
        adminReply: "",
        repliedBy: null,
        repliedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    });
  } catch (err) {
    console.error("[POST /api/contact-admin]", err);
    return NextResponse.json(
      { error: "Không thể gửi yêu cầu hỗ trợ tới Quản trị viên." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const admin = await getSessionUser();
    if (!admin || admin.role !== "admin") {
      return NextResponse.json({ error: "Chỉ dành cho Admin." }, { status: 403 });
    }

    const body = await req.json();
    const id = String(body.id || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Thiếu mã phiếu." }, { status: 400 });
    }

    const existing = await dbGet<{
      id: string;
      sender_id: string;
      category: string;
      status: SupportTicketStatus;
      admin_reply: string;
    }>("SELECT id, sender_id, category, status, admin_reply FROM support_tickets WHERE id = ?", [
      id,
    ]);

    if (!existing) {
      return NextResponse.json(
        { error: "Phiếu hỗ trợ không tồn tại." },
        { status: 404 }
      );
    }

    const nextStatus: SupportTicketStatus = ALLOWED_STATUSES.includes(body.status)
      ? body.status
      : existing.status;
    const hasNewReply =
      typeof body.adminReply === "string" &&
      body.adminReply.trim() !== existing.admin_reply;
    const nextReply =
      typeof body.adminReply === "string"
        ? body.adminReply.trim()
        : existing.admin_reply;
    const now = new Date().toISOString();

    await dbRun(
      `UPDATE support_tickets
       SET status = ?, admin_reply = ?, replied_by = ?, replied_at = ?, updated_at = ?
       WHERE id = ?`,
      [
        nextStatus,
        nextReply,
        hasNewReply ? admin.id : null,
        hasNewReply ? now : null,
        now,
        id,
      ]
    );

    if (existing.sender_id !== admin.id && (hasNewReply || nextStatus !== existing.status)) {
      const statusLabel =
        nextStatus === "resolved"
          ? "Đã giải quyết"
          : nextStatus === "in_progress"
          ? "Đang xử lý"
          : "Mở lại";
      await dbRun(
        `INSERT INTO notifications
          (id, user_id, type, title, body, target_tab, is_read, created_at)
         VALUES (?, ?, 'system', ?, ?, 'feed', 0, ?)`,
        [
          `notif-${crypto.randomUUID()}`,
          existing.sender_id,
          `🛡️ Admin phản hồi [${existing.category}] (${statusLabel})`,
          nextReply
            ? nextReply.slice(0, 140)
            : `Trạng thái yêu cầu #${id} đã chuyển sang "${statusLabel}".`,
          now,
        ]
      );
      broadcastRealtime("notifications_updated");
    }

    broadcastRealtime("support_updated");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[PATCH /api/contact-admin]", err);
    return NextResponse.json(
      { error: "Không thể cập nhật phiếu hỗ trợ." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Chỉ dành cho Admin." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Thiếu mã phiếu." }, { status: 400 });
  }

  await dbRun("DELETE FROM support_tickets WHERE id = ?", [id]);
  broadcastRealtime("support_updated");
  return NextResponse.json({ ok: true });
}
