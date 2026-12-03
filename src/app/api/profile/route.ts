import { NextResponse } from "next/server";
import { dbGet, dbRun, hashPassword, mapUserRow, verifyPassword } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { broadcastRealtime, getOnlineUserIds } from "@/server/realtime";
import { checkAndProcessTodayBirthdays } from "@/server/birthdayCron";

export async function PATCH(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const body = await req.json();
    const nowIso = new Date().toISOString();

    if (body.newPassword) {
      const currentRow = await dbGet<{ password_hash: string }>(
        "SELECT password_hash FROM users WHERE id = ?",
        [user.id]
      );
      if (
        !currentRow ||
        !body.currentPassword ||
        !verifyPassword(String(body.currentPassword), currentRow.password_hash)
      ) {
        return NextResponse.json(
          { error: "Mật khẩu hiện tại không chính xác." },
          { status: 400 }
        );
      }
      if (String(body.newPassword).length < 6) {
        return NextResponse.json(
          { error: "Mật khẩu mới phải từ 6 ký tự trở lên." },
          { status: 400 }
        );
      }
      await dbRun(
        "UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?",
        [hashPassword(String(body.newPassword)), nowIso, user.id]
      );
    }

    const fullName =
      body.fullName !== undefined ? String(body.fullName).trim() : user.fullName;
    const jobTitle =
      body.jobTitle !== undefined ? String(body.jobTitle).trim() : user.jobTitle;
    const birthday =
      body.birthday !== undefined ? String(body.birthday).trim() : user.birthday;
    const hideBirthYear =
      body.hideBirthYear !== undefined
        ? body.hideBirthYear
          ? 1
          : 0
        : user.hideBirthYear
        ? 1
        : 0;
    const bio = body.bio !== undefined ? String(body.bio).trim() : user.bio;
    const avatarUrl =
      body.avatarUrl !== undefined
        ? String(body.avatarUrl).trim()
        : user.avatarUrl;

    await dbRun(
      `UPDATE users
       SET full_name = ?, job_title = ?, birthday = ?, hide_birth_year = ?, bio = ?, avatar_url = ?, updated_at = ?
       WHERE id = ?`,
      [
        fullName || user.fullName,
        jobTitle || "Thành viên",
        birthday,
        hideBirthYear,
        bio,
        avatarUrl || user.avatarUrl,
        nowIso,
        user.id,
      ]
    );

    const updatedRow = await dbGet<Record<string, unknown>>(
      "SELECT * FROM users WHERE id = ?",
      [user.id]
    );

    broadcastRealtime("users_updated");
    checkAndProcessTodayBirthdays(true).catch(() => {});

    return NextResponse.json({
      ok: true,
      user: updatedRow ? mapUserRow(updatedRow, getOnlineUserIds()) : null,
    });
  } catch (err) {
    console.error("[PATCH /api/profile]", err);
    return NextResponse.json(
      { error: "Không thể cập nhật hồ sơ." },
      { status: 500 }
    );
  }
}
