import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { dbGet, dbRun } from "@/server/db";
import { getShopItem, SHOP_ITEMS } from "@/server/shopCatalog";

export async function GET(req: Request) {
  const player = await getCurrentPlayer(req);
  return NextResponse.json({
    items: SHOP_ITEMS,
    inventory: player?.inventory || [],
    coins: player?.coins ?? 0,
  });
}

export async function POST(req: Request) {
  try {
    const player = await getCurrentPlayer(req);
    if (!player) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      action?: "buy" | "equip" | "upgrade";
      itemId?: string;
    };

    const item = getShopItem(String(body.itemId || ""));
    if (!item) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    const invRow = await dbGet<{ upgrade_level: number }>(
      `SELECT upgrade_level FROM avh_player_inventory WHERE player_id = ? AND item_id = ?`,
      [player.id, item.id]
    );
    const now = new Date().toISOString();

    if (body.action === "equip") {
      if (!invRow && !item.isDefault) {
        return NextResponse.json({ error: "You do not own this item." }, { status: 403 });
      }
      if (item.category === "frame") {
        await dbRun(`UPDATE avh_players SET frame_id = ? WHERE id = ?`, [item.id, player.id]);
      } else if (item.category === "title") {
        await dbRun(`UPDATE avh_players SET title_id = ? WHERE id = ?`, [item.id, player.id]);
      } else if (item.category === "sound") {
        await dbRun(`UPDATE avh_players SET sound_pack = ? WHERE id = ?`, [item.id, player.id]);
      } else if (item.category === "avatar" && item.previewValue) {
        await dbRun(`UPDATE avh_players SET avatar_id = ? WHERE id = ?`, [
          item.previewValue,
          player.id,
        ]);
      }
      const updated = await getCurrentPlayer(req);
      return NextResponse.json({ ok: true, player: updated });
    }

    if (item.category === "pve") {
      const curLv = invRow ? Number(invRow.upgrade_level) : 0;
      const maxLv = item.maxLevel || 5;
      if (curLv >= maxLv) {
        return NextResponse.json({ error: "Already at max level." }, { status: 400 });
      }
      const upgradeCost = item.upgradeCosts?.[curLv] ?? item.cost * (curLv + 1);
      if (player.coins < upgradeCost) {
        return NextResponse.json(
          { error: `Need ${upgradeCost} AVH Coins.` },
          { status: 400 }
        );
      }
      await dbRun(`UPDATE avh_players SET coins = coins - ? WHERE id = ?`, [
        upgradeCost,
        player.id,
      ]);
      await dbRun(
        `INSERT INTO avh_player_inventory (player_id, item_id, upgrade_level, acquired_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT (player_id, item_id) DO UPDATE SET upgrade_level = excluded.upgrade_level`,
        [player.id, item.id, curLv + 1, now]
      );
      const updated = await getCurrentPlayer(req);
      return NextResponse.json({ ok: true, player: updated, spent: upgradeCost });
    }

    // Cosmetic buy
    if (invRow || item.isDefault) {
      return NextResponse.json({ error: "Already owned." }, { status: 409 });
    }
    if (player.coins < item.cost) {
      return NextResponse.json(
        { error: `Need ${item.cost} AVH Coins.` },
        { status: 400 }
      );
    }

    await dbRun(`UPDATE avh_players SET coins = coins - ? WHERE id = ?`, [
      item.cost,
      player.id,
    ]);
    await dbRun(
      `INSERT INTO avh_player_inventory (player_id, item_id, upgrade_level, acquired_at)
       VALUES (?, ?, 1, ?)`,
      [player.id, item.id, now]
    );

    // Auto-equip newly purchased cosmetic
    if (item.category === "frame") {
      await dbRun(`UPDATE avh_players SET frame_id = ? WHERE id = ?`, [item.id, player.id]);
    } else if (item.category === "title") {
      await dbRun(`UPDATE avh_players SET title_id = ? WHERE id = ?`, [item.id, player.id]);
    } else if (item.category === "sound") {
      await dbRun(`UPDATE avh_players SET sound_pack = ? WHERE id = ?`, [item.id, player.id]);
    } else if (item.category === "avatar" && item.previewValue) {
      await dbRun(`UPDATE avh_players SET avatar_id = ? WHERE id = ?`, [
        item.previewValue,
        player.id,
      ]);
    }

    const updated = await getCurrentPlayer(req);
    return NextResponse.json({ ok: true, player: updated, spent: item.cost });
  } catch (err) {
    console.error("[POST /api/shop]", err);
    return NextResponse.json({ error: "Transaction failed." }, { status: 500 });
  }
}
