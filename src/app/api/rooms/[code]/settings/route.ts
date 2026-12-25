import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { updateRoomSettings } from "@/server/roomEngine";
import { isValidGameType } from "@/games/registry";
import type { DifficultyLevel } from "@/types/game";

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const player = await getCurrentPlayer(req);
    if (!player) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    const { code } = await context.params;
    const body = (await req.json().catch(() => ({}))) as {
      gameType?: string;
      mode?: string;
      difficulty?: number;
      isPublic?: boolean;
      maxPlayers?: number;
      name?: string;
    };

    const room = await updateRoomSettings(code, player.id, {
      gameType:
        body.gameType && isValidGameType(body.gameType)
          ? body.gameType
          : undefined,
      mode: body.mode,
      difficulty: body.difficulty as DifficultyLevel | undefined,
      isPublic: body.isPublic,
      maxPlayers: body.maxPlayers,
      name: body.name,
    });

    return NextResponse.json({ room });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update settings." },
      { status: 400 }
    );
  }
}
