import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { createRoom, listPublicRooms } from "@/server/roomEngine";
import { isValidGameType } from "@/games/registry";
import type { DifficultyLevel, GameType } from "@/types/game";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const game = url.searchParams.get("game") || undefined;
    const rooms = await listPublicRooms(game);
    return NextResponse.json({ rooms });
  } catch (err) {
    console.error("[GET /api/rooms]", err);
    return NextResponse.json({ error: "Failed to load rooms." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const player = await getCurrentPlayer(req);
    if (!player) {
      return NextResponse.json(
        { error: "Create a character name before hosting a room." },
        { status: 401 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      name?: string;
      gameType?: string;
      mode?: string;
      difficulty?: number;
      isPublic?: boolean;
      maxPlayers?: number;
    };

    const gameType: GameType =
      body.gameType && isValidGameType(body.gameType)
        ? body.gameType
        : "typeforge";

    const room = await createRoom({
      hostPlayerId: player.id,
      name: body.name,
      gameType,
      mode: body.mode,
      difficulty: (body.difficulty || 2) as DifficultyLevel,
      isPublic: body.isPublic,
      maxPlayers: body.maxPlayers,
    });

    return NextResponse.json({ room }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/rooms]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create room." },
      { status: 500 }
    );
  }
}
