import { NextResponse } from "next/server";
import {
  buildSessionCookieOptions,
  createSession,
  ensurePlayerDefaults,
  getSessionPlayerId,
  hydratePlayerProfile,
  SESSION_COOKIE_NAME,
} from "@/server/auth";
import { dbGet, dbRun, generateId, hashPassword } from "@/server/db";
import { ACCENT_COLORS, AVATAR_CATALOG } from "@/server/shopCatalog";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      username?: string;
      password?: string;
      displayName?: string;
      avatarId?: string;
      accentColor?: string;
      claimGuest?: boolean;
    };

    const username = (body.username || "").trim().toLowerCase();
    const password = body.password || "";

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      return NextResponse.json(
        { error: "Username must be 3–20 letters, numbers, or underscores." },
        { status: 400 }
      );
    }
    if (password.length < 6 || password.length > 64) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const existing = await dbGet<{ id: string }>(
      `SELECT id FROM avh_players WHERE username = ?`,
      [username]
    );
    if (existing) {
      return NextResponse.json(
        { error: "Username is already taken." },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(password);
    const currentId = await getSessionPlayerId(req);

    // Seamless Guest-to-Account Claim: preserves 100% of Level, XP, Coins, Mastery, Inventory & History!
    if (currentId && body.claimGuest !== false) {
      const curRow = await dbGet<{ id: string; is_guest: number; display_name: string }>(
        `SELECT id, is_guest, display_name FROM avh_players WHERE id = ?`,
        [currentId]
      );
      if (curRow && Boolean(curRow.is_guest)) {
        const cleanDisplay =
          (body.displayName || curRow.display_name || username).trim().slice(0, 20) ||
          username;
        await dbRun(
          `UPDATE avh_players
           SET username = ?, password_hash = ?, is_guest = 0, display_name = ?, last_seen_at = ?
           WHERE id = ?`,
          [username, passwordHash, cleanDisplay, new Date().toISOString(), currentId]
        );
        const player = await hydratePlayerProfile(currentId);
        return NextResponse.json({ player, claimed: true });
      }
    }

    // Create fresh registered account
    const displayName =
      (body.displayName || username).trim().slice(0, 20) || username;
    const avatar = AVATAR_CATALOG.find(
      (a) => a.id === body.avatarId && !a.isPremium
    );
    const avatarId = avatar ? avatar.id : "cyber-fox";
    const accentColor = ACCENT_COLORS.includes(body.accentColor || "")
      ? (body.accentColor as string)
      : avatar?.defaultColor || "#22d3ee";

    const id = generateId("ply");
    const now = new Date().toISOString();

    await dbRun(
      `INSERT INTO avh_players (
         id, username, password_hash, is_guest, display_name, avatar_id, accent_color,
         frame_id, title_id, sound_pack, level, xp, coins, global_rp,
         games_played, games_won, win_streak, best_win_streak, created_at, last_seen_at
       ) VALUES (?, ?, ?, 0, ?, ?, ?, 'frame-default', 'title-rookie', 'sfx-thock', 1, 0, 350, 1000, 0, 0, 0, 0, ?, ?)`,
      [id, username, passwordHash, displayName, avatarId, accentColor, now, now]
    );
    await ensurePlayerDefaults(id);

    const token = await createSession(id);
    const player = await hydratePlayerProfile(id);

    const res = NextResponse.json({ player, claimed: false }, { status: 201 });
    res.cookies.set(SESSION_COOKIE_NAME, token, buildSessionCookieOptions());
    return res;
  } catch (err) {
    console.error("[POST /api/auth/register]", err);
    return NextResponse.json(
      { error: "Failed to register account." },
      { status: 500 }
    );
  }
}
