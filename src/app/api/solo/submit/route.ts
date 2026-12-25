import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { dbGet, dbRun } from "@/server/db";
import { commitMatchReward } from "@/server/rewardCommit";
import type { DifficultyLevel, GameType } from "@/types/game";

export async function POST(req: Request) {
  try {
    const player = await getCurrentPlayer(req);
    if (!player) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      runId?: string;
      score?: number;
      wpm?: number;
      accuracy?: number;
      elapsedMs?: number;
      charCount?: number;
      keystrokeStdDev?: number;
      streak?: number;
    };

    const runId = String(body.runId || "");
    const run = await dbGet<Record<string, unknown>>(
      `SELECT * FROM avh_solo_runs WHERE id = ? AND player_id = ?`,
      [runId, player.id]
    );
    if (!run) {
      return NextResponse.json({ error: "Solo run not found." }, { status: 404 });
    }
    if (String(run.status) === "completed") {
      return NextResponse.json({ error: "Run already submitted." }, { status: 409 });
    }

    const now = new Date().toISOString();
    await dbRun(
      `UPDATE avh_solo_runs SET status = 'completed', completed_at = ? WHERE id = ?`,
      [now, runId]
    );

    const serverElapsed = Math.max(
      1500,
      Date.now() - new Date(String(run.created_at)).getTime()
    );

    const reward = await commitMatchReward({
      playerId: player.id,
      gameType: String(run.game_type) as GameType,
      mode: String(run.mode),
      difficulty: Number(run.difficulty || 2) as DifficultyLevel,
      isMultiplayer: false,
      placement: 1,
      totalPlayers: 1,
      score: Math.max(0, Number(body.score || 0)),
      wpm: Math.max(0, Number(body.wpm || 0)),
      accuracy: Math.min(100, Math.max(0, Number(body.accuracy ?? 100))),
      elapsedMs: Number(body.elapsedMs || serverElapsed),
      charCount: Number(body.charCount || 0),
      keystrokeStdDev:
        typeof body.keystrokeStdDev === "number"
          ? body.keystrokeStdDev
          : undefined,
      streak: Math.max(0, Number(body.streak || 0)),
    });

    const refreshed = await getCurrentPlayer(req);
    return NextResponse.json({ reward, player: refreshed });
  } catch (err) {
    console.error("[POST /api/solo/submit]", err);
    return NextResponse.json(
      { error: "Failed to submit run." },
      { status: 500 }
    );
  }
}
