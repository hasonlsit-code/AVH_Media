import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbAll, dbRun, getSetting, mapUserRow, setSetting } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import {
  getEffectiveMailConfig,
  getMailConfigStatus,
  sendMail,
} from "@/server/mailer";
import { broadcastRealtime, getOnlineUserIds } from "@/server/realtime";
import { checkAndProcessTodayBirthdays } from "@/server/birthdayCron";
import {
  DEFAULT_GEMINI_MODEL,
  getAiRuntimeConfig,
  testAiConnection,
} from "@/server/aiCompanion";

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Chỉ dành cho Admin." }, { status: 403 });
  }

  const online = getOnlineUserIds();
  const [rows, mailStatus, effective, requireInviteRaw, inviteCode, aiConfig] =
    await Promise.all([
      dbAll<Record<string, unknown>>(
        "SELECT * FROM users ORDER BY created_at DESC"
      ),
      getMailConfigStatus(),
      getEffectiveMailConfig(),
      getSetting("require_invite_code", "false"),
      getSetting("invite_code", "ANVIET2026"),
      getAiRuntimeConfig(),
    ]);

  return NextResponse.json({
    users: rows.map((u) => mapUserRow(u, online)),
    mailStatus,
    settings: {
      smtpHost: effective.smtpHost || "smtp.gmail.com",
      smtpPort: String(effective.smtpPort || 465),
      smtpSecure: effective.smtpSecure,
      smtpUser: effective.smtpUser,
      hasSmtpPass: Boolean(effective.smtpPass),
      smtpFrom: effective.smtpFrom,
      hasResendKey: Boolean(effective.resendApiKey),
      requireInviteCode: requireInviteRaw === "true",
      inviteCode,
    },
    aiSettings: {
      provider: aiConfig.provider,
      hasApiKey: Boolean(aiConfig.apiKey),
      model: aiConfig.model || DEFAULT_GEMINI_MODEL,
      baseUrl: aiConfig.baseUrl,
      assistantName: aiConfig.assistantName,
      extraPrompt: aiConfig.extraPrompt,
    },
  });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Chỉ dành cho Admin." }, { status: 403 });
  }

  const body = await req.json();
  const action = String(body.action || "");

  if (action === "save_settings") {
    if (body.smtpHost !== undefined)
      await setSetting("smtp_host", String(body.smtpHost).trim());
    if (body.smtpPort !== undefined)
      await setSetting("smtp_port", String(body.smtpPort).trim());
    if (body.smtpSecure !== undefined)
      await setSetting("smtp_secure", body.smtpSecure ? "true" : "false");
    if (body.smtpUser !== undefined)
      await setSetting("smtp_user", String(body.smtpUser).trim());
    if (body.smtpPass && String(body.smtpPass).trim() !== "") {
      await setSetting("smtp_pass", String(body.smtpPass).trim());
    }
    if (body.smtpFrom !== undefined)
      await setSetting("smtp_from", String(body.smtpFrom).trim());
    if (body.resendApiKey && String(body.resendApiKey).trim() !== "") {
      await setSetting("resend_api_key", String(body.resendApiKey).trim());
    }
    if (body.requireInviteCode !== undefined) {
      await setSetting(
        "require_invite_code",
        body.requireInviteCode ? "true" : "false"
      );
    }
    if (body.inviteCode !== undefined) {
      await setSetting("invite_code", String(body.inviteCode).trim());
    }
    return NextResponse.json({
      ok: true,
      mailStatus: await getMailConfigStatus(),
    });
  }

  if (action === "test_email") {
    const to = String(body.to || admin.email).trim();
    try {
      const res = await sendMail({
        to,
        subject: "[An Viet Media] Kiểm tra cấu hình Email thành công",
        text: "Email test từ hệ thống quản trị An Viet Media đã gửi thành công!",
        html: `<div style="font-family:sans-serif;padding:20px;border-radius:12px;border:1px solid #DFF0F1;background:#F4FAFA;"><h3 style="color:#102848;">✅ Kết nối Email thành công!</h3><p>Hệ thống <b>An Viet Media</b> đã sẵn sàng gửi mã kích hoạt về email.</p></div>`,
      });
      return NextResponse.json({ ok: true, result: res });
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? `Gửi email thử thất bại: ${err.message}`
              : "Gửi email thử thất bại.",
        },
        { status: 400 }
      );
    }
  }

  if (action === "create_channel") {
    const rawName = String(body.name || "").trim();
    const description = String(body.description || "").trim();
    if (!rawName) {
      return NextResponse.json(
        { error: "Tên kênh không được trống." },
        { status: 400 }
      );
    }
    const slug = rawName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    if (!slug) {
      return NextResponse.json(
        { error: "Tên kênh không hợp lệ." },
        { status: 400 }
      );
    }

    await dbRun(
      `INSERT INTO channels (id, slug, name, description, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (slug) DO NOTHING`,
      [
        `ch-${crypto.randomUUID().slice(0, 8)}`,
        slug,
        rawName,
        description,
        admin.id,
        new Date().toISOString(),
      ]
    );
    broadcastRealtime("channels_updated");
    return NextResponse.json({ ok: true });
  }

  if (action === "save_ai_settings") {
    const provider =
      body.provider === "openai_compatible" ? "openai_compatible" : "gemini";
    await setSetting("ai_provider", provider);
    if (body.clearApiKey === true) {
      await setSetting("ai_api_key", "");
    } else if (body.apiKey && String(body.apiKey).trim() !== "") {
      await setSetting("ai_api_key", String(body.apiKey).trim());
    }
    if (body.model !== undefined) {
      await setSetting(
        "ai_model",
        String(body.model).trim() || DEFAULT_GEMINI_MODEL
      );
    }
    if (body.baseUrl !== undefined) {
      await setSetting("ai_base_url", String(body.baseUrl).trim());
    }
    if (body.assistantName !== undefined) {
      await setSetting(
        "ai_name",
        String(body.assistantName).trim() || "An Viet Companion"
      );
    }
    if (body.extraPrompt !== undefined) {
      await setSetting("ai_extra_prompt", String(body.extraPrompt).trim());
    }
    const aiConfig = await getAiRuntimeConfig();
    return NextResponse.json({
      ok: true,
      aiSettings: {
        provider: aiConfig.provider,
        hasApiKey: Boolean(aiConfig.apiKey),
        model: aiConfig.model,
        baseUrl: aiConfig.baseUrl,
        assistantName: aiConfig.assistantName,
        extraPrompt: aiConfig.extraPrompt,
      },
    });
  }

  if (action === "test_ai") {
    try {
      const saved = await getAiRuntimeConfig();
      const cfg = {
        ...saved,
        provider:
          body.provider === "openai_compatible"
            ? ("openai_compatible" as const)
            : body.provider === "gemini"
            ? ("gemini" as const)
            : saved.provider,
        apiKey:
          body.apiKey && String(body.apiKey).trim() !== ""
            ? String(body.apiKey).trim()
            : saved.apiKey,
        model:
          body.model && String(body.model).trim() !== ""
            ? String(body.model).trim()
            : saved.model,
        baseUrl:
          body.baseUrl !== undefined
            ? String(body.baseUrl).trim() || saved.baseUrl
            : saved.baseUrl,
        assistantName:
          body.assistantName && String(body.assistantName).trim() !== ""
            ? String(body.assistantName).trim()
            : saved.assistantName,
      };
      const reply = await testAiConnection(cfg);
      return NextResponse.json({ ok: true, reply });
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? `Kết nối AI thất bại: ${err.message}`
              : "Kết nối AI thất bại.",
        },
        { status: 400 }
      );
    }
  }

  if (action === "run_birthday_check") {
    const result = await checkAndProcessTodayBirthdays(true);
    return NextResponse.json({ ok: true, result });
  }

  return NextResponse.json(
    { error: "Hành động không hợp lệ." },
    { status: 400 }
  );
}

export async function PATCH(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Chỉ dành cho Admin." }, { status: 403 });
  }

  const body = await req.json();
  const userId = String(body.userId || "");
  if (!userId || userId === admin.id) {
    return NextResponse.json(
      { error: "Không thể tự thay đổi quyền tài khoản của chính bạn." },
      { status: 400 }
    );
  }

  if (body.role === "admin" || body.role === "member") {
    await dbRun("UPDATE users SET role = ?, updated_at = ? WHERE id = ?", [
      body.role,
      new Date().toISOString(),
      userId,
    ]);
  }
  broadcastRealtime("users_updated");
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Chỉ dành cho Admin." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");
  const channelId = searchParams.get("channelId");

  if (userId) {
    if (userId === admin.id) {
      return NextResponse.json(
        { error: "Không thể xóa tài khoản Admin đang đăng nhập." },
        { status: 400 }
      );
    }
    await dbRun("DELETE FROM users WHERE id = ?", [userId]);
    broadcastRealtime("users_updated");
    return NextResponse.json({ ok: true });
  }

  if (channelId) {
    await dbRun("DELETE FROM channels WHERE id = ? AND slug != 'chung'", [
      channelId,
    ]);
    broadcastRealtime("channels_updated");
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Thiếu tham số xóa." }, { status: 400 });
}
