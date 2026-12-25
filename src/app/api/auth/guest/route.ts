import { NextResponse } from "next/server";
import {
  buildSessionCookieOptions,
  createGuestPlayer,
  SESSION_COOKIE_NAME,
} from "@/server/auth";
import { ACCENT_COLORS, AVATAR_CATALOG } from "@/server/shopCatalog";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      displayName?: string;
      avatarId?: string;
      accentColor?: string;
    };

    const displayName = (body.displayName || "").trim();
    if (displayName.length < 2 || displayName.length > 20) {
      return NextResponse.json(
        { error: "Character name must be between 2 and 20 characters." },
        { status: 400 }
      );
    }

    const avatar = AVATAR_CATALOG.find(
      (a) => a.id === body.avatarId && !a.isPremium
    );
    const avatarId = avatar ? avatar.id : "cyber-fox";
    const accentColor = ACCENT_COLORS.includes(body.accentColor || "")
      ? (body.accentColor as string)
      : avatar?.defaultColor || "#22d3ee";

    const { player, token } = await createGuestPlayer({
      displayName,
      avatarId,
      accentColor,
    });

    const res = NextResponse.json({ player }, { status: 201 });
    res.cookies.set(SESSION_COOKIE_NAME, token, buildSessionCookieOptions());
    return res;
  } catch (err) {
    console.error("[POST /api/auth/guest]", err);
    return NextResponse.json(
      { error: "Failed to create guest character." },
      { status: 500 }
    );
  }
}
