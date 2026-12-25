import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { dbAll } from "@/server/db";
import type { DifficultyLevel, GameType, MatchResultView } from "@/types/game";

export async function GET(req: Request) {
  try {
    const player = await getCurrentPlayer(req);
    if (!player) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    const rows = await dbAll<Record<string, unknown>>(
      `SELECT * FROM avh_match_results
       WHERE player_id = ?
       ORDER BY created_at DESC
       LIMIT 25`,
      [player.id]
    );
    const history: MatchResultView[] = rows.map((r) => ({
      id: String(r.id),
      roomCode: r.room_code ? String(r.room_code) : null,
      gameType: String(r.game_type) as GameType,
      mode: String(r.mode),
      difficulty: Number(r.difficulty || 2) as DifficultyLevel,
      isMultiplayer: Boolean(r.is_multiplayer),
      placement: Number(r.placement || 1),
      totalPlayers: Number(r.total_players || 1),
      score: Number(r.score || 0),
      wpm: Number(r.wpm || 0),
      accuracy: Number(r.accuracy || 100),
      xpGained: Number(r.xp_gained || 0),
      coinsGained: Number(r.coins_gained || 0),
      rpDelta: Number(r.rp_delta || 0),
      flagged: Boolean(r.flagged),
      createdAt: String(r.created_at),
    }));
    return NextResponse.json({ history });
  } catch (err) {
    console.error("[GET /api/profile/history]", err);
    return NextResponse.json({ error: "Failed to load history." }, { status: 500 });
  }
}
