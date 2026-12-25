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
  // 16 Avatar miễn phí
  { id: "cyber-fox", label: "Cáo Cyber", emoji: "🦊", defaultColor: "#fb923c", rarity: "common" },
  { id: "neon-dragon", label: "Rồng Neon", emoji: "🐉", defaultColor: "#22d3ee", rarity: "common" },
  { id: "mecha-owl", label: "Cú Máy", emoji: "🦉", defaultColor: "#a78bfa", rarity: "common" },
  { id: "void-wolf", label: "Sói Bóng Đêm", emoji: "🐺", defaultColor: "#60a5fa", rarity: "common" },
  { id: "pixel-ghost", label: "Bóng Ma Pixel", emoji: "👻", defaultColor: "#e2e8f0", rarity: "common" },
  { id: "volt-cat", label: "Mèo Tia Chớp", emoji: "🐱", defaultColor: "#fbbf24", rarity: "common" },
  { id: "astro-ape", label: "Khỉ Vũ Trụ", emoji: "🦍", defaultColor: "#34d399", rarity: "common" },
  { id: "blade-hawk", label: "Ưng Kiếm", emoji: "🦅", defaultColor: "#38bdf8", rarity: "common" },
  { id: "glitch-frog", label: "Ếch Glitch", emoji: "🐸", defaultColor: "#4ade80", rarity: "common" },
  { id: "turbo-panda", label: "Gấu Trúc Turbo", emoji: "🐼", defaultColor: "#f8fafc", rarity: "common" },
  { id: "nova-tiger", label: "Hổ Siêu Tân Tinh", emoji: "🐯", defaultColor: "#f59e0b", rarity: "common" },
  { id: "plasma-shark", label: "Cá Mập Plasma", emoji: "🦈", defaultColor: "#06b6d4", rarity: "common" },
  { id: "echo-bat", label: "Dơi Siêu Âm", emoji: "🦇", defaultColor: "#c084fc", rarity: "common" },
  { id: "frost-bear", label: "Gấu Băng", emoji: "🐻‍❄️", defaultColor: "#bae6fd", rarity: "common" },
  { id: "crimson-oni", label: "Oni Đỏ", emoji: "👹", defaultColor: "#fb7185", rarity: "common" },
  { id: "quantum-bot", label: "Robot Lượng Tử", emoji: "🤖", defaultColor: "#2dd4bf", rarity: "common" },
  // 6 Avatar cao cấp mở khóa bằng Xu
  { id: "solar-phoenix", label: "Phượng Hoàng Lửa", emoji: "🔥", defaultColor: "#f97316", isPremium: true, cost: 350, rarity: "rare" },
  { id: "star-unicorn", label: "Kỳ Lân Sao", emoji: "🦄", defaultColor: "#e879f9", isPremium: true, cost: 450, rarity: "rare" },
  { id: "abyss-kraken", label: "Kraken Vực Thẳm", emoji: "🐙", defaultColor: "#8b5cf6", isPremium: true, cost: 600, rarity: "epic" },
  { id: "cyber-crown", label: "Vương Miện Apex", emoji: "👑", defaultColor: "#facc15", isPremium: true, cost: 750, rarity: "epic" },
  { id: "black-hole", label: "Hố Đen", emoji: "🌀", defaultColor: "#38bdf8", isPremium: true, cost: 900, rarity: "mythic" },
  { id: "titan-skull", label: "Tử Thần Neon", emoji: "💀", defaultColor: "#fb7185", isPremium: true, cost: 950, rarity: "mythic" },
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
  // Khung Avatar
  {
    id: "frame-default",
    category: "frame",
    name: "Viền Carbon",
    description: "Khung avatar mặc định dành cho mọi tuyển thủ.",
    cost: 0,
    rarity: "common",
    isDefault: true,
    previewValue: "avh-frame-default",
  },
  {
    id: "frame-cyan-pulse",
    category: "frame",
    name: "Xung Điện Cyan",
    description: "Khung năng lượng xanh neon phát sáng nhịp nhàng.",
    cost: 220,
    rarity: "rare",
    previewValue: "avh-frame-cyan-pulse",
  },
  {
    id: "frame-solar-gold",
    category: "frame",
    name: "Hoàng Kim Mặt Trời",
    description: "Khung mạ vàng rực rỡ dành cho nhà vô địch.",
    cost: 420,
    rarity: "rare",
    previewValue: "avh-frame-solar-gold",
  },
  {
    id: "frame-void-amethyst",
    category: "frame",
    name: "Tím Hư Không",
    description: "Hào quang thạch anh tím bí ẩn từ đấu trường sâu.",
    cost: 600,
    rarity: "epic",
    previewValue: "avh-frame-void-amethyst",
  },
  {
    id: "frame-cyber-glitch",
    category: "frame",
    name: "Cyber Glitch",
    description: "Hiệu ứng nhiễu sóng hai màu xanh – hồng cực ngầu.",
    cost: 850,
    rarity: "epic",
    previewValue: "avh-frame-cyber-glitch",
  },
  {
    id: "frame-challenger-flame",
    category: "frame",
    name: "Ngọn Lửa Thách Đấu",
    description: "Khung lửa rực cháy biểu tượng của bậc cao nhất.",
    cost: 1200,
    rarity: "mythic",
    previewValue: "avh-frame-challenger-flame",
  },

  // Danh hiệu
  {
    id: "title-rookie",
    category: "title",
    name: "Rookie",
    description: "Tân binh mới bước vào đấu trường AVH-GAME.",
    cost: 0,
    rarity: "common",
    isDefault: true,
    previewValue: "Rookie",
  },
  {
    id: "title-key-crusher",
    category: "title",
    name: "Key Crusher",
    description: "Tôi luyện qua hàng trăm đường đua TypeForge.",
    cost: 180,
    rarity: "common",
    previewValue: "Key Crusher",
  },
  {
    id: "title-vocab-wizard",
    category: "title",
    name: "Vocab Wizard",
    description: "Phù thủy từ vựng, bách phát bách trúng Anh–Việt.",
    cost: 280,
    rarity: "rare",
    previewValue: "Vocab Wizard",
  },
  {
    id: "title-cipher-hunter",
    category: "title",
    name: "Cipher Hunter",
    description: "Phá giải mật mã nhanh chỉ trong vài lượt đoán.",
    cost: 320,
    rarity: "rare",
    previewValue: "Cipher Hunter",
  },
  {
    id: "title-neural-apex",
    category: "title",
    name: "Neural Apex",
    description: "Đỉnh cao phản xạ, không chùn tay trước bẫy đảo ngược.",
    cost: 360,
    rarity: "rare",
    previewValue: "Neural Apex",
  },
  {
    id: "title-speed-demon",
    category: "title",
    name: "Speed Demon",
    description: "Tốc độ ác quỷ, để lại dư ảnh trên đường đua.",
    cost: 550,
    rarity: "epic",
    previewValue: "Speed Demon",
  },
  {
    id: "title-boss-slayer",
    category: "title",
    name: "Boss Slayer",
    description: "Kẻ săn Boss khét tiếng với chuỗi chí mạng liên hoàn.",
    cost: 650,
    rarity: "epic",
    previewValue: "Boss Slayer",
  },
  {
    id: "title-untouchable",
    category: "title",
    name: "Untouchable",
    description: "Bất khả xâm phạm trong các trận sinh tồn loại trực tiếp.",
    cost: 800,
    rarity: "epic",
    previewValue: "Untouchable",
  },
  {
    id: "title-avh-legend",
    category: "title",
    name: "AVH Legend",
    description: "Huyền thoại thống trị khắp cả 6 đấu trường.",
    cost: 1100,
    rarity: "mythic",
    previewValue: "AVH Legend",
  },
  {
    id: "title-grandmaster",
    category: "title",
    name: "Grandmaster",
    description: "Danh hiệu tối thượng dành cho bộ óc sắc bén nhất.",
    cost: 1500,
    rarity: "mythic",
    previewValue: "Grandmaster",
  },

  // Âm thanh phím cơ giả lập (Web Audio API)
  {
    id: "sfx-thock",
    category: "sound",
    name: "Phím Thock Êm Tai",
    description: "Âm bàn phím cơ trầm ấm, gõ cực kỳ dễ chịu.",
    cost: 0,
    rarity: "common",
    isDefault: true,
    previewValue: "sfx-thock",
  },
  {
    id: "sfx-blue",
    category: "sound",
    name: "Blue Switch Lách Cách",
    description: "Tiếng bấm giòn tan sắc nét đậm chất cơ khí.",
    cost: 240,
    rarity: "rare",
    previewValue: "sfx-blue",
  },
  {
    id: "sfx-arcade",
    category: "sound",
    name: "Arcade 8-Bit",
    description: "Hiệu ứng âm thanh điện tử thùng cổ điển vui nhộn.",
    cost: 380,
    rarity: "epic",
    previewValue: "sfx-arcade",
  },
  {
    id: "sfx-cyber",
    category: "sound",
    name: "Cyber Synth",
    description: "Âm thanh tia laser viễn tưởng tương lai.",
    cost: 520,
    rarity: "mythic",
    previewValue: "sfx-cyber",
  },

  // Avatar cao cấp
  ...AVATAR_CATALOG.filter((a) => a.isPremium).map(
    (a): ShopItem => ({
      id: `avatar-${a.id}`,
      category: "avatar",
      name: a.label,
      description: `Mở khóa biểu tượng ${a.label} (${a.emoji}).`,
      cost: a.cost || 400,
      rarity: a.rarity,
      previewValue: a.id,
    })
  ),

  // Trang bị PvE (Chỉ áp dụng trong Solo & Co-op Boss Raid)
  {
    id: "pve-plasma-keys",
    category: "pve",
    name: "Switch Plasma",
    description: "Tăng sát thương đánh Boss & sức mạnh chí mạng (+12% / cấp).",
    cost: 200,
    rarity: "rare",
    maxLevel: 5,
    upgradeCosts: [200, 350, 550, 850, 1300],
    statLabel: "+12% Sát thương Boss / cấp",
  },
  {
    id: "pve-coin-magnet",
    category: "pve",
    name: "Lõi Nhân Thưởng",
    description: "Nhân thêm Xu AVH & XP nhận được ở Solo / Boss Raid (+10% / cấp).",
    cost: 250,
    rarity: "epic",
    maxLevel: 5,
    upgradeCosts: [250, 420, 680, 1000, 1500],
    statLabel: "+10% Xu & XP PvE / cấp",
  },
  {
    id: "pve-aegis-core",
    category: "pve",
    name: "Khiên Aegis",
    description: "Tăng máu tối đa / thêm lượt chịu lỗi khi chơi Solo (+15 HP / cấp).",
    cost: 180,
    rarity: "rare",
    maxLevel: 5,
    upgradeCosts: [180, 320, 520, 780, 1200],
    statLabel: "+15 HP tối đa Solo / cấp",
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
