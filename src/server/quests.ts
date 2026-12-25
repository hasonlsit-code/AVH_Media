import { dbAll, dbGet, dbRun } from "./db";
import type { DailyQuest, GameType } from "@/types/game";

interface QuestTemplate {
  id: string;
  title: string;
  description: string;
  gameType: GameType | "any";
  target: number;
  rewardCoins: number;
  rewardXp: number;
  metric: "match_any" | "match_game" | "win_party" | "wpm_60" | "acc_95" | "score_300";
}

const QUEST_POOL: QuestTemplate[] = [
  {
    id: "q-daily-warmup",
    title: "Khởi Động Đấu Trường",
    description: "Hoàn thành 2 trận đấu ở bất kỳ game nào trong AVH-GAME.",
    gameType: "any",
    target: 2,
    rewardCoins: 80,
    rewardXp: 90,
    metric: "match_any",
  },
  {
    id: "q-flash-vocab",
    title: "Bậc Thầy Từ Vựng",
    description: "Hoàn thành 2 ván Flash Vocab (trắc nghiệm Anh–Việt).",
    gameType: "flash_vocab",
    target: 2,
    rewardCoins: 100,
    rewardXp: 110,
    metric: "match_game",
  },
  {
    id: "q-word-match",
    title: "Siêu Ghép Đôi",
    description: "Hoàn thành 2 ván Word Match (ghép thẻ Anh–Việt).",
    gameType: "word_match",
    target: 2,
    rewardCoins: 100,
    rewardXp: 110,
    metric: "match_game",
  },
  {
    id: "q-typeforge-60",
    title: "Ngón Tay Thần Tốc",
    description: "Đạt ít nhất 55 WPM trong TypeForge.",
    gameType: "typeforge",
    target: 1,
    rewardCoins: 110,
    rewardXp: 120,
    metric: "wpm_60",
  },
  {
    id: "q-typeforge-acc",
    title: "Gõ Phím Chuẩn Xác",
    description: "Hoàn thành TypeForge với độ chính xác 95% trở lên.",
    gameType: "typeforge",
    target: 1,
    rewardCoins: 100,
    rewardXp: 110,
    metric: "acc_95",
  },
  {
    id: "q-wordbomb-play",
    title: "Chuyên Gia Gỡ Bom",
    description: "Chơi 2 lượt Word Bomb.",
    gameType: "word_bomb",
    target: 2,
    rewardCoins: 95,
    rewardXp: 105,
    metric: "match_game",
  },
  {
    id: "q-cipher-play",
    title: "Thám Tử Giải Mã",
    description: "Hoàn thành 2 ván Cipher Race.",
    gameType: "cipher_race",
    target: 2,
    rewardCoins: 100,
    rewardXp: 115,
    metric: "match_game",
  },
  {
    id: "q-party-win",
    title: "Vua Phòng Chơi",
    description: "Giành hạng #1 trong một trận đấu nhiều người (Party Room).",
    gameType: "any",
    target: 1,
    rewardCoins: 150,
    rewardXp: 170,
    metric: "win_party",
  },
  {
    id: "q-territory-clash",
    title: "Chủ Nhân Lãnh Thổ",
    description: "Hoàn thành 2 trận Tranh Lãnh Thổ 5×5 (Territory Clash).",
    gameType: "territory_clash",
    target: 2,
    rewardCoins: 110,
    rewardXp: 120,
    metric: "match_game",
  },
  {
    id: "q-word-tug",
    title: "Vua Kéo Co",
    description: "Chơi 2 trận Kéo Co Tiếng Anh (Word Tug).",
    gameType: "word_tug",
    target: 2,
    rewardCoins: 110,
    rewardXp: 120,
    metric: "match_game",
  },
  {
    id: "q-neural-score",
    title: "Phản Xạ Siêu Việt",
    description: "Đạt 300+ điểm trong Neural Rush.",
    gameType: "neural_rush",
    target: 1,
    rewardCoins: 115,
    rewardXp: 125,
    metric: "score_300",
  },
];

export function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getTemplatesForDate(dateKey: string): QuestTemplate[] {
  let seed = 0;
  for (let i = 0; i < dateKey.length; i++) {
    seed = (seed * 31 + dateKey.charCodeAt(i)) % 1000003;
  }
  const copy = [...QUEST_POOL];
  const picked: QuestTemplate[] = [];
  for (let i = 0; i < 3; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const idx = seed % copy.length;
    picked.push(copy.splice(idx, 1)[0]);
  }
  return picked;
}

export function getQuestTemplate(questId: string): QuestTemplate | undefined {
  return QUEST_POOL.find((q) => q.id === questId);
}

export async function ensureDailyQuests(playerId: string): Promise<DailyQuest[]> {
  const dateKey = getTodayKey();
  const templates = getTemplatesForDate(dateKey);

  for (const tpl of templates) {
    await dbRun(
      `INSERT INTO avh_daily_quests (player_id, quest_date, quest_id, progress, target, claimed)
       VALUES (?, ?, ?, 0, ?, 0)
       ON CONFLICT (player_id, quest_date, quest_id) DO NOTHING`,
      [playerId, dateKey, tpl.id, tpl.target]
    );
  }

  const rows = await dbAll<Record<string, unknown>>(
    `SELECT quest_id, quest_date, progress, target, claimed
     FROM avh_daily_quests
     WHERE player_id = ? AND quest_date = ?`,
    [playerId, dateKey]
  );

  const map = new Map(rows.map((r) => [String(r.quest_id), r]));
  return templates.map((tpl) => {
    const r = map.get(tpl.id);
    return {
      questId: tpl.id,
      questDate: dateKey,
      title: tpl.title,
      description: tpl.description,
      gameType: tpl.gameType,
      progress: Number(r?.progress || 0),
      target: tpl.target,
      rewardCoins: tpl.rewardCoins,
      rewardXp: tpl.rewardXp,
      claimed: Boolean(r?.claimed),
    };
  });
}

export async function advanceDailyQuests(
  playerId: string,
  event: {
    gameType: GameType;
    isMultiplayer: boolean;
    placement: number;
    totalPlayers: number;
    score: number;
    wpm: number;
    accuracy: number;
  }
): Promise<void> {
  const quests = await ensureDailyQuests(playerId);
  const dateKey = getTodayKey();

  for (const q of quests) {
    if (q.claimed || q.progress >= q.target) continue;
    const tpl = getQuestTemplate(q.questId);
    if (!tpl) continue;

    let delta = 0;
    if (tpl.metric === "match_any") {
      delta = 1;
    } else if (tpl.metric === "match_game" && tpl.gameType === event.gameType) {
      delta = 1;
    } else if (
      tpl.metric === "win_party" &&
      event.isMultiplayer &&
      event.totalPlayers >= 2 &&
      event.placement === 1
    ) {
      delta = 1;
    } else if (
      tpl.metric === "wpm_60" &&
      event.gameType === "typeforge" &&
      event.wpm >= 55
    ) {
      delta = 1;
    } else if (
      tpl.metric === "acc_95" &&
      event.gameType === "typeforge" &&
      event.accuracy >= 95
    ) {
      delta = 1;
    } else if (
      tpl.metric === "score_300" &&
      tpl.gameType === event.gameType &&
      event.score >= 300
    ) {
      delta = 1;
    }

    if (delta > 0) {
      const next = Math.min(q.target, q.progress + delta);
      await dbRun(
        `UPDATE avh_daily_quests SET progress = ?
         WHERE player_id = ? AND quest_date = ? AND quest_id = ?`,
        [next, playerId, dateKey, q.questId]
      );
    }
  }
}

export async function getClaimableQuest(playerId: string, questId: string) {
  const dateKey = getTodayKey();
  const row = await dbGet<Record<string, unknown>>(
    `SELECT progress, target, claimed FROM avh_daily_quests
     WHERE player_id = ? AND quest_date = ? AND quest_id = ?`,
    [playerId, dateKey, questId]
  );
  if (!row) return null;
  const tpl = getQuestTemplate(questId);
  if (!tpl) return null;
  return {
    tpl,
    dateKey,
    progress: Number(row.progress || 0),
    target: Number(row.target || tpl.target),
    claimed: Boolean(row.claimed),
  };
}
