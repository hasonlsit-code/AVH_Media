import type { DifficultyLevel, GameStat, GameType, RankInfo, RankTier } from "@/types/game";

export const ALL_GAMES: GameType[] = [
  "territory_clash",
  "word_tug",
  "flash_vocab",
  "word_match",
  "typeforge",
  "word_bomb",
  "cipher_race",
  "neural_rush",
];

const TIER_BANDS: {
  tier: RankTier;
  min: number;
  max: number;
  color: string;
  bgClass: string;
  hasDivisions: boolean;
}[] = [
  { tier: "Bronze", min: 0, max: 999, color: "#cd7f32", bgClass: "bg-amber-900/35 text-amber-300 border-amber-600/40", hasDivisions: true },
  { tier: "Silver", min: 1000, max: 1199, color: "#cbd5e1", bgClass: "bg-slate-700/40 text-slate-200 border-slate-400/40", hasDivisions: true },
  { tier: "Gold", min: 1200, max: 1399, color: "#fbbf24", bgClass: "bg-amber-500/20 text-amber-300 border-amber-400/50", hasDivisions: true },
  { tier: "Platinum", min: 1400, max: 1599, color: "#22d3ee", bgClass: "bg-cyan-500/20 text-cyan-300 border-cyan-400/50", hasDivisions: true },
  { tier: "Diamond", min: 1600, max: 1849, color: "#60a5fa", bgClass: "bg-blue-500/20 text-blue-300 border-blue-400/50", hasDivisions: true },
  { tier: "Master", min: 1850, max: 2149, color: "#c084fc", bgClass: "bg-purple-500/20 text-purple-300 border-purple-400/50", hasDivisions: false },
  { tier: "Challenger", min: 2150, max: 99999, color: "#fb7185", bgClass: "bg-rose-500/20 text-rose-300 border-rose-400/50", hasDivisions: false },
];

const TIER_VI: Record<RankTier, string> = {
  Bronze: "Đồng",
  Silver: "Bạc",
  Gold: "Vàng",
  Platinum: "Bạch Kim",
  Diamond: "Kim Cương",
  Master: "Cao Thủ",
  Challenger: "Thách Đấu",
};

export function getRankInfo(rawRp: number): RankInfo {
  const rp = Math.max(0, Math.round(rawRp));
  let band = TIER_BANDS[0];
  for (const b of TIER_BANDS) {
    if (rp >= b.min && rp <= b.max) {
      band = b;
      break;
    }
  }
  const viTier = TIER_VI[band.tier];
  if (!band.hasDivisions) {
    return {
      tier: band.tier,
      division: "",
      label: viTier,
      color: band.color,
      bgClass: band.bgClass,
      rp,
      minRp: band.min,
      nextRp: band.tier === "Challenger" ? null : band.max + 1,
    };
  }
  const span = band.max - band.min + 1;
  const rel = rp - band.min;
  const third = span / 3;
  const division: "III" | "II" | "I" =
    rel < third ? "III" : rel < third * 2 ? "II" : "I";
  const nextRp =
    division === "III"
      ? Math.round(band.min + third)
      : division === "II"
      ? Math.round(band.min + third * 2)
      : band.max + 1;

  return {
    tier: band.tier,
    division,
    label: `${viTier} ${division}`,
    color: band.color,
    bgClass: band.bgClass,
    rp,
    minRp: band.min,
    nextRp,
  };
}

export function xpNeededForLevel(level: number): number {
  return Math.round(100 * Math.pow(Math.max(1, level), 1.42));
}

export function applyXpGain(
  currentLevel: number,
  currentXp: number,
  gain: number
): { level: number; xp: number; leveledUp: boolean } {
  let level = Math.max(1, currentLevel);
  let xp = Math.max(0, currentXp) + Math.max(0, Math.round(gain));
  let leveledUp = false;
  let guard = 0;
  while (xp >= xpNeededForLevel(level) && guard < 100) {
    xp -= xpNeededForLevel(level);
    level += 1;
    leveledUp = true;
    guard++;
  }
  return { level, xp, leveledUp };
}

export function computeGlobalRp(stats: GameStat[]): number {
  if (!stats.length) return 1000;
  const sorted = [...stats].sort((a, b) => b.rankPoints - a.rankPoints);
  const weights = [0.3, 0.22, 0.16, 0.12, 0.08, 0.06, 0.04, 0.02];
  let total = 0;
  let wSum = 0;
  for (let i = 0; i < sorted.length; i++) {
    const w = weights[i] ?? 0.02;
    total += sorted[i].rankPoints * w;
    wSum += w;
  }
  return Math.round(total / wSum);
}

export function getDifficultyMultiplier(difficulty: DifficultyLevel): number {
  const table: Record<DifficultyLevel, number> = {
    1: 1.0,
    2: 1.3,
    3: 1.7,
    4: 2.2,
    5: 3.0,
  };
  return table[difficulty] || 1.0;
}

export interface RewardCalcInput {
  gameType: GameType;
  mode: string;
  difficulty: DifficultyLevel;
  isMultiplayer: boolean;
  placement: number;
  totalPlayers: number;
  score: number;
  wpm: number;
  accuracy: number;
  pveRewardMultiplier?: number;
  currentRp: number;
  flagged?: boolean;
}

export function calculateRewards(input: RewardCalcInput) {
  const diffMult = getDifficultyMultiplier(input.difficulty);
  const accFactor = Math.max(0.45, Math.min(1.15, (input.accuracy || 0) / 92));
  const isPve = !input.isMultiplayer || input.mode === "boss";
  const pveBoost = isPve ? input.pveRewardMultiplier || 1 : 1;

  if (input.flagged) {
    return {
      xpGained: 10,
      masteryXpGained: 10,
      coinsGained: 5,
      rpDelta: 0,
    };
  }

  let baseXp = 35;
  let baseCoins = 18;

  if (input.gameType === "typeforge") {
    baseXp = 25 + Math.round(input.wpm * 0.9 + Math.min(120, input.score / 12));
    baseCoins = 14 + Math.round(input.wpm * 0.45 + Math.min(60, input.score / 25));
  } else if (
    input.gameType === "flash_vocab" ||
    input.gameType === "word_match" ||
    input.gameType === "territory_clash" ||
    input.gameType === "word_tug"
  ) {
    baseXp = 28 + Math.round(Math.min(165, input.score * 0.14));
    baseCoins = 16 + Math.round(Math.min(85, input.score * 0.08));
  } else if (input.gameType === "word_bomb") {
    baseXp = 30 + Math.round(Math.min(180, input.score * 0.25));
    baseCoins = 16 + Math.round(Math.min(90, input.score * 0.14));
  } else if (input.gameType === "cipher_race") {
    baseXp = 32 + Math.round(Math.min(190, input.score * 0.22));
    baseCoins = 16 + Math.round(Math.min(95, input.score * 0.13));
  } else {
    baseXp = 30 + Math.round(Math.min(180, input.score * 0.18));
    baseCoins = 15 + Math.round(Math.min(85, input.score * 0.11));
  }

  let placementBonus = 1;
  if (input.isMultiplayer && input.totalPlayers > 1) {
    if (input.placement === 1) placementBonus = 1.45;
    else if (input.placement === 2) placementBonus = 1.2;
    else if (input.placement === 3) placementBonus = 1.05;
    else placementBonus = 0.85;
  }

  const xpGained = Math.max(
    15,
    Math.round(baseXp * diffMult * accFactor * placementBonus * pveBoost)
  );
  const masteryXpGained = Math.max(15, Math.round(xpGained * 0.9));
  const coinsGained = Math.max(
    8,
    Math.round(baseCoins * diffMult * accFactor * placementBonus * pveBoost)
  );

  let rpDelta = 0;
  if (input.isMultiplayer && input.totalPlayers >= 2 && input.mode !== "boss") {
    const mid = (input.totalPlayers + 1) / 2;
    const norm = (mid - input.placement) / Math.max(1, mid - 1);
    rpDelta = Math.round(norm * (22 + input.difficulty * 4));
    if (input.placement === 1 && rpDelta < 18) rpDelta = 18;
    if (input.gameType === "typeforge" && input.accuracy < 80 && rpDelta > 0) {
      rpDelta = Math.round(rpDelta * 0.35);
    }
    if (input.currentRp + rpDelta < 500) {
      rpDelta = 500 - input.currentRp;
    }
  } else {
    if (input.score >= 100 || input.wpm >= 35) {
      rpDelta = Math.min(12, Math.max(2, Math.round(3 + input.difficulty * 1.4)));
    }
  }

  return { xpGained, masteryXpGained, coinsGained, rpDelta };
}

export interface AntiCheatInput {
  gameType: GameType;
  difficulty: DifficultyLevel;
  score: number;
  wpm: number;
  accuracy: number;
  elapsedMs: number;
  charCount?: number;
  keystrokeStdDev?: number;
}

export function validateRunAntiCheat(input: AntiCheatInput): {
  valid: boolean;
  reason?: string;
} {
  if (input.elapsedMs > 0 && input.elapsedMs < 1500) {
    return { valid: false, reason: "Thời gian hoàn thành quá ngắn bất thường." };
  }
  if (input.accuracy < 0 || input.accuracy > 100) {
    return { valid: false, reason: "Giá trị độ chính xác không hợp lệ." };
  }
  if (input.gameType === "typeforge") {
    if (input.wpm > 225) {
      return { valid: false, reason: "Tốc độ WPM vượt ngưỡng người dùng thực tế (225 WPM)." };
    }
    if (
      typeof input.keystrokeStdDev === "number" &&
      (input.charCount || 0) >= 60 &&
      input.keystrokeStdDev < 3 &&
      input.wpm > 90
    ) {
      return { valid: false, reason: "Phát hiện nhịp gõ máy móc/tự động." };
    }
  }
  if (input.score < 0 || input.score > 250_000) {
    return { valid: false, reason: "Điểm số vượt giới hạn cho phép." };
  }
  return { valid: true };
}
