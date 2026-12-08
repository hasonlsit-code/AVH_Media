import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Pool } from "pg";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "anvietmedia.db");

export const isPostgresMode = Boolean(process.env.DATABASE_URL);

type SqlParam = string | number | null;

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
  var __avmPgPool: Pool | undefined;
  var __avmSqliteDb: SqliteDbLike | undefined;
  var __avmInitPromise: Promise<void> | undefined;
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

export function makeInitialsAvatar(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : (name.slice(0, 2) || "AV").toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#4DC0C4"/>
        <stop offset="100%" stop-color="#102848"/>
      </linearGradient>
    </defs>
    <rect width="200" height="200" rx="100" fill="url(#g)"/>
    <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, sans-serif" font-size="72" font-weight="700">${initials}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function getPgPool(): Pool {
  if (!globalThis.__avmPgPool) {
    const connStr = process.env.DATABASE_URL || "";
    const isLocal =
      connStr.includes("localhost") || connStr.includes("127.0.0.1");
    globalThis.__avmPgPool = new Pool({
      connectionString: connStr,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 8,
    });
  }
  return globalThis.__avmPgPool;
}

function getSqliteDb(): SqliteDbLike {
  if (!globalThis.__avmSqliteDb) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    // Tải node:sqlite lười (chỉ dùng khi chạy Local không có DATABASE_URL)
    const sqliteMod = eval("require")("node:sqlite") as {
      DatabaseSync: new (p: string) => SqliteDbLike;
    };
    const db = new sqliteMod.DatabaseSync(DB_PATH);
    db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    globalThis.__avmSqliteDb = db;
  }
  return globalThis.__avmSqliteDb;
}

/**
 * Chuyển đổi placeholder `?` sang `$1, $2, ...` cho PostgreSQL (bỏ qua dấu `?` trong chuỗi literal).
 */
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
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    avatar_url TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
    department TEXT NOT NULL DEFAULT '',
    job_title TEXT NOT NULL DEFAULT 'Thành viên',
    birthday TEXT NOT NULL DEFAULT '',
    hide_birth_year INTEGER NOT NULL DEFAULT 0,
    bio TEXT NOT NULL DEFAULT '',
    is_verified INTEGER NOT NULL DEFAULT 0,
    last_seen_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS email_verifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    code TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_email_verifications_email ON email_verifications(email, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY,
    author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    tag TEXT NOT NULL DEFAULT 'ĐờiSống',
    images_json TEXT NOT NULL DEFAULT '[]',
    is_pinned INTEGER NOT NULL DEFAULT 0,
    is_birthday_post INTEGER NOT NULL DEFAULT 0,
    birthday_user_id TEXT,
    birthday_video_url TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS post_reactions (
    post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    emoji TEXT NOT NULL CHECK (emoji IN ('heart', 'fire', 'party', 'laugh')),
    created_at TEXT NOT NULL,
    PRIMARY KEY (post_id, user_id, emoji)
  )`,
  `CREATE TABLE IF NOT EXISTS post_comments (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS channels (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    created_by TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS chat_groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS chat_group_members (
    group_id TEXT NOT NULL REFERENCES chat_groups(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    added_by TEXT,
    joined_at TEXT NOT NULL,
    PRIMARY KEY (group_id, user_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_chat_group_members_user ON chat_group_members(user_id)`,
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    room_key TEXT NOT NULL,
    sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL DEFAULT '',
    image_url TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_messages_room ON messages(room_key, created_at ASC)`,
  `CREATE TABLE IF NOT EXISTS chat_room_reads (
    room_key TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    last_read_at TEXT NOT NULL,
    PRIMARY KEY (room_key, user_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_chat_room_reads_room ON chat_room_reads(room_key)`,
  `CREATE INDEX IF NOT EXISTS idx_stories_author ON stories(author_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS birthday_wishes (
    id TEXT PRIMARY KEY,
    target_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    year INTEGER NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS stories (
    id TEXT PRIMARY KEY,
    author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    media_url TEXT NOT NULL,
    media_type TEXT NOT NULL DEFAULT 'image',
    caption TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_stories_created ON stories(created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS ai_chat_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT 'Phiên trò chuyện mới',
    session_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ai_chat_sessions_user ON ai_chat_sessions(user_id, updated_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_ai_chat_sessions_date ON ai_chat_sessions(user_id, session_date DESC)`,
  `CREATE TABLE IF NOT EXISTS ai_chat_messages (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_id TEXT,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    interaction_id TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ai_chat_user ON ai_chat_messages(user_id, created_at ASC)`,
  `CREATE TABLE IF NOT EXISTS music_tracks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    artist TEXT NOT NULL DEFAULT 'An Viet Media',
    audio_url TEXT NOT NULL,
    cover_url TEXT NOT NULL,
    duration_sec INTEGER NOT NULL DEFAULT 0,
    uploaded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_music_tracks_created ON music_tracks(created_at ASC)`,
  `CREATE TABLE IF NOT EXISTS support_tickets (
    id TEXT PRIMARY KEY,
    sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category TEXT NOT NULL DEFAULT 'Đề xuất cập nhật',
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
    admin_reply TEXT NOT NULL DEFAULT '',
    replied_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    replied_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_support_tickets_created ON support_tickets(created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS game_luck_runs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    play_date TEXT NOT NULL,
    current_level INTEGER NOT NULL DEFAULT 1,
    max_level_cleared INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'won', 'lost')),
    points INTEGER NOT NULL DEFAULT 0,
    history_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (user_id, play_date)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_game_luck_user ON game_luck_runs(user_id, play_date DESC)`,
  `CREATE TABLE IF NOT EXISTS game_sudoku_scores (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hardcore')),
    elapsed_sec INTEGER NOT NULL DEFAULT 0,
    mistakes INTEGER NOT NULL DEFAULT 0,
    hints_used INTEGER NOT NULL DEFAULT 0,
    points INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_game_sudoku_scores_user ON game_sudoku_scores(user_id, difficulty, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS game_sudoku_hints (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    play_date TEXT NOT NULL,
    used_count INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, play_date)
  )`,
  `CREATE TABLE IF NOT EXISTS oracle_profiles (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    chronotype TEXT NOT NULL DEFAULT '',
    work_style TEXT NOT NULL DEFAULT '',
    core_priority TEXT NOT NULL DEFAULT '',
    energy_trait TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS oracle_daily_sessions (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    fortune_date TEXT NOT NULL,
    questions_json TEXT NOT NULL DEFAULT '[]',
    answers_json TEXT NOT NULL DEFAULT '[]',
    fortune_json TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, fortune_date)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_oracle_daily_user ON oracle_daily_sessions(user_id, fortune_date DESC)`,
  `CREATE TABLE IF NOT EXISTS fortune_teller_messages (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    chat_date TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    wait_line TEXT,
    talisman_json TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_fortune_teller_user_date ON fortune_teller_messages(user_id, chat_date, created_at ASC)`,
  `CREATE TABLE IF NOT EXISTS tarot_daily_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_date TEXT NOT NULL,
    topic TEXT NOT NULL,
    cards_json TEXT NOT NULL,
    reading_json TEXT NOT NULL,
    followup_count INTEGER NOT NULL DEFAULT 0,
    followups_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (user_id, session_date)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tarot_daily_user ON tarot_daily_sessions(user_id, session_date DESC)`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    target_tab TEXT DEFAULT 'feed',
    target_user_id TEXT,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS dev_mail_outbox (
    id TEXT PRIMARY KEY,
    recipient TEXT NOT NULL,
    subject TEXT NOT NULL,
    html TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
];

async function rawQuery(
  sql: string,
  params: SqlParam[] = []
): Promise<Record<string, unknown>[]> {
  if (isPostgresMode) {
    const pool = getPgPool();
    const res = await pool.query(convertPlaceholdersToPg(sql), params);
    return res.rows as Record<string, unknown>[];
  }
  const db = getSqliteDb();
  const stmt = db.prepare(sql);
  return stmt.all(...params);
}

async function rawRun(sql: string, params: SqlParam[] = []): Promise<void> {
  if (isPostgresMode) {
    const pool = getPgPool();
    await pool.query(convertPlaceholdersToPg(sql), params);
    return;
  }
  const db = getSqliteDb();
  const stmt = db.prepare(sql);
  stmt.run(...params);
}

async function runInitialization(): Promise<void> {
  for (const stmt of SCHEMA_STATEMENTS) {
    await rawRun(stmt);
  }

  // Đảm bảo tương thích ngược với DB SQLite / Postgres cũ
  try {
    await rawRun(
      "ALTER TABLE users ADD COLUMN last_seen_at TEXT NOT NULL DEFAULT ''"
    );
  } catch {
    // Cột đã tồn tại
  }
  try {
    await rawRun("ALTER TABLE ai_chat_messages ADD COLUMN session_id TEXT");
  } catch {
    // Cột đã tồn tại
  }
  try {
    await rawRun(
      "CREATE INDEX IF NOT EXISTS idx_ai_chat_messages_session ON ai_chat_messages(user_id, session_id, created_at ASC)"
    );
  } catch {
    // Index đã tồn tại
  }

  // Khởi tạo DUY NHẤT 1 tài khoản Admin nếu chưa có Admin nào
  const existingAdmins = await rawQuery(
    "SELECT id FROM users WHERE role = 'admin' LIMIT 1"
  );
  const now = new Date().toISOString();

  if (existingAdmins.length === 0) {
    const adminEmail = (
      process.env.ADMIN_EMAIL || "admin@anvietmedia.vn"
    ).toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || "Admin@AnViet2026";
    const adminName =
      process.env.ADMIN_FULL_NAME || "Quản Trị Viên An Viet Media";
    const adminBirthday = process.env.ADMIN_BIRTHDAY || "1995-01-01";

    await rawRun(
      `INSERT INTO users
        (id, email, password_hash, full_name, avatar_url, role, department, job_title, birthday, hide_birth_year, bio, is_verified, last_seen_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'admin', '', 'Administrator', ?, 0, '', 1, '', ?, ?)
       ON CONFLICT (email) DO NOTHING`,
      [
        "admin-root",
        adminEmail,
        hashPassword(adminPassword),
        adminName,
        makeInitialsAvatar(adminName),
        adminBirthday,
        now,
        now,
      ]
    );
  }

  // Khởi tạo 3 kênh chat nhóm mặc định nếu trống
  const channelRows = await rawQuery("SELECT COUNT(*) as c FROM channels");
  const countVal = Number(channelRows[0]?.c || 0);
  if (countVal === 0) {
    const defaults = [
      {
        id: "ch-chung",
        slug: "chung",
        name: "chung",
        description: "Thông báo & trò chuyện chung An Viet Media",
      },
      {
        id: "ch-du-an",
        slug: "du-an-media",
        name: "dự-án-media",
        description: "Trao đổi lịch quay, hậu kỳ và thiết kế",
      },
      {
        id: "ch-chill",
        slug: "an-trua-chill",
        name: "ăn-trưa-chill",
        description: "Giao lưu nội bộ",
      },
    ];
    for (const ch of defaults) {
      await rawRun(
        `INSERT INTO channels (id, slug, name, description, created_by, created_at)
         VALUES (?, ?, ?, ?, 'admin-root', ?)
         ON CONFLICT (slug) DO NOTHING`,
        [ch.id, ch.slug, ch.name, ch.description, now]
      );
    }
  }

  // Khởi tạo 2 bài nhạc mặc định cho Playlist chung nếu chưa có bài nào
  const musicRows = await rawQuery("SELECT COUNT(*) as c FROM music_tracks");
  const musicCount = Number(musicRows[0]?.c || 0);
  if (musicCount === 0) {
    const defaultTracks = [
      {
        id: "track-dao-quanh-cn",
        title: "Dạo Quanh (2 Giờ Sáng)",
        artist: "An Viet Chill • Bản Hoa",
        audioUrl: "/music/dao-quanh-cn.mp3",
        coverUrl: "/music/cover-dao-quanh.svg",
        durationSec: 130,
        createdAt: "2026-01-01T00:00:01.000Z",
      },
      {
        id: "track-tung-la-ca-the-gioi-vn",
        title: "Từng Là Cả Thế Giới (2 Giờ Sáng)",
        artist: "An Viet Chill • Bản Việt",
        audioUrl: "/music/tung-la-ca-the-gioi-vn.mp3",
        coverUrl: "/music/cover-2am-vn.svg",
        durationSec: 148,
        createdAt: "2026-01-01T00:00:02.000Z",
      },
    ];
    for (const t of defaultTracks) {
      await rawRun(
        `INSERT INTO music_tracks (id, title, artist, audio_url, cover_url, duration_sec, uploaded_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?)
         ON CONFLICT (id) DO NOTHING`,
        [
          t.id,
          t.title,
          t.artist,
          t.audioUrl,
          t.coverUrl,
          t.durationSec,
          t.createdAt,
        ]
      );
    }
  }
}

export async function ensureDbReady(): Promise<void> {
  if (!globalThis.__avmInitPromise) {
    globalThis.__avmInitPromise = runInitialization().catch((err) => {
      globalThis.__avmInitPromise = undefined;
      throw err;
    });
  }
  await globalThis.__avmInitPromise;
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

export async function getSetting(key: string, fallback = ""): Promise<string> {
  const row = await dbGet<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = ?",
    [key]
  );
  return row ? row.value : fallback;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await dbRun(
    "INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [key, value]
  );
}

export function isRecentlyOnline(
  lastSeenAt: string,
  onlineSet?: Set<string>,
  userId?: string
): boolean {
  if (userId && onlineSet?.has(userId)) return true;
  if (!lastSeenAt) return false;
  const diffMs = Date.now() - new Date(lastSeenAt).getTime();
  return diffMs >= 0 && diffMs <= 60_000;
}

export function mapUserRow(
  row: Record<string, unknown>,
  onlineSet?: Set<string>,
  viewer?: { id: string; role: "admin" | "member" }
) {
  const id = String(row.id);
  const role = row.role === "admin" ? ("admin" as const) : ("member" as const);
  const lastSeenAt = String(row.last_seen_at || "");
  const hideBirthYear = Boolean(row.hide_birth_year);
  const isSelf = viewer ? viewer.id === id : false;

  // Khi người dùng ẩn ngày sinh, người khác sẽ không xem được ngày sinh & đếm ngược
  const birthday = hideBirthYear && viewer && !isSelf ? "" : String(row.birthday || "");

  // Người dùng thường không xem được trạng thái hoạt động của Admin
  const hideAdminOnline =
    role === "admin" && viewer && viewer.role !== "admin";
  const isOnline = hideAdminOnline
    ? false
    : isRecentlyOnline(lastSeenAt, onlineSet, id);

  return {
    id,
    email: String(row.email),
    fullName: String(row.full_name),
    avatarUrl: String(row.avatar_url),
    role,
    jobTitle: String(row.job_title || "Thành viên"),
    birthday,
    hideBirthYear,
    bio: String(row.bio || ""),
    isVerified: Boolean(row.is_verified),
    isOnline,
    createdAt: String(row.created_at || ""),
  };
}
