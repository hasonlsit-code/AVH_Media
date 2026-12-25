import crypto from "node:crypto";
import { cookies } from "next/headers";
import { dbAll, dbGet, dbRun, generateId, hashToken } from "./db";
import { ALL_GAMES, computeGlobalRp, getRankInfo, xpNeededForLevel } from "./ranking";
import { computePveBonuses, SHOP_ITEMS } from "./shopCatalog";
import { ensureDailyQuests } from "./quests";
import type { GameStat, GameType, InventoryItem, PlayerProfile } from "@/types/game";

export const SESSION_COOKIE_NAME = "avh_session";
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 90; // 90 days

export async function createSession(playerId: string): Promise<string> {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(rawToken);
  const now = new Date().toISOString();
  const expiresAt = new Date(
    Date.now() + SESSION_MAX_AGE_SEC * 1000
  ).toISOString();

  await dbRun(
    `INSERT INTO avh_sessions (token_hash, player_id, created_at, expires_at)
     VALUES (?, ?, ?, ?)`,
    [tokenHash, playerId, now, expiresAt]
  );
  return rawToken;
}

export async function revokeSession(rawToken: string): Promise<void> {
  await dbRun("DELETE FROM avh_sessions WHERE token_hash = ?", [
    hashToken(rawToken),
  ]);
}

export function buildSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SEC,
  };
}

export async function ensurePlayerDefaults(playerId: string): Promise<void> {
  const now = new Date().toISOString();
  for (const gameType of ALL_GAMES) {
    await dbRun(
      `INSERT INTO avh_player_game_stats (player_id, game_type, mastery_level, mastery_xp, rank_points, best_score, best_accuracy, games_played, games_won, best_streak)
       VALUES (?, ?, 1, 0, 1000, 0, 0, 0, 0, 0)
       ON CONFLICT (player_id, game_type) DO NOTHING`,
      [playerId, gameType]
    );
  }
  const defaults = SHOP_ITEMS.filter((i) => i.isDefault);
  for (const item of defaults) {
    await dbRun(
      `INSERT INTO avh_player_inventory (player_id, item_id, upgrade_level, acquired_at)
       VALUES (?, ?, 1, ?)
       ON CONFLICT (player_id, item_id) DO NOTHING`,
      [playerId, item.id, now]
    );
  }
}

export async function hydratePlayerProfile(
  playerId: string
): Promise<PlayerProfile | null> {
  const row = await dbGet<Record<string, unknown>>(
    `SELECT * FROM avh_players WHERE id = ?`,
    [playerId]
  );
  if (!row) return null;

  await ensurePlayerDefaults(playerId);

  const statRows = await dbAll<Record<string, unknown>>(
    `SELECT * FROM avh_player_game_stats WHERE player_id = ?`,
    [playerId]
  );

  const invRows = await dbAll<Record<string, unknown>>(
    `SELECT item_id, upgrade_level, acquired_at FROM avh_player_inventory WHERE player_id = ?`,
    [playerId]
  );

  const statsMap = {} as Record<GameType, GameStat>;
  const statList: GameStat[] = [];

  for (const gameType of ALL_GAMES) {
    const r = statRows.find((s) => String(s.game_type) === gameType);
    const rp = Number(r?.rank_points ?? 1000);
    const mLv = Number(r?.mastery_level ?? 1);
    const stat: GameStat = {
      gameType,
      masteryLevel: mLv,
      masteryXp: Number(r?.mastery_xp ?? 0),
      masteryXpNeeded: xpNeededForLevel(mLv),
      rankPoints: rp,
      rank: getRankInfo(rp),
      bestScore: Number(r?.best_score ?? 0),
      bestAccuracy: Number(r?.best_accuracy ?? 0),
      gamesPlayed: Number(r?.games_played ?? 0),
      gamesWon: Number(r?.games_won ?? 0),
      bestStreak: Number(r?.best_streak ?? 0),
    };
    statsMap[gameType] = stat;
    statList.push(stat);
  }

  const inventory: InventoryItem[] = invRows.map((i) => ({
    itemId: String(i.item_id),
    upgradeLevel: Number(i.upgrade_level ?? 1),
    acquiredAt: String(i.acquired_at ?? ""),
  }));

  const quests = await ensureDailyQuests(playerId);
  const globalRp = Number(row.global_rp ?? computeGlobalRp(statList));
  const level = Number(row.level ?? 1);

  return {
    id: String(row.id),
    username: row.username ? String(row.username) : null,
    isGuest: Boolean(row.is_guest),
    displayName: String(row.display_name),
    avatarId: String(row.avatar_id || "cyber-fox"),
    accentColor: String(row.accent_color || "#22d3ee"),
    frameId: String(row.frame_id || "frame-default"),
    titleId: String(row.title_id || "title-rookie"),
    soundPack: String(row.sound_pack || "sfx-thock"),
    level,
    xp: Number(row.xp ?? 0),
    xpNeeded: xpNeededForLevel(level),
    coins: Number(row.coins ?? 0),
    globalRp,
    globalRank: getRankInfo(globalRp),
    gamesPlayed: Number(row.games_played ?? 0),
    gamesWon: Number(row.games_won ?? 0),
    winStreak: Number(row.win_streak ?? 0),
    bestWinStreak: Number(row.best_win_streak ?? 0),
    createdAt: String(row.created_at || ""),
    lastSeenAt: String(row.last_seen_at || ""),
    stats: statsMap,
    inventory,
    quests,
    pveBonuses: computePveBonuses(inventory),
  };
}

export async function getSessionPlayerId(req?: Request): Promise<string | null> {
  let rawToken: string | undefined;

  if (req) {
    const header = req.headers.get("cookie") || "";
    const parts = header.split(";");
    for (const p of parts) {
      const idx = p.indexOf("=");
      if (idx === -1) continue;
      const k = p.slice(0, idx).trim();
      const v = p.slice(idx + 1).trim();
      if (k === SESSION_COOKIE_NAME) {
        rawToken = decodeURIComponent(v);
        break;
      }
    }
  }

  if (!rawToken) {
    const store = await cookies();
    rawToken = store.get(SESSION_COOKIE_NAME)?.value;
  }

  if (!rawToken) return null;

  const session = await dbGet<{ player_id: string; expires_at: string }>(
    `SELECT player_id, expires_at FROM avh_sessions WHERE token_hash = ?`,
    [hashToken(rawToken)]
  );
  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    await dbRun("DELETE FROM avh_sessions WHERE token_hash = ?", [
      hashToken(rawToken),
    ]);
    return null;
  }
  return session.player_id;
}

export async function getCurrentPlayer(
  req?: Request
): Promise<PlayerProfile | null> {
  const playerId = await getSessionPlayerId(req);
  if (!playerId) return null;
  const now = new Date().toISOString();
  await dbRun(`UPDATE avh_players SET last_seen_at = ? WHERE id = ?`, [
    now,
    playerId,
  ]);
  return hydratePlayerProfile(playerId);
}

export async function createGuestPlayer(params: {
  displayName: string;
  avatarId?: string;
  accentColor?: string;
}): Promise<{ player: PlayerProfile; token: string }> {
  const cleanName = params.displayName.trim().slice(0, 20) || "Player";
  const avatarId = params.avatarId || "cyber-fox";
  const accentColor = params.accentColor || "#22d3ee";
  const id = generateId("ply");
  const now = new Date().toISOString();

  await dbRun(
    `INSERT INTO avh_players (
      id, username, password_hash, is_guest, display_name, avatar_id, accent_color,
      frame_id, title_id, sound_pack, level, xp, coins, global_rp,
      games_played, games_won, win_streak, best_win_streak, created_at, last_seen_at
    ) VALUES (?, NULL, NULL, 1, ?, ?, ?, 'frame-default', 'title-rookie', 'sfx-thock', 1, 0, 250, 1000, 0, 0, 0, 0, ?, ?)`,
    [id, cleanName, avatarId, accentColor, now, now]
  );

  await ensurePlayerDefaults(id);
  const token = await createSession(id);
  const player = await hydratePlayerProfile(id);
  if (!player) throw new Error("Failed to hydrate guest player");
  return { player, token };
}

export async function getPlayerPveBonuses(playerId: string) {
  const invRows = await dbAll<Record<string, unknown>>(
    `SELECT item_id, upgrade_level FROM avh_player_inventory WHERE player_id = ?`,
    [playerId]
  );
  return computePveBonuses(
    invRows.map((r) => ({
      itemId: String(r.item_id),
      upgradeLevel: Number(r.upgrade_level ?? 1),
    }))
  );
}
