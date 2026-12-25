import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { handleRoomAction } from "@/server/roomEngine";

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
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const outcome = await handleRoomAction(code, player.id, body);
    return NextResponse.json(outcome, { status: outcome.ok ? 200 : 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Action failed." },
      { status: 400 }
    );
  }
}
