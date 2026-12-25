export type GameType =
  | "territory_clash"
  | "word_tug"
  | "flash_vocab"
  | "word_match"
  | "typeforge"
  | "word_bomb"
  | "cipher_race"
  | "neural_rush";

export type DifficultyLevel = 1 | 2 | 3 | 4 | 5;

export interface VocabItem {
  en: string;
  ipa: string;
  pos: string;
  vi: string;
  exampleEn: string;
  exampleVi: string;
  level: DifficultyLevel;
}

export type RankTier =
  | "Bronze"
  | "Silver"
  | "Gold"
  | "Platinum"
  | "Diamond"
  | "Master"
  | "Challenger";

export interface RankInfo {
  tier: RankTier;
  division: "III" | "II" | "I" | "";
  label: string;
  color: string;
  bgClass: string;
  rp: number;
  minRp: number;
  nextRp: number | null;
}

export interface GameStat {
  gameType: GameType;
  masteryLevel: number;
  masteryXp: number;
  masteryXpNeeded: number;
  rankPoints: number;
  rank: RankInfo;
  bestScore: number;
  bestAccuracy: number;
  gamesPlayed: number;
  gamesWon: number;
  bestStreak: number;
}

export interface InventoryItem {
  itemId: string;
  upgradeLevel: number;
  acquiredAt: string;
}

export interface DailyQuest {
  questId: string;
  questDate: string;
  title: string;
  description: string;
  gameType: GameType | "any";
  progress: number;
  target: number;
  rewardCoins: number;
  rewardXp: number;
  claimed: boolean;
}

export interface PlayerProfile {
  id: string;
  username: string | null;
  isGuest: boolean;
  displayName: string;
  avatarId: string;
  accentColor: string;
  frameId: string;
  titleId: string;
  soundPack: string;
  level: number;
  xp: number;
  xpNeeded: number;
  coins: number;
  globalRp: number;
  globalRank: RankInfo;
  gamesPlayed: number;
  gamesWon: number;
  winStreak: number;
  bestWinStreak: number;
  createdAt: string;
  lastSeenAt: string;
  stats: Record<GameType, GameStat>;
  inventory: InventoryItem[];
  quests: DailyQuest[];
  pveBonuses: {
    bossDmgMultiplier: number;
    rewardMultiplier: number;
    extraHp: number;
  };
}

export type ShopCategory = "frame" | "title" | "sound" | "avatar" | "pve";

export interface ShopItem {
  id: string;
  category: ShopCategory;
  name: string;
  description: string;
  cost: number;
  rarity: "common" | "rare" | "epic" | "mythic";
  isDefault?: boolean;
  previewValue?: string;
  maxLevel?: number;
  upgradeCosts?: number[];
  statLabel?: string;
}

export type RoomStatus = "waiting" | "countdown" | "playing" | "finished";

export interface RoomSummary {
  id: string;
  code: string;
  name: string;
  gameType: GameType;
  mode: string;
  difficulty: DifficultyLevel;
  isPublic: boolean;
  maxPlayers: number;
  playerCount: number;
  hostPlayerId: string;
  hostName: string;
  status: RoomStatus;
  createdAt: string;
}

export interface RoomPlayerView {
  playerId: string;
  displayName: string;
  avatarId: string;
  accentColor: string;
  frameId: string;
  titleId: string;
  level: number;
  isGuest: boolean;
  rank: RankInfo;
  seatIndex: number;
  isReady: boolean;
  isAlive: boolean;
  progressPct: number;
  score: number;
  wpm: number;
  accuracy: number;
  hp: number;
  combo: number;
  damageDealt: number;
  meta: Record<string, unknown>;
  finishedAt: string | null;
  placement: number | null;
}

export interface RoomChatMessage {
  id: string;
  playerId: string;
  displayName: string;
  message: string;
  createdAt: string;
}

export interface RewardBreakdown {
  xpGained: number;
  masteryXpGained: number;
  coinsGained: number;
  rpDelta: number;
  newLevel: number;
  leveledUp: boolean;
  newCoins: number;
  newRp: number;
  newRank: RankInfo;
  flagged?: boolean;
  flagReason?: string;
}

export interface RoomDetail {
  id: string;
  code: string;
  name: string;
  gameType: GameType;
  mode: string;
  difficulty: DifficultyLevel;
  isPublic: boolean;
  maxPlayers: number;
  hostPlayerId: string;
  status: RoomStatus;
  roundSeed: number;
  config: Record<string, unknown>;
  state: Record<string, unknown>;
  countdownEndsAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  serverNow: string;
  players: RoomPlayerView[];
  chat: RoomChatMessage[];
  rewardsByPlayer?: Record<string, RewardBreakdown>;
}

export interface MatchResultView {
  id: string;
  roomCode: string | null;
  gameType: GameType;
  mode: string;
  difficulty: DifficultyLevel;
  isMultiplayer: boolean;
  placement: number;
  totalPlayers: number;
  score: number;
  wpm: number;
  accuracy: number;
  xpGained: number;
  coinsGained: number;
  rpDelta: number;
  flagged: boolean;
  createdAt: string;
}

export interface LeaderboardEntry {
  rankPosition: number;
  playerId: string;
  displayName: string;
  username: string | null;
  avatarId: string;
  accentColor: string;
  frameId: string;
  titleId: string;
  level: number;
  rankPoints: number;
  rank: RankInfo;
  bestScore: number;
  bestAccuracy: number;
  gamesPlayed: number;
  gamesWon: number;
}
