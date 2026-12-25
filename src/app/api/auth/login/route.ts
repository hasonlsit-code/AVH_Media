import { NextResponse } from "next/server";
import {
  buildSessionCookieOptions,
  createSession,
  hydratePlayerProfile,
  SESSION_COOKIE_NAME,
} from "@/server/auth";
import { dbGet, dbRun, verifyPassword } from "@/server/db";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      username?: string;
      password?: string;
    };

    const username = (body.username || "").trim().toLowerCase();
    const password = body.password || "";
    if (!username || !password) {
      return NextResponse.json(
        { error: "Username and password are required." },
        { status: 400 }
      );
    }

    const row = await dbGet<{ id: string; password_hash: string | null }>(
      `SELECT id, password_hash FROM avh_players WHERE username = ?`,
      [username]
    );

    if (!row || !row.password_hash || !verifyPassword(password, row.password_hash)) {
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    await dbRun(`UPDATE avh_players SET last_seen_at = ? WHERE id = ?`, [
      new Date().toISOString(),
      row.id,
    ]);

    const token = await createSession(row.id);
    const player = await hydratePlayerProfile(row.id);

    const res = NextResponse.json({ player });
    res.cookies.set(SESSION_COOKIE_NAME, token, buildSessionCookieOptions());
    return res;
  } catch (err) {
    console.error("[POST /api/auth/login]", err);
    return NextResponse.json({ error: "Login failed." }, { status: 500 });
  }
}
