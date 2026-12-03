import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  dbGet,
  dbRun,
  getSetting,
  hashPassword,
  makeInitialsAvatar,
} from "@/server/db";
import { generateOtpCode } from "@/server/auth";
import { sendActivationEmail } from "@/server/mailer";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const fullName = String(body.fullName || "").trim();
    const jobTitle = String(body.jobTitle || "Thành viên").trim();
    const birthday = String(body.birthday || "").trim();
    const inviteCode = String(body.inviteCode || "").trim();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Địa chỉ email không hợp lệ." },
        { status: 400 }
      );
    }
    if (!fullName || fullName.length < 2) {
      return NextResponse.json(
        { error: "Vui lòng nhập đầy đủ họ và tên." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Mật khẩu phải có ít nhất 6 ký tự." },
        { status: 400 }
      );
    }
    if (!birthday || !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) {
      return NextResponse.json(
        { error: "Vui lòng chọn ngày sinh hợp lệ." },
        { status: 400 }
      );
    }

    const requireInvite =
      (await getSetting("require_invite_code", "false")) === "true";
    const expectedInvite = (await getSetting("invite_code", "")).trim();
    if (
      requireInvite &&
      expectedInvite &&
      inviteCode.toUpperCase() !== expectedInvite.toUpperCase()
    ) {
      return NextResponse.json(
        { error: "Mã mời nội bộ không chính xác." },
        { status: 403 }
      );
    }

    const existing = await dbGet<{ id: string; is_verified: number }>(
      "SELECT id, is_verified FROM users WHERE LOWER(email) = LOWER(?)",
      [email]
    );

    if (existing && Number(existing.is_verified) === 1) {
      return NextResponse.json(
        { error: "Email này đã được đăng ký và kích hoạt. Vui lòng đăng nhập." },
        { status: 409 }
      );
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const passwordHash = hashPassword(password);
    let userId: string;

    if (existing) {
      userId = existing.id;
      await dbRun(
        `UPDATE users
         SET password_hash = ?, full_name = ?, avatar_url = ?, department = '', job_title = ?, birthday = ?, updated_at = ?
         WHERE id = ?`,
        [
          passwordHash,
          fullName,
          makeInitialsAvatar(fullName),
          jobTitle || "Thành viên",
          birthday,
          nowIso,
          userId,
        ]
      );
    } else {
      userId = `u-${crypto.randomUUID()}`;
      await dbRun(
        `INSERT INTO users
          (id, email, password_hash, full_name, avatar_url, role, department, job_title, birthday, hide_birth_year, bio, is_verified, last_seen_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'member', '', ?, ?, 0, '', 0, '', ?, ?)`,
        [
          userId,
          email,
          passwordHash,
          fullName,
          makeInitialsAvatar(fullName),
          jobTitle || "Thành viên",
          birthday,
          nowIso,
          nowIso,
        ]
      );
    }

    await dbRun(
      "UPDATE email_verifications SET used_at = ? WHERE user_id = ? AND used_at IS NULL",
      [nowIso, userId]
    );

    const code = generateOtpCode();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
    await dbRun(
      `INSERT INTO email_verifications (id, user_id, email, code, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [`otp-${crypto.randomUUID()}`, userId, email, code, expiresAt, nowIso]
    );

    const mailResult = await sendActivationEmail({
      to: email,
      fullName,
      code,
    });

    return NextResponse.json({
      ok: true,
      requiresVerification: true,
      email,
      sentVia: mailResult.provider,
      sentToRealEmail: mailResult.sentToRealEmail,
      outboxPreviewUrl: mailResult.outboxId
        ? `/api/dev-mail?id=${encodeURIComponent(mailResult.outboxId)}`
        : null,
    });
  } catch (err) {
    console.error("[POST /api/auth/register]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Không thể đăng ký hoặc gửi email: ${err.message}`
            : "Đã xảy ra lỗi khi đăng ký.",
      },
      { status: 500 }
    );
  }
}
