import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { joinRoom } from "@/server/roomEngine";

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const player = await getCurrentPlayer(req);
    if (!player) {
      return NextResponse.json(
        { error: "Choose a character name before joining." },
        { status: 401 }
      );
    }
    const { code } = await context.params;
    const room = await joinRoom(code, player.id);
    return NextResponse.json({ room });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to join room.";
    const status = msg.includes("not found") ? 404 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
