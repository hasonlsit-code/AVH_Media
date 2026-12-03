import { NextResponse } from "next/server";
import { dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const body = await req.json();

  if (body.markAll) {
    await dbRun("UPDATE notifications SET is_read = 1 WHERE user_id = ?", [
      user.id,
    ]);
  } else if (body.id) {
    await dbRun(
      "UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?",
      [String(body.id), user.id]
    );
  }

  return NextResponse.json({ ok: true });
}
