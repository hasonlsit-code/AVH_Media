import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { rematchRoom } from "@/server/roomEngine";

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
    const room = await rematchRoom(code, player.id);
    return NextResponse.json({ room });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to reset room." },
      { status: 400 }
    );
  }
}
