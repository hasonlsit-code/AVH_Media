import { dbAll, dbGet, dbRun, generateId } from "./db";
import {
  ALL_GAMES,
  applyXpGain,
  calculateRewards,
  computeGlobalRp,
  getRankInfo,
  validateRunAntiCheat,
} from "./ranking";
import { advanceDailyQuests } from "./quests";
import { getPlayerPveBonuses } from "./auth";
import type { DifficultyLevel, GameStat, GameType, RewardBreakdown } from "@/types/game";

export async function commitMatchReward(input: {
  playerId: string;
  roomCode?: string | null;
  gameType: GameType;
  mode: string;
  difficulty: DifficultyLevel;
  isMultiplayer: boolean;
  placement: number;
  totalPlayers: number;
  score: number;
  wpm: number;
  accuracy: number;
  elapsedMs: number;
  charCount?: number;
  keystrokeStdDev?: number;
  streak?: number;
}): Promise<RewardBreakdown> {
  const playerRow = await dbGet<Record<string, unknown>>(
    `SELECT level, xp, coins, games_played, games_won, win_streak, best_win_streak
     FROM avh_players WHERE id = ?`,
    [input.playerId]
  );
  if (!playerRow) {
    throw new Error(`Player not found: ${input.playerId}`);
  }

  const statRow = await dbGet<Record<string, unknown>>(
    `SELECT mastery_level, mastery_xp, rank_points, best_score, best_accuracy, games_played, games_won, best_streak
     FROM avh_player_game_stats WHERE player_id = ? AND game_type = ?`,
    [input.playerId, input.gameType]
  );

  const curLevel = Number(playerRow.level ?? 1);
  const curXp = Number(playerRow.xp ?? 0);
  const curCoins = Number(playerRow.coins ?? 0);
  const curGames = Number(playerRow.games_played ?? 0);
  const curWins = Number(playerRow.games_won ?? 0);
  const curStreak = Number(playerRow.win_streak ?? 0);
  const curBestStreak = Number(playerRow.best_win_streak ?? 0);

  const curMasteryLv = Number(statRow?.mastery_level ?? 1);
  const curMasteryXp = Number(statRow?.mastery_xp ?? 0);
  const curRp = Number(statRow?.rank_points ?? 1000);
  const curBestScore = Number(statRow?.best_score ?? 0);
  const curBestAcc = Number(statRow?.best_accuracy ?? 0);
  const curGamePlayed = Number(statRow?.games_played ?? 0);
  const curGameWon = Number(statRow?.games_won ?? 0);
  const curGameStreak = Number(statRow?.best_streak ?? 0);

  const check = validateRunAntiCheat({
    gameType: input.gameType,
    difficulty: input.difficulty,
    score: input.score,
    wpm: input.wpm,
    accuracy: input.accuracy,
    elapsedMs: input.elapsedMs,
    charCount: input.charCount,
    keystrokeStdDev: input.keystrokeStdDev,
  });

  const pveBonuses = await getPlayerPveBonuses(input.playerId);

  const rewards = calculateRewards({
    gameType: input.gameType,
    mode: input.mode,
    difficulty: input.difficulty,
    isMultiplayer: input.isMultiplayer,
    placement: input.placement,
    totalPlayers: input.totalPlayers,
    score: input.score,
    wpm: input.wpm,
    accuracy: input.accuracy,
    pveRewardMultiplier: pveBonuses.rewardMultiplier,
    currentRp: curRp,
    flagged: !check.valid,
  });

  const nextLevelState = applyXpGain(curLevel, curXp, rewards.xpGained);
  const nextMasteryState = applyXpGain(
    curMasteryLv,
    curMasteryXp,
    rewards.masteryXpGained
  );
  const newCoins = curCoins + rewards.coinsGained;
  const newRp = Math.max(500, curRp + rewards.rpDelta);
  const won = input.isMultiplayer
    ? input.placement === 1 && input.totalPlayers >= 2
    : input.score >= 120 || input.wpm >= 35;

  const newStreak = won ? curStreak + 1 : 0;
  const newBestStreak = Math.max(curBestStreak, newStreak);

  const metricScore =
    input.gameType === "typeforge" ? Math.max(input.wpm, input.score) : input.score;
  const bestScore = check.valid ? Math.max(curBestScore, metricScore) : curBestScore;
  const bestAcc = check.valid
    ? Math.max(curBestAcc, input.accuracy)
    : curBestAcc;
  const bestGameStreak = check.valid
    ? Math.max(curGameStreak, input.streak ?? 0)
    : curGameStreak;

  await dbRun(
    `INSERT INTO avh_player_game_stats (
       player_id, game_type, mastery_level, mastery_xp, rank_points,
       best_score, best_accuracy, games_played, games_won, best_streak
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (player_id, game_type) DO UPDATE SET
       mastery_level = excluded.mastery_level,
       mastery_xp = excluded.mastery_xp,
       rank_points = excluded.rank_points,
       best_score = excluded.best_score,
       best_accuracy = excluded.best_accuracy,
       games_played = excluded.games_played,
       games_won = excluded.games_won,
       best_streak = excluded.best_streak`,
    [
      input.playerId,
      input.gameType,
      nextMasteryState.level,
      nextMasteryState.xp,
      newRp,
      bestScore,
      bestAcc,
      curGamePlayed + 1,
      curGameWon + (won ? 1 : 0),
      bestGameStreak,
    ]
  );

  // Recompute global RP across all 4 games
  const allStatRows = await dbAll<Record<string, unknown>>(
    `SELECT game_type, rank_points FROM avh_player_game_stats WHERE player_id = ?`,
    [input.playerId]
  );
  const statObjs: GameStat[] = ALL_GAMES.map((gt) => {
    const r = allStatRows.find((x) => String(x.game_type) === gt);
    const rp = Number(r?.rank_points ?? 1000);
    return {
      gameType: gt,
      masteryLevel: 1,
      masteryXp: 0,
      masteryXpNeeded: 100,
      rankPoints: rp,
      rank: getRankInfo(rp),
      bestScore: 0,
      bestAccuracy: 0,
      gamesPlayed: 0,
      gamesWon: 0,
      bestStreak: 0,
    };
  });
  const globalRp = computeGlobalRp(statObjs);
  const now = new Date().toISOString();

  await dbRun(
    `UPDATE avh_players SET
       level = ?, xp = ?, coins = ?, global_rp = ?,
       games_played = ?, games_won = ?, win_streak = ?, best_win_streak = ?,
       last_seen_at = ?
     WHERE id = ?`,
    [
      nextLevelState.level,
      nextLevelState.xp,
      newCoins,
      globalRp,
      curGames + 1,
      curWins + (won ? 1 : 0),
      newStreak,
      newBestStreak,
      now,
      input.playerId,
    ]
  );

  await dbRun(
    `INSERT INTO avh_match_results (
       id, room_code, player_id, game_type, mode, difficulty, is_multiplayer,
       placement, total_players, score, wpm, accuracy,
       xp_gained, coins_gained, rp_delta, flagged, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      generateId("res"),
      input.roomCode || null,
      input.playerId,
      input.gameType,
      input.mode,
      input.difficulty,
      input.isMultiplayer ? 1 : 0,
      input.placement,
      input.totalPlayers,
      Math.round(input.score * 100) / 100,
      Math.round(input.wpm * 10) / 10,
      Math.round(input.accuracy * 10) / 10,
      rewards.xpGained,
      rewards.coinsGained,
      rewards.rpDelta,
      check.valid ? 0 : 1,
      now,
    ]
  );

  if (check.valid) {
    await advanceDailyQuests(input.playerId, {
      gameType: input.gameType,
      isMultiplayer: input.isMultiplayer,
      placement: input.placement,
      totalPlayers: input.totalPlayers,
      score: input.score,
      wpm: input.wpm,
      accuracy: input.accuracy,
    });
  }

  return {
    xpGained: rewards.xpGained,
    masteryXpGained: rewards.masteryXpGained,
    coinsGained: rewards.coinsGained,
    rpDelta: rewards.rpDelta,
    newLevel: nextLevelState.level,
    leveledUp: nextLevelState.leveledUp,
    newCoins,
    newRp,
    newRank: getRankInfo(newRp),
    flagged: !check.valid,
    flagReason: check.reason,
  };
}
