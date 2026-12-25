import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { leaveRoom } from "@/server/roomEngine";

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const player = await getCurrentPlayer(req);
    if (!player) {
      return NextResponse.json({ ok: true });
    }
    const { code } = await context.params;
    await leaveRoom(code, player.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[POST /api/rooms/[code]/leave]", err);
    return NextResponse.json({ error: "Failed to leave room." }, { status: 500 });
  }
}
