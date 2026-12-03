import { NextResponse } from "next/server";
import { dbGet } from "@/server/db";
import { getMailConfigStatus } from "@/server/mailer";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const status = await getMailConfigStatus();
  if (status.configured) {
    return NextResponse.json(
      { error: "Hệ thống đang sử dụng Email SMTP/Resend thật." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const id = String(searchParams.get("id") || "").trim();
  if (!id) {
    return NextResponse.json({ error: "Thiếu mã thư." }, { status: 400 });
  }

  const row = await dbGet<{ html: string }>(
    "SELECT html FROM dev_mail_outbox WHERE id = ?",
    [id]
  );

  if (!row) {
    return NextResponse.json({ error: "Không tìm thấy thư." }, { status: 404 });
  }

  return new NextResponse(row.html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
