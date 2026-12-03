import crypto from "node:crypto";
import { cookies } from "next/headers";
import { dbGet, dbRun, mapUserRow } from "@/server/db";
import { getOnlineUserIds } from "@/server/realtime";

export const SESSION_COOKIE_NAME = "avm_session";
const SESSION_TTL_DAYS = 14;

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export async function createSessionToken(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const now = new Date();
  const expires = new Date(
    now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000
  );
  await dbRun(
    "INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
    [token, userId, expires.toISOString(), now.toISOString()]
  );
  return token;
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await dbRun("DELETE FROM sessions WHERE token = ?", [token]);
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function touchUserPresence(userId: string) {
  try {
    await dbRun("UPDATE users SET last_seen_at = ? WHERE id = ?", [
      new Date().toISOString(),
      userId,
    ]);
  } catch {
    // non-fatal
  }
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const row = await dbGet<Record<string, unknown>>(
    `SELECT u.*, s.expires_at as session_expires
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`,
    [token]
  );

  if (!row) return null;

  if (new Date(String(row.session_expires)).getTime() < Date.now()) {
    await dbRun("DELETE FROM sessions WHERE token = ?", [token]);
    return null;
  }

  if (!row.is_verified) {
    return null;
  }

  return mapUserRow(row, getOnlineUserIds());
}
