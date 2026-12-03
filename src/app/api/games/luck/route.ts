import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbAll, dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { getVietnamDateKey } from "@/lib/sudoku";

export const dynamic = "force-dynamic";

interface LuckHistoryStep {
  level: number;
  cardCount: number;
  pickedIndex: number;
  goldIndex: number;
  won: boolean;
}

const LEVEL_POINTS: Record<number, number> = {
  0: 0,
  1: 10,
  2: 20,
  3: 35,
  4: 55,
  5: 80,
  6: 115,
  7: 160,
  8: 220,
  9: 350,
  10: 600,
};

function getCardCountForLevel(level: number): number {
  // Level 1-8: 2 thẻ (50% - 50%); Level 9-10 (2 level cuối): 3 thẻ (33.333%)
  return level >= 9 ? 3 : 2;
}

function mapRunRow(row: Record<string, unknown>) {
  let history: LuckHistoryStep[] = [];
  try {
    history = JSON.parse(String(row.history_json || "[]"));
  } catch {
    history = [];
  }
  return {
    id: String(row.id),
    userId: String(row.user_id),
    playDate: String(row.play_date),
    currentLevel: Number(row.current_level || 1),
    maxLevelCleared: Number(row.max_level_cleared || 0),
    status: String(row.status) as "active" | "won" | "lost",
    points: Number(row.points || 0),
    history,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

async function getLuckLeaderboard() {
  const rows = await dbAll<Record<string, unknown>>(`
    SELECT
      r.user_id,
      u.full_name,
      u.avatar_url,
      u.job_title,
      SUM(r.points) AS total_points,
      MAX(r.max_level_cleared) AS best_level,
      COUNT(*) AS total_runs,
      SUM(CASE WHEN r.status = 'won' THEN 1 ELSE 0 END) AS total_clears
    FROM game_luck_runs r
    INNER JOIN users u ON u.id = r.user_id
    WHERE r.status IN ('won', 'lost') OR r.max_level_cleared > 0
    GROUP BY r.user_id, u.full_name, u.avatar_url, u.job_title
    ORDER BY total_points DESC, best_level DESC, total_clears DESC
    LIMIT 30
  `);

  return rows.map((r) => ({
    userId: String(r.user_id),
    fullName: String(r.full_name),
    avatarUrl: String(r.avatar_url),
    jobTitle: String(r.job_title || ""),
    totalPoints: Number(r.total_points || 0),
    bestLevel: Number(r.best_level || 0),
    totalRuns: Number(r.total_runs || 0),
    totalClears: Number(r.total_clears || 0),
  }));
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const today = getVietnamDateKey();
  const [todayRow, leaderboard] = await Promise.all([
    dbGet<Record<string, unknown>>(
      "SELECT * FROM game_luck_runs WHERE user_id = ? AND play_date = ?",
      [user.id, today]
    ),
    getLuckLeaderboard(),
  ]);

  return NextResponse.json({
    today,
    todayRun: todayRow ? mapRunRow(todayRow) : null,
    leaderboard,
  });
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const body = await req.json();
    const action = String(body.action || "");
    const today = getVietnamDateKey();
    const now = new Date().toISOString();

    if (action === "start") {
      const existing = await dbGet<Record<string, unknown>>(
        "SELECT * FROM game_luck_runs WHERE user_id = ? AND play_date = ?",
        [user.id, today]
      );
      if (existing) {
        return NextResponse.json({
          ok: true,
          today,
          todayRun: mapRunRow(existing),
          leaderboard: await getLuckLeaderboard(),
        });
      }

      const id = `luck-${crypto.randomUUID().slice(0, 10)}`;
      await dbRun(
        `INSERT INTO game_luck_runs
          (id, user_id, play_date, current_level, max_level_cleared, status, points, history_json, created_at, updated_at)
         VALUES (?, ?, ?, 1, 0, 'active', 0, '[]', ?, ?)`,
        [id, user.id, today, now, now]
      );

      const created = await dbGet<Record<string, unknown>>(
        "SELECT * FROM game_luck_runs WHERE id = ?",
        [id]
      );

      return NextResponse.json({
        ok: true,
        today,
        todayRun: created ? mapRunRow(created) : null,
        leaderboard: await getLuckLeaderboard(),
      });
    }

    if (action === "pick") {
      const row = await dbGet<Record<string, unknown>>(
        "SELECT * FROM game_luck_runs WHERE user_id = ? AND play_date = ?",
        [user.id, today]
      );
      if (!row) {
        return NextResponse.json(
          { error: "Bạn chưa bắt đầu lượt chơi hôm nay." },
          { status: 400 }
        );
      }

      const run = mapRunRow(row);
      if (run.status !== "active") {
        return NextResponse.json(
          {
            error:
              "Hôm nay bạn đã hoàn thành lượt chơi duy nhất rồi. Quay lại sau 00:00 ngày mai nhé!",
          },
          { status: 400 }
        );
      }

      const cardCount = getCardCountForLevel(run.currentLevel);
      const cardIndex = Number(body.cardIndex);
      if (
        !Number.isInteger(cardIndex) ||
        cardIndex < 0 ||
        cardIndex >= cardCount
      ) {
        return NextResponse.json(
          { error: "Thẻ chọn không hợp lệ." },
          { status: 400 }
        );
      }

      // Sinh ngẫu nhiên vị trí thẻ Vàng bằng crypto.randomInt ngay trên server (chống gian lận 100%)
      const goldIndex = crypto.randomInt(0, cardCount);
      const won = cardIndex === goldIndex;

      const step: LuckHistoryStep = {
        level: run.currentLevel,
        cardCount,
        pickedIndex: cardIndex,
        goldIndex,
        won,
      };
      const nextHistory = [...run.history, step];

      let nextStatus: "active" | "won" | "lost" = run.status;
      let nextLevel = run.currentLevel;
      let nextMaxCleared = run.maxLevelCleared;

      if (won) {
        nextMaxCleared = run.currentLevel;
        if (run.currentLevel >= 10) {
          nextStatus = "won";
          nextLevel = 10;
        } else {
          nextLevel = run.currentLevel + 1;
        }
      } else {
        nextStatus = "lost";
      }

      const nextPoints = LEVEL_POINTS[nextMaxCleared] || 0;

      await dbRun(
        `UPDATE game_luck_runs
         SET current_level = ?, max_level_cleared = ?, status = ?, points = ?, history_json = ?, updated_at = ?
         WHERE id = ?`,
        [
          nextLevel,
          nextMaxCleared,
          nextStatus,
          nextPoints,
          JSON.stringify(nextHistory),
          now,
          run.id,
        ]
      );

      const updated = await dbGet<Record<string, unknown>>(
        "SELECT * FROM game_luck_runs WHERE id = ?",
        [run.id]
      );

      return NextResponse.json({
        ok: true,
        today,
        lastStep: step,
        todayRun: updated ? mapRunRow(updated) : null,
        leaderboard: await getLuckLeaderboard(),
      });
    }

    return NextResponse.json(
      { error: "Hành động không hợp lệ." },
      { status: 400 }
    );
  } catch (err) {
    console.error("[POST /api/games/luck]", err);
    return NextResponse.json(
      { error: "Lỗi xử lý trò chơi May Rủi." },
      { status: 500 }
    );
  }
}
