import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { dbRun } from "@/server/db";
import { getClaimableQuest } from "@/server/quests";
import { applyXpGain } from "@/server/ranking";

export async function POST(req: Request) {
  try {
    const player = await getCurrentPlayer(req);
    if (!player) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as { questId?: string };
    const claimable = await getClaimableQuest(player.id, String(body.questId || ""));
    if (!claimable) {
      return NextResponse.json({ error: "Quest not found." }, { status: 404 });
    }
    if (claimable.claimed) {
      return NextResponse.json({ error: "Already claimed." }, { status: 409 });
    }
    if (claimable.progress < claimable.target) {
      return NextResponse.json({ error: "Quest not completed yet." }, { status: 400 });
    }

    await dbRun(
      `UPDATE avh_daily_quests SET claimed = 1
       WHERE player_id = ? AND quest_date = ? AND quest_id = ?`,
      [player.id, claimable.dateKey, claimable.tpl.id]
    );

    const nextLv = applyXpGain(player.level, player.xp, claimable.tpl.rewardXp);
    await dbRun(
      `UPDATE avh_players SET coins = coins + ?, level = ?, xp = ? WHERE id = ?`,
      [claimable.tpl.rewardCoins, nextLv.level, nextLv.xp, player.id]
    );

    const updated = await getCurrentPlayer(req);
    return NextResponse.json({
      ok: true,
      coinsGained: claimable.tpl.rewardCoins,
      xpGained: claimable.tpl.rewardXp,
      leveledUp: nextLv.leveledUp,
      player: updated,
    });
  } catch (err) {
    console.error("[POST /api/quests/claim]", err);
    return NextResponse.json({ error: "Claim failed." }, { status: 500 });
  }
}
