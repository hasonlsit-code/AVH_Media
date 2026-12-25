import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { addRoomChat } from "@/server/roomEngine";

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
    const body = (await req.json().catch(() => ({}))) as { message?: string };
    const msg = await addRoomChat(code, player.id, player.displayName, body.message || "");
    return NextResponse.json({ message: msg }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send message." },
      { status: 400 }
    );
  }
}
