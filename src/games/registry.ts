import type { DifficultyLevel, GameType } from "@/types/game";

export interface GameModeSpec {
  id: string;
  label: string;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  supportsSolo: boolean;
  supportsMultiplayer: boolean;
}

export interface DifficultySpec {
  level: DifficultyLevel;
  name: string;
  multiplier: number;
  summary: string;
  color: string;
}

export interface GameRegistryEntry {
  id: GameType;
  name: string;
  tagline: string;
  description: string;
  accent: string;
  glowClass: string;
  badgeClass: string;
  gradientClass: string;
  skillFocus: string;
  modes: GameModeSpec[];
  difficultyNotes: Record<DifficultyLevel, string>;
}

export const DIFFICULTY_SPECS: DifficultySpec[] = [
  { level: 1, name: "Novice", multiplier: 1.0, summary: "Clean warmup pace", color: "#34d399" },
  { level: 2, name: "Striker", multiplier: 1.3, summary: "Balanced challenge", color: "#22d3ee" },
  { level: 3, name: "Master", multiplier: 1.7, summary: "Fast & precise", color: "#a78bfa" },
  { level: 4, name: "Nightmare", multiplier: 2.2, summary: "Hard constraints", color: "#fbbf24" },
  { level: 5, name: "Mythic", multiplier: 3.0, summary: "Peak esports speed", color: "#fb7185" },
];

export const GAME_REGISTRY: Record<GameType, GameRegistryEntry> = {
  typeforge: {
    id: "typeforge",
    name: "TYPEFORGE",
    tagline: "Speed Typing & Boss Raid",
    description:
      "Race rivals on identical English prompts, launch Word Bombs on high combos, or team up to defeat Raid Bosses for massive XP.",
    accent: "#22d3ee",
    glowClass: "avh-glow-cyan",
    badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-400/35",
    gradientClass: "from-cyan-500/20 via-sky-500/5 to-transparent",
    skillFocus: "Typing Speed • Accuracy • Code",
    modes: [
      {
        id: "race",
        label: "Sprint Race",
        description: "Fastest clean finisher wins the track.",
        minPlayers: 1,
        maxPlayers: 8,
        supportsSolo: true,
        supportsMultiplayer: true,
      },
      {
        id: "battle",
        label: "Survival Battle",
        description: "Build combos to fire Word Bombs at rivals.",
        minPlayers: 2,
        maxPlayers: 8,
        supportsSolo: false,
        supportsMultiplayer: true,
      },
      {
        id: "boss",
        label: "Boss Raid",
        description: "Deal Crit damage with combos to slay waves of bosses.",
        minPlayers: 1,
        maxPlayers: 4,
        supportsSolo: true,
        supportsMultiplayer: true,
      },
    ],
    difficultyNotes: {
      1: "Common short English words",
      2: "Everyday phrases & crisp idioms",
      3: "Full sentences with punctuation",
      4: "Technical prose, numbers & symbols",
      5: "Code snippets & rapid pressure",
    },
  },
  word_bomb: {
    id: "word_bomb",
    name: "WORD BOMB",
    tagline: "English Syllable Survival",
    description:
      "Type a valid English word containing the glowing syllable before the fuse blows. Long words send curses to shrink rival timers.",
    accent: "#fb7185",
    glowClass: "avh-glow-rose",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-400/35",
    gradientClass: "from-rose-500/20 via-orange-500/5 to-transparent",
    skillFocus: "Vocabulary • Clutch Pressure",
    modes: [
      {
        id: "elimination",
        label: "Bomb Elimination",
        description: "Pass the ticking fuse until one survivor remains.",
        minPlayers: 2,
        maxPlayers: 8,
        supportsSolo: false,
        supportsMultiplayer: true,
      },
      {
        id: "endless",
        label: "Alphabet Grind",
        description: "Light up A–Z letters to restore hearts and stack multipliers.",
        minPlayers: 1,
        maxPlayers: 1,
        supportsSolo: true,
        supportsMultiplayer: false,
      },
    ],
    difficultyNotes: {
      1: "Easy 2-letter clusters • 12s fuse",
      2: "Common 3-letter clusters • 10s fuse",
      3: "Tougher clusters • 8.5s fuse",
      4: "Rare clusters • min 5 letters • 6.5s",
      5: "Mythic speed • shrinking fuse from 5s",
    },
  },
  cipher_race: {
    id: "cipher_race",
    name: "CIPHER RACE",
    tagline: "Competitive Wordle Sprint",
    description:
      "Crack hidden English words side by side. Watch rivals' live color grids fill in real time without revealing their letters.",
    accent: "#fbbf24",
    glowClass: "avh-glow-amber",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-400/35",
    gradientClass: "from-amber-500/20 via-yellow-500/5 to-transparent",
    skillFocus: "Deduction • Word Structure",
    modes: [
      {
        id: "sprint",
        label: "3-Round Sprint",
        description: "Race across 3 shared secret words for highest total score.",
        minPlayers: 1,
        maxPlayers: 8,
        supportsSolo: true,
        supportsMultiplayer: true,
      },
      {
        id: "streak",
        label: "Endless Streak",
        description: "Chain solved words to multiply XP & Coins.",
        minPlayers: 1,
        maxPlayers: 1,
        supportsSolo: true,
        supportsMultiplayer: false,
      },
    ],
    difficultyNotes: {
      1: "4-letter secret words • 6 tries",
      2: "5-letter secret words • 6 tries",
      3: "6-letter secret words • 6 tries",
      4: "6-letter Hard Mode (locked hints)",
      5: "7-letter words • 45s per round",
    },
  },
  neural_rush: {
    id: "neural_rush",
    name: "NEURAL RUSH",
    tagline: "Reflex & Cognitive Arena",
    description:
      "Survive rapid-fire waves of Stroop Color Traps, Memory Matrices, Speed Math, and Arrow Reflex challenges. Outlast the lobby.",
    accent: "#a78bfa",
    glowClass: "avh-glow-violet",
    badgeClass: "bg-purple-500/15 text-purple-300 border-purple-400/35",
    gradientClass: "from-purple-500/20 via-indigo-500/5 to-transparent",
    skillFocus: "Reaction (ms) • Memory • Logic",
    modes: [
      {
        id: "knockout",
        label: "Knockout Arena",
        description: "60-second blitz across shared waves — highest HP & score wins.",
        minPlayers: 2,
        maxPlayers: 8,
        supportsSolo: false,
        supportsMultiplayer: true,
      },
      {
        id: "tower",
        label: "Brain Tower",
        description: "Climb endless escalating waves and track your average ms.",
        minPlayers: 1,
        maxPlayers: 1,
        supportsSolo: true,
        supportsMultiplayer: false,
      },
    ],
    difficultyNotes: {
      1: "3x3 matrix • generous 4.0s timer",
      2: "3x3 matrix • balanced 3.2s timer",
      3: "4x4 matrix • crisp 2.6s timer",
      4: "4x4 + Reverse Stroop traps • 2.1s",
      5: "5x5 matrix • Mythic 1.6s overdrive",
    },
  },
};

export const GAME_LIST: GameRegistryEntry[] = [
  GAME_REGISTRY.typeforge,
  GAME_REGISTRY.word_bomb,
  GAME_REGISTRY.cipher_race,
  GAME_REGISTRY.neural_rush,
];

export function isValidGameType(v: string): v is GameType {
  return (
    v === "typeforge" ||
    v === "word_bomb" ||
    v === "cipher_race" ||
    v === "neural_rush"
  );
}

export function getDefaultMode(gameType: GameType, multiplayer: boolean): string {
  const entry = GAME_REGISTRY[gameType];
  const valid = entry.modes.find((m) =>
    multiplayer ? m.supportsMultiplayer : m.supportsSolo
  );
  return valid ? valid.id : entry.modes[0].id;
}

/** Deterministic PRNG for fair shared seeds across all players */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
