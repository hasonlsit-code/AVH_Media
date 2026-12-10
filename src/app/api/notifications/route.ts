import { NextResponse } from "next/server";
import { dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  let body: { markAll?: boolean; id?: string; ids?: string[] } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  if (Array.isArray(body.ids) && body.ids.length > 0) {
    const cleanIds = body.ids
      .map((item) => String(item || "").trim())
      .filter(Boolean)
      .slice(0, 80);
    for (const notifId of cleanIds) {
      await dbRun(
        "UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?",
        [notifId, user.id]
      );
    }
  } else if (body.markAll) {
    await dbRun(
      "UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0",
      [user.id]
    );
  } else if (body.id) {
    await dbRun(
      "UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?",
      [String(body.id), user.id]
    );
  }

  return NextResponse.json({ ok: true });
}
