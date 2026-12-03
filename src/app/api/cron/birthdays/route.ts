import { NextResponse } from "next/server";
import { checkAndProcessTodayBirthdays } from "@/server/birthdayCron";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const result = await checkAndProcessTodayBirthdays(true);
  return NextResponse.json({ ok: true, result });
}
