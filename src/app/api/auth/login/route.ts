import { NextResponse } from "next/server";
import { dbGet, mapUserRow, verifyPassword } from "@/server/db";
import {
  createSessionToken,
  setSessionCookie,
  touchUserPresence,
} from "@/server/auth";
import { getOnlineUserIds } from "@/server/realtime";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Vui lòng nhập đầy đủ email và mật khẩu." },
        { status: 400 }
      );
    }

    const userRow = await dbGet<Record<string, unknown>>(
      "SELECT * FROM users WHERE LOWER(email) = LOWER(?)",
      [email]
    );

    if (!userRow || !verifyPassword(password, String(userRow.password_hash))) {
      return NextResponse.json(
        { error: "Email hoặc mật khẩu không chính xác." },
        { status: 401 }
      );
    }

    if (!Number(userRow.is_verified)) {
      return NextResponse.json(
        {
          error:
            "Tài khoản chưa kích hoạt. Vui lòng nhập mã 6 chữ số đã gửi về email.",
          code: "ACCOUNT_NOT_VERIFIED",
          email,
        },
        { status: 403 }
      );
    }

    const userId = String(userRow.id);
    const token = await createSessionToken(userId);
    await setSessionCookie(token);
    await touchUserPresence(userId);

    return NextResponse.json({
      ok: true,
      user: mapUserRow(userRow, getOnlineUserIds()),
    });
  } catch (err) {
    console.error("[POST /api/auth/login]", err);
    return NextResponse.json(
      { error: "Lỗi máy chủ khi đăng nhập." },
      { status: 500 }
    );
  }
}
