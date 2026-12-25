import { NextResponse } from "next/server";
import { dbAll } from "@/server/db";
import { getCurrentPlayer } from "@/server/auth";
import { getRankInfo } from "@/server/ranking";
import { isValidGameType } from "@/games/registry";
import type { LeaderboardEntry } from "@/types/game";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const gameParam = url.searchParams.get("game") || "overall";
    const viewer = await getCurrentPlayer(req);

    let entries: LeaderboardEntry[] = [];

    if (gameParam !== "overall" && isValidGameType(gameParam)) {
      const rows = await dbAll<Record<string, unknown>>(
        `SELECT p.id, p.display_name, p.username, p.avatar_id, p.accent_color,
                p.frame_id, p.title_id, p.level,
                gs.rank_points, gs.best_score, gs.best_accuracy,
                gs.games_played, gs.games_won
         FROM avh_player_game_stats gs
         JOIN avh_players p ON p.id = gs.player_id
         WHERE p.is_guest = 0 AND gs.game_type = ?
         ORDER BY gs.rank_points DESC, gs.best_score DESC
         LIMIT 50`,
        [gameParam]
      );
      entries = rows.map((r, idx) => {
        const rp = Number(r.rank_points ?? 1000);
        return {
          rankPosition: idx + 1,
          playerId: String(r.id),
          displayName: String(r.display_name),
          username: r.username ? String(r.username) : null,
          avatarId: String(r.avatar_id || "cyber-fox"),
          accentColor: String(r.accent_color || "#22d3ee"),
          frameId: String(r.frame_id || "frame-default"),
          titleId: String(r.title_id || "title-rookie"),
          level: Number(r.level || 1),
          rankPoints: rp,
          rank: getRankInfo(rp),
          bestScore: Number(r.best_score || 0),
          bestAccuracy: Number(r.best_accuracy || 0),
          gamesPlayed: Number(r.games_played || 0),
          gamesWon: Number(r.games_won || 0),
        };
      });
    } else {
      const rows = await dbAll<Record<string, unknown>>(
        `SELECT id, display_name, username, avatar_id, accent_color,
                frame_id, title_id, level, global_rp,
                games_played, games_won
         FROM avh_players
         WHERE is_guest = 0
         ORDER BY global_rp DESC, level DESC, games_won DESC
         LIMIT 50`
      );
      entries = rows.map((r, idx) => {
        const rp = Number(r.global_rp ?? 1000);
        return {
          rankPosition: idx + 1,
          playerId: String(r.id),
          displayName: String(r.display_name),
          username: r.username ? String(r.username) : null,
          avatarId: String(r.avatar_id || "cyber-fox"),
          accentColor: String(r.accent_color || "#22d3ee"),
          frameId: String(r.frame_id || "frame-default"),
          titleId: String(r.title_id || "title-rookie"),
          level: Number(r.level || 1),
          rankPoints: rp,
          rank: getRankInfo(rp),
          bestScore: Number(r.level || 1),
          bestAccuracy: 0,
          gamesPlayed: Number(r.games_played || 0),
          gamesWon: Number(r.games_won || 0),
        };
      });
    }

    return NextResponse.json({
      game: gameParam,
      entries,
      viewer: viewer
        ? {
            id: viewer.id,
            isGuest: viewer.isGuest,
            displayName: viewer.displayName,
            rankPoints:
              gameParam !== "overall" && isValidGameType(gameParam)
                ? viewer.stats[gameParam].rankPoints
                : viewer.globalRp,
            rank:
              gameParam !== "overall" && isValidGameType(gameParam)
                ? viewer.stats[gameParam].rank
                : viewer.globalRank,
          }
        : null,
    });
  } catch (err) {
    console.error("[GET /api/leaderboard]", err);
    return NextResponse.json(
      { error: "Failed to load leaderboard." },
      { status: 500 }
    );
  }
}
