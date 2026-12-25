import type { ShopItem } from "@/types/game";

export interface AvatarMeta {
  id: string;
  label: string;
  emoji: string;
  defaultColor: string;
  isPremium?: boolean;
  cost?: number;
  rarity: "common" | "rare" | "epic" | "mythic";
}

export const AVATAR_CATALOG: AvatarMeta[] = [
  // 16 Free Starter Avatars
  { id: "cyber-fox", label: "Cyber Fox", emoji: "🦊", defaultColor: "#fb923c", rarity: "common" },
  { id: "neon-dragon", label: "Neon Dragon", emoji: "🐉", defaultColor: "#22d3ee", rarity: "common" },
  { id: "mecha-owl", label: "Mecha Owl", emoji: "🦉", defaultColor: "#a78bfa", rarity: "common" },
  { id: "void-wolf", label: "Void Wolf", emoji: "🐺", defaultColor: "#60a5fa", rarity: "common" },
  { id: "pixel-ghost", label: "Pixel Ghost", emoji: "👻", defaultColor: "#e2e8f0", rarity: "common" },
  { id: "volt-cat", label: "Volt Cat", emoji: "🐱", defaultColor: "#fbbf24", rarity: "common" },
  { id: "astro-ape", label: "Astro Ape", emoji: "🦍", defaultColor: "#34d399", rarity: "common" },
  { id: "blade-hawk", label: "Blade Hawk", emoji: "🦅", defaultColor: "#38bdf8", rarity: "common" },
  { id: "glitch-frog", label: "Glitch Frog", emoji: "🐸", defaultColor: "#4ade80", rarity: "common" },
  { id: "turbo-panda", label: "Turbo Panda", emoji: "🐼", defaultColor: "#f8fafc", rarity: "common" },
  { id: "nova-tiger", label: "Nova Tiger", emoji: "🐯", defaultColor: "#f59e0b", rarity: "common" },
  { id: "plasma-shark", label: "Plasma Shark", emoji: "🦈", defaultColor: "#06b6d4", rarity: "common" },
  { id: "echo-bat", label: "Echo Bat", emoji: "🦇", defaultColor: "#c084fc", rarity: "common" },
  { id: "frost-bear", label: "Frost Bear", emoji: "🐻‍❄️", defaultColor: "#bae6fd", rarity: "common" },
  { id: "crimson-oni", label: "Crimson Oni", emoji: "👹", defaultColor: "#fb7185", rarity: "common" },
  { id: "quantum-bot", label: "Quantum Bot", emoji: "🤖", defaultColor: "#2dd4bf", rarity: "common" },
  // 6 Unlockable Premium Avatars
  { id: "solar-phoenix", label: "Solar Phoenix", emoji: "🔥", defaultColor: "#f97316", isPremium: true, cost: 350, rarity: "rare" },
  { id: "star-unicorn", label: "Star Unicorn", emoji: "🦄", defaultColor: "#e879f9", isPremium: true, cost: 450, rarity: "rare" },
  { id: "abyss-kraken", label: "Abyss Kraken", emoji: "🐙", defaultColor: "#8b5cf6", isPremium: true, cost: 600, rarity: "epic" },
  { id: "cyber-crown", label: "Apex Crown", emoji: "👑", defaultColor: "#facc15", isPremium: true, cost: 750, rarity: "epic" },
  { id: "black-hole", label: "Singularity", emoji: "🌀", defaultColor: "#38bdf8", isPremium: true, cost: 900, rarity: "mythic" },
  { id: "titan-skull", label: "Neon Reaper", emoji: "💀", defaultColor: "#fb7185", isPremium: true, cost: 950, rarity: "mythic" },
];

export const ACCENT_COLORS = [
  "#22d3ee",
  "#a78bfa",
  "#34d399",
  "#fbbf24",
  "#fb7185",
  "#60a5fa",
  "#fb923c",
  "#e879f9",
];

export const SHOP_ITEMS: ShopItem[] = [
  // Frames
  {
    id: "frame-default",
    category: "frame",
    name: "Carbon Ring",
    description: "Standard issued esports border.",
    cost: 0,
    rarity: "common",
    isDefault: true,
    previewValue: "avh-frame-default",
  },
  {
    id: "frame-cyan-pulse",
    category: "frame",
    name: "Cyan Pulse",
    description: "Animated neon cyan energy ring.",
    cost: 220,
    rarity: "rare",
    previewValue: "avh-frame-cyan-pulse",
  },
  {
    id: "frame-solar-gold",
    category: "frame",
    name: "Solar Gold",
    description: "Radiant gilded border for champions.",
    cost: 420,
    rarity: "rare",
    previewValue: "avh-frame-solar-gold",
  },
  {
    id: "frame-void-amethyst",
    category: "frame",
    name: "Void Amethyst",
    description: "Deep violet aura forged in the rift.",
    cost: 600,
    rarity: "epic",
    previewValue: "avh-frame-void-amethyst",
  },
  {
    id: "frame-cyber-glitch",
    category: "frame",
    name: "Cyber Glitch",
    description: "Dual-chromatic shifting glitch frame.",
    cost: 850,
    rarity: "epic",
    previewValue: "avh-frame-cyber-glitch",
  },
  {
    id: "frame-challenger-flame",
    category: "frame",
    name: "Challenger Flame",
    description: "Blazing animated crown border.",
    cost: 1200,
    rarity: "mythic",
    previewValue: "avh-frame-challenger-flame",
  },

  // Titles
  {
    id: "title-rookie",
    category: "title",
    name: "Rookie",
    description: "Fresh contender entering the arena.",
    cost: 0,
    rarity: "common",
    isDefault: true,
    previewValue: "Rookie",
  },
  {
    id: "title-key-crusher",
    category: "title",
    name: "Key Crusher",
    description: "Forged in endless TypeForge sprints.",
    cost: 180,
    rarity: "common",
    previewValue: "Key Crusher",
  },
  {
    id: "title-vocab-wizard",
    category: "title",
    name: "Vocab Wizard",
    description: "Knows the word before the fuse burns.",
    cost: 280,
    rarity: "rare",
    previewValue: "Vocab Wizard",
  },
  {
    id: "title-cipher-hunter",
    category: "title",
    name: "Cipher Hunter",
    description: "Solves secrets in half the guesses.",
    cost: 320,
    rarity: "rare",
    previewValue: "Cipher Hunter",
  },
  {
    id: "title-neural-apex",
    category: "title",
    name: "Neural Apex",
    description: "Zero hesitation under reverse traps.",
    cost: 360,
    rarity: "rare",
    previewValue: "Neural Apex",
  },
  {
    id: "title-speed-demon",
    category: "title",
    name: "Speed Demon",
    description: "Leaves glowing afterimages on track.",
    cost: 550,
    rarity: "epic",
    previewValue: "Speed Demon",
  },
  {
    id: "title-boss-slayer",
    category: "title",
    name: "Boss Slayer",
    description: "Crushes Raid Bosses with pure combos.",
    cost: 650,
    rarity: "epic",
    previewValue: "Boss Slayer",
  },
  {
    id: "title-untouchable",
    category: "title",
    name: "Untouchable",
    description: "Wins elimination rounds without a scratch.",
    cost: 800,
    rarity: "epic",
    previewValue: "Untouchable",
  },
  {
    id: "title-avh-legend",
    category: "title",
    name: "AVH Legend",
    description: "Iconic master across all four arenas.",
    cost: 1100,
    rarity: "mythic",
    previewValue: "AVH Legend",
  },
  {
    id: "title-grandmaster",
    category: "title",
    name: "Grandmaster",
    description: "Reserved for the sharpest minds.",
    cost: 1500,
    rarity: "mythic",
    previewValue: "Grandmaster",
  },

  // Sound Packs (Web Audio API procedural switches)
  {
    id: "sfx-thock",
    category: "sound",
    name: "Creamy Thock",
    description: "Deep lubricated mechanical switch sound.",
    cost: 0,
    rarity: "common",
    isDefault: true,
    previewValue: "sfx-thock",
  },
  {
    id: "sfx-blue",
    category: "sound",
    name: "Clicky Blue",
    description: "Crisp high-tactile double-snap click.",
    cost: 240,
    rarity: "rare",
    previewValue: "sfx-blue",
  },
  {
    id: "sfx-arcade",
    category: "sound",
    name: "Retro Arcade",
    description: "8-bit chiptune pulse feedback.",
    cost: 380,
    rarity: "epic",
    previewValue: "sfx-arcade",
  },
  {
    id: "sfx-cyber",
    category: "sound",
    name: "Cyber Synth",
    description: "Harmonic sci-fi laser keystrokes.",
    cost: 520,
    rarity: "mythic",
    previewValue: "sfx-cyber",
  },

  // Premium Avatars mapped into Shop
  ...AVATAR_CATALOG.filter((a) => a.isPremium).map(
    (a): ShopItem => ({
      id: `avatar-${a.id}`,
      category: "avatar",
      name: a.label,
      description: `Unlock the ${a.label} (${a.emoji}) emblem.`,
      cost: a.cost || 400,
      rarity: a.rarity,
      previewValue: a.id,
    })
  ),

  // PvE Upgrades (Solo & Co-op Boss Raid ONLY — Ranked stays 100% fair!)
  {
    id: "pve-plasma-keys",
    category: "pve",
    name: "Plasma Switches",
    description: "Increases damage dealt to Bosses & PvE Crit power (+12% / Lv).",
    cost: 200,
    rarity: "rare",
    maxLevel: 5,
    upgradeCosts: [200, 350, 550, 850, 1300],
    statLabel: "+12% PvE Boss DMG / Lv",
  },
  {
    id: "pve-coin-magnet",
    category: "pve",
    name: "Booster Core",
    description: "Multiplies AVH Coins & XP earned in Solo and Co-op Boss (+10% / Lv).",
    cost: 250,
    rarity: "epic",
    maxLevel: 5,
    upgradeCosts: [250, 420, 680, 1000, 1500],
    statLabel: "+10% PvE Coins & XP / Lv",
  },
  {
    id: "pve-aegis-core",
    category: "pve",
    name: "Aegis Shield",
    description: "Grants bonus max HP / extra survival buffer in Solo runs (+15 HP / Lv).",
    cost: 180,
    rarity: "rare",
    maxLevel: 5,
    upgradeCosts: [180, 320, 520, 780, 1200],
    statLabel: "+15 Solo Max HP / Lv",
  },
];

export function getShopItem(itemId: string): ShopItem | undefined {
  return SHOP_ITEMS.find((i) => i.id === itemId);
}

export function getAvatarMeta(avatarId: string): AvatarMeta {
  return AVATAR_CATALOG.find((a) => a.id === avatarId) || AVATAR_CATALOG[0];
}

export function getTitleLabel(titleId: string): string {
  const item = SHOP_ITEMS.find((i) => i.id === titleId && i.category === "title");
  return item?.previewValue || "Rookie";
}

export function getFrameClass(frameId: string): string {
  const item = SHOP_ITEMS.find((i) => i.id === frameId && i.category === "frame");
  return item?.previewValue || "avh-frame-default";
}

export function computePveBonuses(
  inventory: { itemId: string; upgradeLevel: number }[]
) {
  const byId = new Map(inventory.map((i) => [i.itemId, i.upgradeLevel]));
  const plasmaLv = byId.get("pve-plasma-keys") || 0;
  const magnetLv = byId.get("pve-coin-magnet") || 0;
  const aegisLv = byId.get("pve-aegis-core") || 0;
  return {
    bossDmgMultiplier: 1 + plasmaLv * 0.12,
    rewardMultiplier: 1 + magnetLv * 0.1,
    extraHp: aegisLv * 15,
  };
}
