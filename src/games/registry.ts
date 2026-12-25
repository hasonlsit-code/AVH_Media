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
  howToPlay: string;
  easyRecommended?: boolean;
  coopHighlight?: boolean;
  accent: string;
  glowClass: string;
  badgeClass: string;
  gradientClass: string;
  skillFocus: string;
  modes: GameModeSpec[];
  difficultyNotes: Record<DifficultyLevel, string>;
}

export const DIFFICULTY_SPECS: DifficultySpec[] = [
  { level: 1, name: "Tập Sự", multiplier: 1.0, summary: "Dễ nhất, làm quen nhanh", color: "#34d399" },
  { level: 2, name: "Chiến Binh", multiplier: 1.3, summary: "Vừa sức, cân bằng", color: "#22d3ee" },
  { level: 3, name: "Cao Thủ", multiplier: 1.7, summary: "Nhanh & nhiều bẫy hơn", color: "#a78bfa" },
  { level: 4, name: "Ác Mộng", multiplier: 2.2, summary: "Thử thách khó, thưởng cao", color: "#fbbf24" },
  { level: 5, name: "Huyền Thoại", multiplier: 3.0, summary: "Đỉnh cao tốc độ & từ khó", color: "#fb7185" },
];

export const GAME_REGISTRY: Record<GameType, GameRegistryEntry> = {
  territory_clash: {
    id: "territory_clash",
    name: "TERRITORY CLASH",
    tagline: "Tranh Lãnh Thổ 5×5 (Cùng Thao Tác)",
    description:
      "Cả phòng cùng bấm trực tiếp lên 1 bàn cờ 5×5 chung! Chọn đúng nghĩa Tiếng Việt để chiếm ô, giành ô Vương Miện x2 điểm, nối 5 ô BINGO +250 điểm và chặn đường đối thủ!",
    howToPlay:
      "Không cần chờ lượt! Bấm ô Tiếng Anh bất kỳ → chọn đúng nghĩa Tiếng Việt (phím 1–4) để cắm cờ chiếm đất. Từ Cấp 3 trở lên được cướp ô đối thủ!",
    easyRecommended: true,
    coopHighlight: true,
    accent: "#c084fc",
    glowClass: "avh-glow-violet",
    badgeClass: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-400/40",
    gradientClass: "from-fuchsia-500/20 via-purple-500/5 to-transparent",
    skillFocus: "Cùng Thao Tác • Chiến Thuật • Siêu Dễ",
    modes: [
      {
        id: "clash",
        label: "Chiếm Đất 5×5",
        description: "Cả phòng cùng tranh 25 ô đất trên 1 bàn cờ trực tiếp (Solo đấu Bot AI).",
        minPlayers: 1,
        maxPlayers: 8,
        supportsSolo: true,
        supportsMultiplayer: true,
      },
    ],
    difficultyNotes: {
      1: "Từ vựng dễ • Không cướp ô • Bot chậm",
      2: "Giao tiếp & công việc • Không cướp ô",
      3: "Thành ngữ • BẬT CƯỚP Ô ĐỐI THỦ!",
      4: "IELTS & Tech • Cướp ô liên hoàn",
      5: "Từ học thuật • Bot siêu nhanh & cướp ô",
    },
  },
  word_tug: {
    id: "word_tug",
    name: "WORD TUG",
    tagline: "Kéo Co Tiếng Anh (Đội Xanh vs Đội Đỏ)",
    description:
      "Cả 2 bên cùng giật 1 sợi dây kéo co ngay giữa màn hình! Trả lời đúng nghĩa Tiếng Việt nhanh hơn để kéo cờ về phía mình, chuỗi 3x kích hoạt Kéo Bạo Kích x2!",
    howToPlay:
      "Đọc từ Tiếng Anh rồi bấm nhanh nghĩa Tiếng Việt (phím 1–4). Đúng thì kéo dây mạnh về phe mình; sai bị trượt chân tụt dây! Solo đấu trực tiếp Bot Titan.",
    easyRecommended: true,
    coopHighlight: true,
    accent: "#fb923c",
    glowClass: "avh-glow-amber",
    badgeClass: "bg-orange-500/15 text-orange-300 border-orange-400/40",
    gradientClass: "from-orange-500/20 via-cyan-500/5 to-transparent",
    skillFocus: "Cùng Kéo Dây • Đối Kháng 1v1 / 2v2",
    modes: [
      {
        id: "tug",
        label: "Kéo Co Đối Kháng",
        description: "Chia 2 đội Xanh – Đỏ cùng kéo 1 lá cờ (Solo vs Bot Titan).",
        minPlayers: 1,
        maxPlayers: 8,
        supportsSolo: true,
        supportsMultiplayer: true,
      },
    ],
    difficultyNotes: {
      1: "Từ vựng cơ bản • Bot kéo chậm dễ thắng",
      2: "Từ giao tiếp • Bot tốc độ vừa",
      3: "Cụm động từ • Bot phản xạ nhanh",
      4: "IELTS & Tech • Cuộc chiến giằng co",
      5: "Từ học thuật • Bot Titan kéo cực mạnh",
    },
  },
  flash_vocab: {
    id: "flash_vocab",
    name: "FLASH VOCAB",
    tagline: "Trắc Nghiệm Từ Vựng Anh – Việt",
    description:
      "Siêu dễ chơi! Hiện từ Tiếng Anh kèm phát âm 🔊, bạn chỉ cần chọn 1 trong 4 nghĩa Tiếng Việt đúng nhất. Giải thích ví dụ song ngữ ngay sau mỗi câu.",
    howToPlay:
      "Bấm chọn đáp án Tiếng Việt đúng (hoặc nhấn phím 1 / 2 / 3 / 4). Trả lời đúng liên tiếp để nhân điểm Combo và xem câu ví dụ minh họa!",
    easyRecommended: true,
    accent: "#34d399",
    glowClass: "avh-glow-emerald",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-400/35",
    gradientClass: "from-emerald-500/20 via-teal-500/5 to-transparent",
    skillFocus: "Siêu Dễ • Bấm Chọn • Có Phát Âm",
    modes: [
      {
        id: "sprint",
        label: "15 Câu Nhanh",
        description: "Trả lời 15 từ Tiếng Anh nhanh & chính xác nhất.",
        minPlayers: 1,
        maxPlayers: 8,
        supportsSolo: true,
        supportsMultiplayer: true,
      },
      {
        id: "survival",
        label: "Sinh Tồn 3 Tim",
        description: "Chơi đến khi hết 3 Tim, giữ chuỗi đúng càng dài càng tốt.",
        minPlayers: 1,
        maxPlayers: 1,
        supportsSolo: true,
        supportsMultiplayer: false,
      },
    ],
    difficultyNotes: {
      1: "Từ vựng giao tiếp hằng ngày cực dễ",
      2: "Từ công việc & đời sống phổ biến",
      3: "Cụm động từ & thành ngữ thông dụng",
      4: "Từ vựng IELTS & công nghệ hiện đại",
      5: "Từ học thuật nâng cao + câu đảo chiều Việt→Anh",
    },
  },
  word_match: {
    id: "word_match",
    name: "WORD MATCH",
    tagline: "Ghép Đôi Thẻ Anh – Việt",
    description:
      "Cực kỳ thư giãn & gây nghiện! Ghép các thẻ Tiếng Anh bên trái với nghĩa Tiếng Việt tương ứng bên phải qua 3 bảng tốc độ.",
    howToPlay:
      "Bấm chọn 1 thẻ Tiếng Anh bên trái (có đọc phát âm 🔊), rồi bấm thẻ nghĩa Tiếng Việt khớp bên phải. Ghép đúng liên tiếp để kích hoạt Combo!",
    easyRecommended: true,
    accent: "#38bdf8",
    glowClass: "avh-glow-cyan",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-400/35",
    gradientClass: "from-sky-500/20 via-cyan-500/5 to-transparent",
    skillFocus: "Siêu Dễ • Nhớ Nhanh • Song Ngữ",
    modes: [
      {
        id: "race",
        label: "Đua Ghép 3 Bảng",
        description: "Hoàn thành 3 bảng ghép đôi nhanh và ít sai nhất.",
        minPlayers: 1,
        maxPlayers: 8,
        supportsSolo: true,
        supportsMultiplayer: true,
      },
    ],
    difficultyNotes: {
      1: "4 cặp / bảng • từ cơ bản dễ nhớ",
      2: "5 cặp / bảng • giao tiếp & công việc",
      3: "6 cặp / bảng • thành ngữ & cụm động từ",
      4: "7 cặp / bảng • từ vựng IELTS & tech",
      5: "8 cặp / bảng • từ học thuật cao cấp",
    },
  },
  typeforge: {
    id: "typeforge",
    name: "TYPEFORGE",
    tagline: "Đua Gõ Chữ Tiếng Anh & Đánh Boss",
    description:
      "Đua gõ cùng một đoạn văn Tiếng Anh với bạn bè, tích Combo bắn Bom Chữ sang đối thủ, hoặc hợp sức đánh Boss nhận lượng lớn XP & Xu.",
    howToPlay:
      "Nhấp vào khung chữ và gõ đúng từng ký tự Tiếng Anh hiển thị trên màn hình. Ở chế độ Boss, gõ càng nhanh và chuẩn thì sát thương chí mạng càng cao!",
    accent: "#22d3ee",
    glowClass: "avh-glow-cyan",
    badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-400/35",
    gradientClass: "from-cyan-500/20 via-sky-500/5 to-transparent",
    skillFocus: "Tốc Độ Gõ • Chính Xác • Code",
    modes: [
      {
        id: "race",
        label: "Đua Tốc Độ",
        description: "Ai hoàn thành đoạn văn sạch và nhanh nhất sẽ thắng.",
        minPlayers: 1,
        maxPlayers: 8,
        supportsSolo: true,
        supportsMultiplayer: true,
      },
      {
        id: "battle",
        label: "Sinh Tồn Đối Kháng",
        description: "Đạt Combo 15x để ném Bom Chữ sang màn hình đối thủ.",
        minPlayers: 2,
        maxPlayers: 8,
        supportsSolo: false,
        supportsMultiplayer: true,
      },
      {
        id: "boss",
        label: "Đánh Boss Raid",
        description: "Gây sát thương chí mạng hạ Boss theo từng đợt.",
        minPlayers: 1,
        maxPlayers: 4,
        supportsSolo: true,
        supportsMultiplayer: true,
      },
    ],
    difficultyNotes: {
      1: "Từ Tiếng Anh ngắn, phổ biến",
      2: "Cụm từ & thành ngữ giao tiếp",
      3: "Câu văn hoàn chỉnh có dấu câu",
      4: "Câu kỹ thuật, số & ký tự đặc biệt",
      5: "Đoạn mã lập trình (Code) tốc độ cao",
    },
  },
  word_bomb: {
    id: "word_bomb",
    name: "WORD BOMB",
    tagline: "Nối Từ Tiếng Anh Chạy Bom",
    description:
      "Gõ 1 từ Tiếng Anh hợp lệ chứa cụm chữ đang phát sáng trước khi bom nổ. Từ dài ≥ 9 chữ sẽ nguyền rủa rút ngắn thời gian đối thủ!",
    howToPlay:
      "Nhìn cụm chữ ở giữa quả bom (ví dụ: IN, STR, ING), gõ 1 từ Tiếng Anh chứa cụm đó rồi nhấn Enter. Thu thập đủ bảng A–Z để hồi +1 Tim!",
    accent: "#fb7185",
    glowClass: "avh-glow-rose",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-400/35",
    gradientClass: "from-rose-500/20 via-orange-500/5 to-transparent",
    skillFocus: "Vốn Từ Vựng • Phản Xạ Căng Thẳng",
    modes: [
      {
        id: "elimination",
        label: "Chuyền Bom Loại Trực Tiếp",
        description: "Chuyền quả bom cháy ngòi cho tới khi còn 1 người sống sót.",
        minPlayers: 2,
        maxPlayers: 8,
        supportsSolo: false,
        supportsMultiplayer: true,
      },
      {
        id: "endless",
        label: "Cày Bảng Chữ A–Z",
        description: "Tự luyện vốn từ, thắp sáng đủ A–Z để hồi thêm Tim.",
        minPlayers: 1,
        maxPlayers: 1,
        supportsSolo: true,
        supportsMultiplayer: false,
      },
    ],
    difficultyNotes: {
      1: "Cụm 2 chữ cực dễ • ngòi 12 giây",
      2: "Cụm 3 chữ quen thuộc • ngòi 10 giây",
      3: "Cụm chữ khó hơn • ngòi 8.5 giây",
      4: "Cụm hiếm • tối thiểu 5 chữ • 6.8 giây",
      5: "Tốc độ Huyền Thoại • ngòi rút từ 5.4 giây",
    },
  },
  cipher_race: {
    id: "cipher_race",
    name: "CIPHER RACE",
    tagline: "Đua Giải Mã Từ Vựng (Wordle)",
    description:
      "Đoán từ Tiếng Anh bí mật qua gợi ý màu sắc. Khi đoán trúng hoặc kết thúc vòng, web sẽ hiển thị nghĩa Tiếng Việt để bạn học ngay!",
    howToPlay:
      "Gõ 1 từ Tiếng Anh đúng độ dài rồi nhấn Enter. Xanh lá = đúng vị trí; Vàng = có chữ nhưng sai chỗ; Xám = không có trong từ bí mật.",
    accent: "#fbbf24",
    glowClass: "avh-glow-amber",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-400/35",
    gradientClass: "from-amber-500/20 via-yellow-500/5 to-transparent",
    skillFocus: "Suy Luận Logic • Giải Nghĩa Việt",
    modes: [
      {
        id: "sprint",
        label: "Đua 3 Vòng",
        description: "Cả phòng cùng đoán chung 3 từ bí mật, ai ít lượt hơn thắng.",
        minPlayers: 1,
        maxPlayers: 8,
        supportsSolo: true,
        supportsMultiplayer: true,
      },
      {
        id: "streak",
        label: "Chuỗi Vô Tận",
        description: "Giải liên tiếp nhiều từ để nhân hệ số XP & Xu.",
        minPlayers: 1,
        maxPlayers: 1,
        supportsSolo: true,
        supportsMultiplayer: false,
      },
    ],
    difficultyNotes: {
      1: "Từ 4 chữ cái • 6 lượt đoán",
      2: "Từ 5 chữ cái • 6 lượt đoán",
      3: "Từ 6 chữ cái • 6 lượt đoán",
      4: "Từ 6 chữ + Hard Mode (khóa gợi ý)",
      5: "Từ 7 chữ cái • giới hạn 45 giây/từ",
    },
  },
  neural_rush: {
    id: "neural_rush",
    name: "NEURAL RUSH",
    tagline: "Đấu Trường Phản Xạ & Trí Nhớ",
    description:
      "Đổi gió cực cuốn với chuỗi thử thách liên hoàn: bẫy màu chữ Tiếng Anh, ma trận trí nhớ, so sánh toán nhanh và phản xạ mũi tên.",
    howToPlay:
      "Đọc kỹ yêu cầu tiếng Việt phía trên mỗi vòng (Chọn màu chữ / Chọn nghĩa chữ / Ghi nhớ ô sáng / So sánh số lớn hơn / Nhấn mũi tên WASD).",
    accent: "#a78bfa",
    glowClass: "avh-glow-violet",
    badgeClass: "bg-purple-500/15 text-purple-300 border-purple-400/35",
    gradientClass: "from-purple-500/20 via-indigo-500/5 to-transparent",
    skillFocus: "Phản Xạ (ms) • Trí Nhớ • Tập Trung",
    modes: [
      {
        id: "knockout",
        label: "Đấu Trường Sinh Tồn",
        description: "60 giây tốc độ cao — ai trụ lâu và điểm cao nhất thắng.",
        minPlayers: 2,
        maxPlayers: 8,
        supportsSolo: false,
        supportsMultiplayer: true,
      },
      {
        id: "tower",
        label: "Leo Tháp Não Bộ",
        description: "Vượt sóng thử thách vô tận và đo tốc độ phản xạ ms.",
        minPlayers: 1,
        maxPlayers: 1,
        supportsSolo: true,
        supportsMultiplayer: false,
      },
    ],
    difficultyNotes: {
      1: "Lưới 3x3 • thời gian rộng rãi 4.0s",
      2: "Lưới 3x3 • nhịp cân bằng 3.2s",
      3: "Lưới 4x4 • tốc độ nhanh 2.6s",
      4: "Lưới 4x4 + bẫy ĐẢO NGƯỢC lệnh • 2.1s",
      5: "Lưới 5x5 • cực đại 1.6s siêu tốc",
    },
  },
};

export const GAME_LIST: GameRegistryEntry[] = [
  GAME_REGISTRY.territory_clash,
  GAME_REGISTRY.word_tug,
  GAME_REGISTRY.flash_vocab,
  GAME_REGISTRY.word_match,
  GAME_REGISTRY.typeforge,
  GAME_REGISTRY.word_bomb,
  GAME_REGISTRY.cipher_race,
  GAME_REGISTRY.neural_rush,
];

export function isValidGameType(v: string): v is GameType {
  return (
    v === "territory_clash" ||
    v === "word_tug" ||
    v === "flash_vocab" ||
    v === "word_match" ||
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
