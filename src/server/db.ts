import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Pool } from "pg";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "avh-game.db");

export const isPostgresMode = Boolean(process.env.DATABASE_URL);

export type SqlParam = string | number | null;

interface SqliteStatement {
  all: (...params: SqlParam[]) => Record<string, unknown>[];
  get: (...params: SqlParam[]) => Record<string, unknown> | undefined;
  run: (...params: SqlParam[]) => unknown;
}

interface SqliteDbLike {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
}

declare global {
  var __avhPgPool: Pool | undefined;
  var __avhSqliteDb: SqliteDbLike | undefined;
  var __avhInitPromise: Promise<void> | undefined;
}

export function generateId(prefix = "id"): string {
  return `${prefix}_${crypto.randomBytes(9).toString("base64url")}`;
}

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateRoomCode(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i++) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function getPgPool(): Pool {
  if (!globalThis.__avhPgPool) {
    const connStr = process.env.DATABASE_URL || "";
    const isLocal =
      connStr.includes("localhost") || connStr.includes("127.0.0.1");
    globalThis.__avhPgPool = new Pool({
      connectionString: connStr,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30_000,
    });
  }
  return globalThis.__avhPgPool;
}

function getSqliteDb(): SqliteDbLike {
  if (!globalThis.__avhSqliteDb) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    // Load node:sqlite lazily only when running locally without DATABASE_URL
    const sqliteMod = eval("require")("node:sqlite") as {
      DatabaseSync: new (p: string) => SqliteDbLike;
    };
    const db = new sqliteMod.DatabaseSync(DB_PATH);
    db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    globalThis.__avhSqliteDb = db;
  }
  return globalThis.__avhSqliteDb;
}

function convertPlaceholdersToPg(sql: string): string {
  let idx = 0;
  let inSingle = false;
  let out = "";
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      inSingle = !inSingle;
      out += ch;
    } else if (ch === "?" && !inSingle) {
      idx++;
      out += `$${idx}`;
    } else {
      out += ch;
    }
  }
  return out;
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS avh_players (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE,
    password_hash TEXT,
    is_guest INTEGER NOT NULL DEFAULT 1,
    display_name TEXT NOT NULL,
    avatar_id TEXT NOT NULL DEFAULT 'cyber-fox',
    accent_color TEXT NOT NULL DEFAULT '#22d3ee',
    frame_id TEXT NOT NULL DEFAULT 'frame-default',
    title_id TEXT NOT NULL DEFAULT 'title-rookie',
    sound_pack TEXT NOT NULL DEFAULT 'sfx-thock',
    level INTEGER NOT NULL DEFAULT 1,
    xp INTEGER NOT NULL DEFAULT 0,
    coins INTEGER NOT NULL DEFAULT 250,
    global_rp INTEGER NOT NULL DEFAULT 1000,
    games_played INTEGER NOT NULL DEFAULT 0,
    games_won INTEGER NOT NULL DEFAULT 0,
    win_streak INTEGER NOT NULL DEFAULT 0,
    best_win_streak INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS avh_sessions (
    token_hash TEXT PRIMARY KEY,
    player_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS avh_player_game_stats (
    player_id TEXT NOT NULL,
    game_type TEXT NOT NULL,
    mastery_level INTEGER NOT NULL DEFAULT 1,
    mastery_xp INTEGER NOT NULL DEFAULT 0,
    rank_points INTEGER NOT NULL DEFAULT 1000,
    best_score REAL NOT NULL DEFAULT 0,
    best_accuracy REAL NOT NULL DEFAULT 0,
    games_played INTEGER NOT NULL DEFAULT 0,
    games_won INTEGER NOT NULL DEFAULT 0,
    best_streak INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (player_id, game_type)
  )`,

  `CREATE TABLE IF NOT EXISTS avh_rooms (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    game_type TEXT NOT NULL,
    mode TEXT NOT NULL,
    difficulty INTEGER NOT NULL DEFAULT 2,
    is_public INTEGER NOT NULL DEFAULT 1,
    max_players INTEGER NOT NULL DEFAULT 8,
    host_player_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'waiting',
    round_seed INTEGER NOT NULL DEFAULT 0,
    config_json TEXT NOT NULL DEFAULT '{}',
    state_json TEXT NOT NULL DEFAULT '{}',
    countdown_ends_at TEXT,
    started_at TEXT,
    ended_at TEXT,
    updated_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS avh_room_players (
    room_id TEXT NOT NULL,
    player_id TEXT NOT NULL,
    seat_index INTEGER NOT NULL DEFAULT 0,
    is_ready INTEGER NOT NULL DEFAULT 0,
    is_alive INTEGER NOT NULL DEFAULT 1,
    progress_pct REAL NOT NULL DEFAULT 0,
    score REAL NOT NULL DEFAULT 0,
    wpm REAL NOT NULL DEFAULT 0,
    accuracy REAL NOT NULL DEFAULT 100,
    hp REAL NOT NULL DEFAULT 100,
    combo INTEGER NOT NULL DEFAULT 0,
    damage_dealt REAL NOT NULL DEFAULT 0,
    meta_json TEXT NOT NULL DEFAULT '{}',
    finished_at TEXT,
    placement INTEGER,
    reward_claimed INTEGER NOT NULL DEFAULT 0,
    last_heartbeat_at TEXT NOT NULL,
    joined_at TEXT NOT NULL,
    PRIMARY KEY (room_id, player_id)
  )`,

  `CREATE TABLE IF NOT EXISTS avh_room_chat (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL,
    player_id TEXT NOT NULL,
    display_name TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS avh_solo_runs (
    id TEXT PRIMARY KEY,
    player_id TEXT NOT NULL,
    game_type TEXT NOT NULL,
    mode TEXT NOT NULL,
    difficulty INTEGER NOT NULL DEFAULT 2,
    seed INTEGER NOT NULL,
    state_json TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL,
    completed_at TEXT
  )`,

  `CREATE TABLE IF NOT EXISTS avh_match_results (
    id TEXT PRIMARY KEY,
    room_code TEXT,
    player_id TEXT NOT NULL,
    game_type TEXT NOT NULL,
    mode TEXT NOT NULL,
    difficulty INTEGER NOT NULL,
    is_multiplayer INTEGER NOT NULL DEFAULT 0,
    placement INTEGER NOT NULL DEFAULT 1,
    total_players INTEGER NOT NULL DEFAULT 1,
    score REAL NOT NULL DEFAULT 0,
    wpm REAL NOT NULL DEFAULT 0,
    accuracy REAL NOT NULL DEFAULT 100,
    xp_gained INTEGER NOT NULL DEFAULT 0,
    coins_gained INTEGER NOT NULL DEFAULT 0,
    rp_delta INTEGER NOT NULL DEFAULT 0,
    flagged INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS avh_player_inventory (
    player_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    upgrade_level INTEGER NOT NULL DEFAULT 1,
    acquired_at TEXT NOT NULL,
    PRIMARY KEY (player_id, item_id)
  )`,

  `CREATE TABLE IF NOT EXISTS avh_daily_quests (
    player_id TEXT NOT NULL,
    quest_date TEXT NOT NULL,
    quest_id TEXT NOT NULL,
    progress INTEGER NOT NULL DEFAULT 0,
    target INTEGER NOT NULL DEFAULT 1,
    claimed INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (player_id, quest_date, quest_id)
  )`,

  `CREATE INDEX IF NOT EXISTS idx_avh_rooms_code ON avh_rooms (code)`,
  `CREATE INDEX IF NOT EXISTS idx_avh_rooms_public ON avh_rooms (is_public, status)`,
  `CREATE INDEX IF NOT EXISTS idx_avh_room_players_room ON avh_room_players (room_id)`,
  `CREATE INDEX IF NOT EXISTS idx_avh_room_chat_room ON avh_room_chat (room_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_avh_match_results_player ON avh_match_results (player_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_avh_game_stats_rank ON avh_player_game_stats (game_type, rank_points)`,
  `CREATE INDEX IF NOT EXISTS idx_avh_sessions_player ON avh_sessions (player_id)`,
];

async function rawQuery(
  sql: string,
  params: SqlParam[] = []
): Promise<Record<string, unknown>[]> {
  if (isPostgresMode) {
    const pgSql = convertPlaceholdersToPg(sql);
    const res = await getPgPool().query(pgSql, params);
    return res.rows as Record<string, unknown>[];
  }
  const stmt = getSqliteDb().prepare(sql);
  return stmt.all(...params);
}

async function rawRun(sql: string, params: SqlParam[] = []): Promise<void> {
  if (isPostgresMode) {
    const pgSql = convertPlaceholdersToPg(sql);
    await getPgPool().query(pgSql, params);
    return;
  }
  const stmt = getSqliteDb().prepare(sql);
  stmt.run(...params);
}

async function runInitialization(): Promise<void> {
  for (const stmt of SCHEMA_STATEMENTS) {
    await rawRun(stmt);
  }
}

export async function ensureDbReady(): Promise<void> {
  if (!globalThis.__avhInitPromise) {
    globalThis.__avhInitPromise = runInitialization().catch((err) => {
      globalThis.__avhInitPromise = undefined;
      throw err;
    });
  }
  await globalThis.__avhInitPromise;
}

export async function dbAll<T = Record<string, unknown>>(
  sql: string,
  params: SqlParam[] = []
): Promise<T[]> {
  await ensureDbReady();
  return (await rawQuery(sql, params)) as T[];
}

export async function dbGet<T = Record<string, unknown>>(
  sql: string,
  params: SqlParam[] = []
): Promise<T | undefined> {
  await ensureDbReady();
  const rows = await rawQuery(sql, params);
  return rows[0] as T | undefined;
}

export async function dbRun(
  sql: string,
  params: SqlParam[] = []
): Promise<void> {
  await ensureDbReady();
  await rawRun(sql, params);
}
