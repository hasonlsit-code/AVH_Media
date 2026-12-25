import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { dbAll, dbRun } from "@/server/db";
import { ACCENT_COLORS, AVATAR_CATALOG } from "@/server/shopCatalog";

export async function PATCH(req: Request) {
  try {
    const player = await getCurrentPlayer(req);
    if (!player) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      displayName?: string;
      avatarId?: string;
      accentColor?: string;
      frameId?: string;
      titleId?: string;
      soundPack?: string;
    };

    const invRows = await dbAll<{ item_id: string }>(
      `SELECT item_id FROM avh_player_inventory WHERE player_id = ?`,
      [player.id]
    );
    const owned = new Set(invRows.map((r) => r.item_id));

    const updates: string[] = [];
    const params: (string | number)[] = [];

    if (typeof body.displayName === "string") {
      const clean = body.displayName.trim();
      if (clean.length < 2 || clean.length > 20) {
        return NextResponse.json(
          { error: "Character name must be 2–20 characters." },
          { status: 400 }
        );
      }
      updates.push("display_name = ?");
      params.push(clean);
    }

    if (typeof body.avatarId === "string") {
      const av = AVATAR_CATALOG.find((a) => a.id === body.avatarId);
      if (!av) {
        return NextResponse.json({ error: "Invalid avatar." }, { status: 400 });
      }
      if (av.isPremium && !owned.has(`avatar-${av.id}`)) {
        return NextResponse.json(
          { error: "Avatar is locked. Unlock it in the Armory first." },
          { status: 403 }
        );
      }
      updates.push("avatar_id = ?");
      params.push(av.id);
    }

    if (typeof body.accentColor === "string" && ACCENT_COLORS.includes(body.accentColor)) {
      updates.push("accent_color = ?");
      params.push(body.accentColor);
    }

    if (typeof body.frameId === "string") {
      if (!owned.has(body.frameId)) {
        return NextResponse.json({ error: "Frame not owned." }, { status: 403 });
      }
      updates.push("frame_id = ?");
      params.push(body.frameId);
    }

    if (typeof body.titleId === "string") {
      if (!owned.has(body.titleId)) {
        return NextResponse.json({ error: "Title not owned." }, { status: 403 });
      }
      updates.push("title_id = ?");
      params.push(body.titleId);
    }

    if (typeof body.soundPack === "string") {
      if (!owned.has(body.soundPack)) {
        return NextResponse.json({ error: "Sound pack not owned." }, { status: 403 });
      }
      updates.push("sound_pack = ?");
      params.push(body.soundPack);
    }

    if (updates.length > 0) {
      params.push(player.id);
      await dbRun(
        `UPDATE avh_players SET ${updates.join(", ")} WHERE id = ?`,
        params
      );
    }

    const updated = await getCurrentPlayer(req);
    return NextResponse.json({ player: updated });
  } catch (err) {
    console.error("[PATCH /api/auth/profile]", err);
    return NextResponse.json({ error: "Update failed." }, { status: 500 });
  }
}
