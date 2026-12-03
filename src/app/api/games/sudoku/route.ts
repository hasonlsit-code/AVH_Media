import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { dbAll, dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { getVietnamDateKey, SudokuDifficulty } from "@/lib/sudoku";

export const dynamic = "force-dynamic";

const DAILY_FREE_HINTS = 3;
const ALLOWED_DIFFICULTIES: SudokuDifficulty[] = ["easy", "medium", "hardcore"];

function computeSudokuPoints(
  difficulty: SudokuDifficulty,
  elapsedSec: number,
  mistakes: number,
  hintsUsed: number
): number {
  const base =
    difficulty === "hardcore" ? 600 : difficulty === "medium" ? 250 : 100;
  const speedCap =
    difficulty === "hardcore" ? 300 : difficulty === "medium" ? 150 : 60;
  const parTime =
    difficulty === "hardcore" ? 1200 : difficulty === "medium" ? 600 : 300;
  const speedBonus = Math.max(
    0,
    Math.round(speedCap * Math.max(0, 1 - elapsedSec / (parTime * 2)))
  );
  const penalty = mistakes * 10 + hintsUsed * 15;
  return Math.max(Math.round(base * 0.4), base + speedBonus - penalty);
}

async function getDailyHintUsage(userId: string, playDate: string) {
  const row = await dbGet<{ used_count: number }>(
    "SELECT used_count FROM game_sudoku_hints WHERE user_id = ? AND play_date = ?",
    [userId, playDate]
  );
  const used = Number(row?.used_count || 0);
  return {
    dailyLimit: DAILY_FREE_HINTS,
    usedToday: used,
    hintsRemaining: Math.max(0, DAILY_FREE_HINTS - used),
  };
}

async function getSudokuLeaderboard(difficulty?: string | null) {
  const isFiltered =
    difficulty && ALLOWED_DIFFICULTIES.includes(difficulty as SudokuDifficulty);

  const sql = isFiltered
    ? `
      SELECT
        s.user_id,
        u.full_name,
        u.avatar_url,
        u.job_title,
        SUM(s.points) AS total_points,
        COUNT(*) AS games_won,
        MIN(s.elapsed_sec) AS best_time_sec,
        SUM(CASE WHEN s.difficulty = 'hardcore' THEN 1 ELSE 0 END) AS hardcore_wins
      FROM game_sudoku_scores s
      INNER JOIN users u ON u.id = s.user_id
      WHERE s.difficulty = ?
      GROUP BY s.user_id, u.full_name, u.avatar_url, u.job_title
      ORDER BY total_points DESC, best_time_sec ASC
      LIMIT 30
    `
    : `
      SELECT
        s.user_id,
        u.full_name,
        u.avatar_url,
        u.job_title,
        SUM(s.points) AS total_points,
        COUNT(*) AS games_won,
        MIN(s.elapsed_sec) AS best_time_sec,
        SUM(CASE WHEN s.difficulty = 'hardcore' THEN 1 ELSE 0 END) AS hardcore_wins
      FROM game_sudoku_scores s
      INNER JOIN users u ON u.id = s.user_id
      GROUP BY s.user_id, u.full_name, u.avatar_url, u.job_title
      ORDER BY total_points DESC, hardcore_wins DESC, best_time_sec ASC
      LIMIT 30
    `;

  const rows = isFiltered
    ? await dbAll<Record<string, unknown>>(sql, [difficulty])
    : await dbAll<Record<string, unknown>>(sql);

  return rows.map((r) => ({
    userId: String(r.user_id),
    fullName: String(r.full_name),
    avatarUrl: String(r.avatar_url),
    jobTitle: String(r.job_title || ""),
    totalPoints: Number(r.total_points || 0),
    gamesWon: Number(r.games_won || 0),
    bestTimeSec: Number(r.best_time_sec || 0),
    hardcoreWins: Number(r.hardcore_wins || 0),
  }));
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const difficulty = searchParams.get("difficulty");
  const today = getVietnamDateKey();

  const [hints, leaderboard] = await Promise.all([
    getDailyHintUsage(user.id, today),
    getSudokuLeaderboard(difficulty),
  ]);

  return NextResponse.json({
    today,
    ...hints,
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

    if (action === "use_hint") {
      const current = await getDailyHintUsage(user.id, today);
      if (current.hintsRemaining <= 0) {
        return NextResponse.json(
          {
            error:
              "Bạn đã dùng hết 3 lượt trợ giúp miễn phí hôm nay! Lượt trợ giúp sẽ tự động làm mới sau 00:00.",
            ...current,
          },
          { status: 400 }
        );
      }

      const nextUsed = current.usedToday + 1;
      await dbRun(
        `INSERT INTO game_sudoku_hints (user_id, play_date, used_count, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT (user_id, play_date) DO UPDATE SET used_count = ?, updated_at = ?`,
        [user.id, today, nextUsed, now, nextUsed, now]
      );

      return NextResponse.json({
        ok: true,
        today,
        dailyLimit: DAILY_FREE_HINTS,
        usedToday: nextUsed,
        hintsRemaining: Math.max(0, DAILY_FREE_HINTS - nextUsed),
      });
    }

    if (action === "complete") {
      const difficulty = String(body.difficulty || "") as SudokuDifficulty;
      if (!ALLOWED_DIFFICULTIES.includes(difficulty)) {
        return NextResponse.json(
          { error: "Cấp độ không hợp lệ." },
          { status: 400 }
        );
      }

      const elapsedSec = Math.max(
        5,
        Math.min(86400, Math.round(Number(body.elapsedSec || 0)))
      );
      const mistakes = Math.max(0, Math.round(Number(body.mistakes || 0)));
      const hintsUsed = Math.max(0, Math.round(Number(body.hintsUsed || 0)));
      const points = computeSudokuPoints(
        difficulty,
        elapsedSec,
        mistakes,
        hintsUsed
      );

      const id = `sud-${crypto.randomUUID().slice(0, 10)}`;
      await dbRun(
        `INSERT INTO game_sudoku_scores
          (id, user_id, difficulty, elapsed_sec, mistakes, hints_used, points, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, user.id, difficulty, elapsedSec, mistakes, hintsUsed, points, now]
      );

      const leaderboard = await getSudokuLeaderboard(body.filterDifficulty);
      return NextResponse.json({
        ok: true,
        pointsEarned: points,
        leaderboard,
      });
    }

    return NextResponse.json(
      { error: "Hành động không hợp lệ." },
      { status: 400 }
    );
  } catch (err) {
    console.error("[POST /api/games/sudoku]", err);
    return NextResponse.json(
      { error: "Lỗi xử lý điểm Sudoku." },
      { status: 500 }
    );
  }
}
