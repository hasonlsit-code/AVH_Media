import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";

export async function GET(req: Request) {
  try {
    const player = await getCurrentPlayer(req);
    return NextResponse.json({ player });
  } catch (err) {
    console.error("[GET /api/auth/me]", err);
    return NextResponse.json({ error: "Failed to load player." }, { status: 500 });
  }
}
