import type { DifficultyLevel } from "@/types/game";
import { mulberry32 } from "../registry";

const LV1_WORDS = [
  "time", "play", "game", "fast", "jump", "code", "blue", "star", "team", "move",
  "plan", "goal", "win", "run", "type", "glow", "dash", "lock", "keys", "mind",
  "loop", "wave", "fire", "wind", "rock", "card", "grid", "sync", "rank", "core",
  "zero", "next", "open", "true", "best", "cool", "dark", "epic", "flux", "gold",
  "hero", "icon", "jazz", "keen", "link", "mode", "neon", "pace", "quiz", "rush",
  "safe", "task", "unit", "volt", "warm", "zone", "able", "back", "call", "data",
  "east", "flow", "grow", "high", "idea", "join", "kind", "last", "main", "name",
  "only", "path", "read", "save", "turn", "user", "view", "west", "year", "arch",
  "beam", "chip", "deck", "edge", "fuel", "gear", "halo", "iron", "jade", "kite",
  "lamp", "maze", "node", "opal", "peak", "rail", "scan", "tide", "vibe", "wire",
  "apex", "bolt", "calm", "dock", "echo", "form", "gate", "hint", "isle", "lift",
  "mask", "note", "orb", "ping", "quest", "ring", "seed", "tone", "urge", "void",
  "arena", "badge", "boost", "brain", "build", "chain", "chart", "clean", "click", "cloud",
  "combo", "craft", "crisp", "crown", "cycle", "dodge", "drift", "drive", "ember", "focus",
  "forge", "frame", "fresh", "ghost", "glide", "grade", "guard", "guide", "heart", "hover",
  "index", "input", "layer", "level", "light", "limit", "logic", "magic", "match", "medal",
  "meter", "night", "orbit", "outer", "panel", "party", "phase", "pilot", "pixel", "point",
  "power", "press", "prime", "pulse", "quick", "radar", "rally", "reach", "ready", "reset",
  "ridge", "river", "round", "scale", "score", "scout", "sharp", "shell", "shift", "shine",
  "skill", "slice", "smart", "solar", "solid", "sound", "space", "spark", "speed", "spike",
  "squad", "stage", "stack", "steam", "steel", "stone", "storm", "story", "style", "surge",
  "swift", "table", "tempo", "think", "timer", "title", "token", "tower", "track", "trail",
  "trend", "trick", "trust", "ultra", "unity", "upper", "value", "vault", "video", "vital",
  "voice", "watch", "water", "wheel", "wings", "world", "worth", "yield", "youth", "zeal",
];

const LV2_PHRASES = [
  "ready for the next match",
  "keep your eyes on the target",
  "steady hands win every race",
  "build a streak before the timer ends",
  "sharp focus beats pure speed",
  "stay calm under sudden pressure",
  "invite your squad with a room code",
  "climb the ladder one win at a time",
  "every clean keystroke counts twice",
  "never miss the easy letters first",
  "push past your personal best today",
  "timing matters more than rushing",
  "unlock bright frames in the armory",
  "hold your rhythm through the final wave",
  "practice daily to raise your baseline",
  "smooth transitions save precious seconds",
  "aim for clean accuracy above ninety five",
  "drop the shield and charge the boss",
  "fast fingers follow clear thinking",
  "turn small wins into long streaks",
  "sync your breathing with the beat",
  "read two words ahead while typing",
  "guard your hearts when the fuse burns",
  "play smart when every second matters",
  "chase the crown on the global board",
  "switch games inside the same lobby",
  "let the keyboard echo through the room",
  "break the cipher before your rivals",
  "react quickly when the color flips",
  "master every tier from novice to mythic",
  "stay relaxed on long letter combos",
  "small upgrades boost your solo raids",
  "clear three contracts before midnight",
  "reset your stance after each mistake",
  "trust your memory on the glowing tiles",
  "good pacing beats frantic mashing",
];

const LV3_SENTENCES = [
  "Consistent rhythm beats frantic typing, especially when every single punctuation mark slows down an impatient rival.",
  "Whenever our squad gathers inside the lobby, we rotate through typing sprints, bomb rounds, and cipher puzzles.",
  "Great typists scan two or three words ahead so their fingers glide smoothly without awkward pauses.",
  "Before entering a ranked match, warm up your wrists for sixty seconds on an easy practice track.",
  "Precision builds real speed: fixing a single mistyped letter often costs far more time than pacing calmly.",
  "Bright arcade lights shimmer across the dashboard as the countdown clicks from three, two, one, and launch!",
  "Cooperation turns an impossible raid boss into a thrilling cascade of glowing critical hits and shared loot.",
  "If a tricky word breaks your momentum, breathe once, lock back onto the caret, and recover your combo.",
  "Players who balance speed with calm accuracy climb steadily from Bronze into Platinum and beyond.",
  "Each game mode rewards a distinct habit: velocity, vocabulary recall, logical deduction, and split-second focus.",
  "A clean setup with crisp audio feedback makes every successful phrase feel surprisingly crisp and rewarding.",
  "Never underestimate the comeback potential of a calm challenger entering the final thirty seconds of a match.",
  "You do not need an account to jump straight into a friend's room, yet saving progress secures your rank forever.",
  "When the arena shifts into sudden overdrive, trust the muscle memory you earned across earlier sessions.",
  "Celebrate new personal records, study where errors cluster, and nudge your baseline higher every single week.",
  "Sharp observers notice how subtle color cues signal whether the next challenge demands logic or instant reflex.",
  "Victory rarely comes from luck alone; it arrives when preparation meets calm composure at the finish line.",
  "Keep your elbows loose, your shoulders low, and your attention anchored squarely on the upcoming syllable.",
];

const LV4_TECH_STRINGS = [
  "Latency dropped from 148ms to 27ms after enabling regional pools (v2.4.1 — build #809).",
  "Threshold check: accuracy >= 96.5% AND wpm >= 78 yields a 2.2x multiplier bonus!",
  "Deploy window: 2026-12-25T15:30:00Z | Cluster: ap-southeast-1 | Health: 99.98% OK.",
  "Allocate 40% to primary rating, 25% to secondary, 20% to third, and 15% to fourth.",
  "Server seed #78421 generates identical prompts across all 8 players — zero drift allowed!",
  "WARNING: Fuse shortened by -35% after a 10-letter submission; remaining buffer = 3.25s.",
  "Checksum verified: SHA-256 prefix 9f4c...a21e matches manifest [status=200, retry=0].",
  "Formula: xpNeeded = Math.round(100 * (level ** 1.42)) — scaling climbs smoothly to Lv.50+.",
  "Quota status: 1,280 / 2,000 coins earned today (+64.0% progress toward Challenger Frame).",
  "Alert @host: Lobby AVH-9K4 switched mode from race -> boss (difficulty=4, maxPlayers=4).",
  "Batch query processed 12,450 rows in 19.4ms using B-tree index (cache_hit_ratio=98.2%).",
  "Critical hit! Plasma Switches Lv.4 boosted base dmg (42 -> 62.16) against Iron Titan.",
  "Audit note: keystroke_std_dev < 3.0ms at 110+ WPM triggers manual flag (#ERR_CADENCE).",
  "Socket sync fallback: 400ms active polling | 1,500ms lobby idle | timeout=5,000ms.",
];

const LV5_CODE_SNIPPETS = [
  "const score = Math.round(wpm * (acc / 100) * multiplier);",
  "function clamp(v: number, min: number, max: number) { return Math.min(max, Math.max(min, v)); }",
  "const alive = players.filter((p) => p.isAlive && p.hp > 0);",
  "SELECT code, COUNT(*) AS n FROM avh_rooms WHERE status = 'waiting' GROUP BY code;",
  "export async function fetchState(code: string) { return await fetch(`/api/rooms/${code}`); }",
  "if (combo >= 15 && combo % 15 === 0) { emitAttack('word_bomb', targetId); }",
  "type RankTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Diamond';",
  "const nextRp = Math.max(500, currentRp + Math.round(delta * 1.25));",
  "players.sort((a, b) => (b.progressPct - a.progressPct) || (b.wpm - a.wpm));",
  "def calc_bonus(level: int, streak: int) -> float: return round(1.0 + level * 0.12 + streak * 0.05, 2)",
  "INSERT INTO avh_daily_quests (player_id, progress) VALUES ($1, $2) ON CONFLICT DO NOTHING;",
  "const tiles = guess.split('').map((ch, i) => (ch === secret[i] ? 'G' : 'B'));",
  "for (let i = arr.length - 1; i > 0; i--) { [arr[i], arr[j]] = [arr[j], arr[i]]; }",
  "return NextResponse.json({ ok: true, rpDelta, newCoins }, { status: 200 });",
];

const BOSS_NAMES = [
  "Iron Golem",
  "Byte Serpent",
  "Neon Kraken",
  "Cipher Warden",
  "Obsidian Titan",
  "Volt Valkyrie",
  "Quantum Dragon",
  "Omega Core",
];

const BOMB_ATTACK_WORDS = [
  "calibration",
  "synchronization",
  "architecture",
  "acceleration",
  "constellation",
  "overdrive",
  "transmission",
  "multiplication",
  "configuration",
  "vulnerability",
  "momentum",
  "cybernetic",
  "hyperdrive",
  "probability",
  "optimization",
  "chronological",
  "electromagnetic",
  "implementation",
  "determination",
  "concentration",
];

export function generateTypeForgePrompt(
  seed: number,
  difficulty: DifficultyLevel,
  wordCount = 24
): string {
  const rng = mulberry32(seed + difficulty * 997);
  if (difficulty === 1) {
    const words: string[] = [];
    for (let i = 0; i < wordCount; i++) {
      words.push(LV1_WORDS[Math.floor(rng() * LV1_WORDS.length)]);
    }
    return words.join(" ");
  }
  if (difficulty === 2) {
    const a = LV2_PHRASES[Math.floor(rng() * LV2_PHRASES.length)];
    let b = LV2_PHRASES[Math.floor(rng() * LV2_PHRASES.length)];
    if (b === a) b = LV2_PHRASES[(LV2_PHRASES.indexOf(a) + 3) % LV2_PHRASES.length];
    return `${a} ${b}`;
  }
  if (difficulty === 3) {
    const idx = Math.floor(rng() * LV3_SENTENCES.length);
    const idx2 = (idx + 1 + Math.floor(rng() * (LV3_SENTENCES.length - 1))) % LV3_SENTENCES.length;
    return `${LV3_SENTENCES[idx]} ${LV3_SENTENCES[idx2]}`;
  }
  if (difficulty === 4) {
    const idx = Math.floor(rng() * LV4_TECH_STRINGS.length);
    const idx2 = (idx + 2) % LV4_TECH_STRINGS.length;
    return `${LV4_TECH_STRINGS[idx]} ${LV4_TECH_STRINGS[idx2]}`;
  }
  const idx = Math.floor(rng() * LV5_CODE_SNIPPETS.length);
  const idx2 = (idx + 3) % LV5_CODE_SNIPPETS.length;
  return `${LV5_CODE_SNIPPETS[idx]} ${LV5_CODE_SNIPPETS[idx2]}`;
}

export function getBossConfig(seed: number, difficulty: DifficultyLevel, playerCount: number) {
  const rng = mulberry32(seed + 4242);
  const name = BOSS_NAMES[Math.floor(rng() * BOSS_NAMES.length)];
  const baseHp = 450 + difficulty * 280;
  const maxHp = Math.round(baseHp * Math.max(1, playerCount * 0.85));
  return {
    bossName: `${name} Mk.${difficulty}`,
    bossMaxHp: maxHp,
    bossHp: maxHp,
    timeLimitSec: 55 + difficulty * 10,
  };
}

export function pickBombAttackWord(seed: number): string {
  const rng = mulberry32(seed);
  return BOMB_ATTACK_WORDS[Math.floor(rng() * BOMB_ATTACK_WORDS.length)];
}
