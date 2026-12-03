import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbGet, dbRun } from "@/server/db";
import { generateOtpCode } from "@/server/auth";
import { sendActivationEmail } from "@/server/mailer";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();

    if (!email) {
      return NextResponse.json({ error: "Thiếu địa chỉ email." }, { status: 400 });
    }

    const user = await dbGet<{
      id: string;
      full_name: string;
      is_verified: number;
    }>(
      "SELECT id, full_name, is_verified FROM users WHERE LOWER(email) = LOWER(?)",
      [email]
    );

    if (!user) {
      return NextResponse.json(
        { error: "Không tìm thấy tài khoản với email này." },
        { status: 404 }
      );
    }

    if (Number(user.is_verified) === 1) {
      return NextResponse.json(
        { error: "Tài khoản này đã được kích hoạt." },
        { status: 400 }
      );
    }

    const latest = await dbGet<{ created_at: string }>(
      "SELECT created_at FROM email_verifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 1",
      [user.id]
    );

    if (latest) {
      const diffSec = Math.floor(
        (Date.now() - new Date(latest.created_at).getTime()) / 1000
      );
      if (diffSec < 30) {
        return NextResponse.json(
          { error: `Vui lòng đợi ${30 - diffSec} giây trước khi gửi lại.` },
          { status: 429 }
        );
      }
    }

    const now = new Date();
    const nowIso = now.toISOString();
    await dbRun(
      "UPDATE email_verifications SET used_at = ? WHERE user_id = ? AND used_at IS NULL",
      [nowIso, user.id]
    );

    const code = generateOtpCode();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
    await dbRun(
      `INSERT INTO email_verifications (id, user_id, email, code, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [`otp-${crypto.randomUUID()}`, user.id, email, code, expiresAt, nowIso]
    );

    const mailResult = await sendActivationEmail({
      to: email,
      fullName: user.full_name,
      code,
    });

    return NextResponse.json({
      ok: true,
      sentVia: mailResult.provider,
      sentToRealEmail: mailResult.sentToRealEmail,
      outboxPreviewUrl: mailResult.outboxId
        ? `/api/dev-mail?id=${encodeURIComponent(mailResult.outboxId)}`
        : null,
    });
  } catch (err) {
    console.error("[POST /api/auth/resend-code]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Gửi lại mã thất bại: ${err.message}`
            : "Gửi lại mã thất bại.",
      },
      { status: 500 }
    );
  }
}
