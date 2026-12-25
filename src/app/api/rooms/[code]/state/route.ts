import { NextResponse } from "next/server";
import { getSessionPlayerId } from "@/server/auth";
import { getSanitizedRoomState } from "@/server/roomEngine";

export async function GET(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const viewerId = await getSessionPlayerId(req);
    const room = await getSanitizedRoomState(code, viewerId);
    if (!room) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }
    return NextResponse.json({ room });
  } catch (err) {
    console.error("[GET /api/rooms/[code]/state]", err);
    return NextResponse.json({ error: "Failed to load room state." }, { status: 500 });
  }
}
