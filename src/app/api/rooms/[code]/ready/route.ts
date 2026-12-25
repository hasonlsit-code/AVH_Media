import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { toggleReady } from "@/server/roomEngine";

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
    const body = (await req.json().catch(() => ({}))) as { ready?: boolean };
    const room = await toggleReady(code, player.id, body.ready);
    return NextResponse.json({ room });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to toggle ready." },
      { status: 400 }
    );
  }
}
