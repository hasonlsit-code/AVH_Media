import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { dbRun, getSetting } from "@/server/db";

export interface MailConfigStatus {
  configured: boolean;
  provider: "smtp" | "resend" | "outbox";
  host: string;
  port: number;
  user: string;
  from: string;
}

export async function getEffectiveMailConfig() {
  const [
    smtpHostRaw,
    smtpPortRaw,
    smtpSecureRaw,
    smtpUserRaw,
    smtpPassRaw,
    smtpFromRaw,
    resendKeyRaw,
    resendFromRaw,
  ] = await Promise.all([
    getSetting("smtp_host", process.env.SMTP_HOST || ""),
    getSetting("smtp_port", process.env.SMTP_PORT || "465"),
    getSetting("smtp_secure", process.env.SMTP_SECURE || ""),
    getSetting("smtp_user", process.env.SMTP_USER || ""),
    getSetting("smtp_pass", process.env.SMTP_PASS || ""),
    getSetting("smtp_from", process.env.SMTP_FROM || ""),
    getSetting("resend_api_key", process.env.RESEND_API_KEY || ""),
    getSetting("resend_from", process.env.RESEND_FROM_EMAIL || ""),
  ]);

  const smtpHost = smtpHostRaw.trim();
  const smtpPort = Number(smtpPortRaw || "465") || 465;
  const smtpSecure = smtpSecureRaw
    ? smtpSecureRaw === "true"
    : smtpPort === 465;
  const smtpUser = smtpUserRaw.trim();
  const smtpPass = smtpPassRaw.trim();
  const smtpFrom =
    smtpFromRaw.trim() ||
    (smtpUser
      ? `An Viet Media <${smtpUser}>`
      : "An Viet Media <no-reply@anvietmedia.vn>");
  const resendApiKey = resendKeyRaw.trim();
  const resendFrom =
    resendFromRaw.trim() || "An Viet Media <onboarding@resend.dev>";

  return {
    smtpHost,
    smtpPort,
    smtpSecure,
    smtpUser,
    smtpPass,
    smtpFrom,
    resendApiKey,
    resendFrom,
  };
}

export async function getMailConfigStatus(): Promise<MailConfigStatus> {
  const cfg = await getEffectiveMailConfig();
  if (cfg.smtpHost && cfg.smtpUser && cfg.smtpPass) {
    return {
      configured: true,
      provider: "smtp",
      host: cfg.smtpHost,
      port: cfg.smtpPort,
      user: cfg.smtpUser,
      from: cfg.smtpFrom,
    };
  }
  if (cfg.resendApiKey) {
    return {
      configured: true,
      provider: "resend",
      host: "api.resend.com",
      port: 443,
      user: "Resend API",
      from: cfg.resendFrom,
    };
  }
  return {
    configured: false,
    provider: "outbox",
    host: cfg.smtpHost || "smtp.gmail.com",
    port: cfg.smtpPort || 465,
    user: cfg.smtpUser || "",
    from: cfg.smtpFrom,
  };
}

export interface SendMailResult {
  provider: "smtp" | "resend" | "outbox";
  sentToRealEmail: boolean;
  outboxId?: string;
}

export async function sendMail({
  to,
  subject,
  html,
  text,
}: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<SendMailResult> {
  const cfg = await getEffectiveMailConfig();

  // 1. Gửi email thật qua SMTP (Gmail App Password, Brevo, Zoho, Outlook...)
  if (cfg.smtpHost && cfg.smtpUser && cfg.smtpPass) {
    const transporter = nodemailer.createTransport({
      host: cfg.smtpHost,
      port: cfg.smtpPort,
      secure: cfg.smtpSecure,
      auth: {
        user: cfg.smtpUser,
        pass: cfg.smtpPass,
      },
    });

    await transporter.sendMail({
      from: cfg.smtpFrom,
      to,
      subject,
      text,
      html,
    });

    return { provider: "smtp", sentToRealEmail: true };
  }

  // 2. Gửi email thật qua Resend API
  if (cfg.resendApiKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: cfg.resendFrom,
        to: [to],
        subject,
        html,
        text,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Resend API lỗi (${res.status}): ${errBody}`);
    }

    return { provider: "resend", sentToRealEmail: true };
  }

  // 3. Lưu thư HTML vào bảng dev_mail_outbox trong DB (hoạt động tốt cả trên Vercel Serverless khi chưa cấu hình SMTP)
  const outboxId = crypto.randomUUID();
  await dbRun(
    "INSERT INTO dev_mail_outbox (id, recipient, subject, html, created_at) VALUES (?, ?, ?, ?, ?)",
    [outboxId, to, subject, html, new Date().toISOString()]
  );

  console.log(`\n[AN VIET MEDIA OUTBOX] To: ${to} | Subject: ${subject}\n${text}\n`);

  return {
    provider: "outbox",
    sentToRealEmail: false,
    outboxId,
  };
}

export async function sendActivationEmail({
  to,
  fullName,
  code,
}: {
  to: string;
  fullName: string;
  code: string;
}): Promise<SendMailResult> {
  const subject = `[An Viet Media] Mã kích hoạt tài khoản: ${code}`;
  const text = `Xin chào ${fullName},\n\nMã kích hoạt tài khoản An Viet Media của bạn là: ${code}\n\nMã có hiệu lực trong 15 phút.\n\nAn Viet Media`;

  const html = `
  <!DOCTYPE html>
  <html lang="vi">
  <head><meta charset="utf-8" /></head>
  <body style="margin:0;padding:24px;background:#F4FAFA;font-family:'Segoe UI',Arial,sans-serif;color:#102848;">
    <div style="max-width:540px;margin:0 auto;background:#FFFFFF;border-radius:20px;border:1px solid #DFF0F1;overflow:hidden;box-shadow:0 8px 24px rgba(16,40,72,0.08);">
      <div style="background:linear-gradient(135deg,#102848 0%,#267A89 60%,#4DC0C4 100%);padding:28px 32px;color:#FFFFFF;text-align:center;">
        <div style="font-size:13px;font-weight:700;letter-spacing:2px;color:#F4D03F;text-transform:uppercase;">AN VIET MEDIA</div>
        <h1 style="margin:8px 0 0;font-size:22px;font-weight:800;">Kích Hoạt Tài Khoản</h1>
      </div>
      <div style="padding:32px;">
        <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Xin chào <b>${fullName}</b>,</p>
        <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#2E4A6B;">
          Nhập mã xác thực 6 chữ số dưới đây để hoàn tất kích hoạt tài khoản tại <b>An Viet Media</b>:
        </p>
        <div style="text-align:center;margin:24px 0;">
          <div style="display:inline-block;padding:16px 34px;border-radius:16px;background:#E6F7F8;border:2px dashed #4DC0C4;font-size:34px;font-weight:800;letter-spacing:10px;color:#102848;">
            ${code}
          </div>
        </div>
        <p style="margin:0;font-size:12px;color:#7C93AD;text-align:center;">
          Mã có hiệu lực trong 15 phút.<br/>
          © ${new Date().getFullYear()} An Viet Media
        </p>
      </div>
    </div>
  </body>
  </html>`;

  return sendMail({ to, subject, html, text });
}

export async function sendBirthdayEmail({
  to,
  fullName,
}: {
  to: string;
  fullName: string;
}) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const subject = `🎂 Chúc mừng sinh nhật ${fullName} — An Viet Media!`;
  const text = `Chúc mừng sinh nhật ${fullName}! Xem video chúc mừng dành riêng cho bạn tại ${appUrl}.`;
  const html = `
  <!DOCTYPE html>
  <html lang="vi">
  <head><meta charset="utf-8" /></head>
  <body style="margin:0;padding:24px;background:#F4FAFA;font-family:'Segoe UI',Arial,sans-serif;color:#102848;">
    <div style="max-width:540px;margin:0 auto;background:#FFFFFF;border-radius:20px;border:1px solid #DFF0F1;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#102848 0%,#4DC0C4 100%);padding:30px;color:#FFFFFF;text-align:center;">
        <div style="font-size:38px;">🎂🎉</div>
        <h1 style="margin:8px 0 0;font-size:22px;">Chúc Mừng Sinh Nhật ${fullName}!</h1>
      </div>
      <div style="padding:28px;text-align:center;">
        <p style="font-size:14px;line-height:1.6;color:#2E4A6B;">
          <b>An Viet Media</b> đã chuẩn bị sẵn Video chúc mừng sinh nhật dành riêng cho bạn.
        </p>
        <a href="${appUrl}" style="display:inline-block;margin-top:16px;padding:12px 24px;background:#4DC0C4;color:#FFFFFF;text-decoration:none;border-radius:12px;font-weight:700;font-size:14px;">
          🎬 Xem Video Chúc Mừng
        </a>
      </div>
    </div>
  </body>
  </html>`;

  return sendMail({ to, subject, html, text });
}
