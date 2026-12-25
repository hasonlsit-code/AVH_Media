import type { DifficultyLevel } from "@/types/game";
import { mulberry32 } from "../registry";

export const SYLLABLES_BY_DIFFICULTY: Record<DifficultyLevel, string[]> = {
  1: [
    "IN", "ER", "AT", "AN", "ST", "OR", "AL", "EN", "AR", "TE",
    "RE", "ON", "TI", "ES", "SE", "LA", "LE", "CO", "RO", "LI",
    "MA", "CA", "DE", "RA", "CH", "SH", "TH", "PR", "PL", "SP",
  ],
  2: [
    "ING", "ION", "ENT", "TER", "PRO", "COM", "EST", "ATE", "AND", "FOR",
    "VER", "CON", "ART", "PER", "STA", "ACT", "EAR", "ORT", "ACK", "ESS",
    "AGE", "INE", "OUT", "ALL", "ORE", "ICE", "AIR", "OVE", "IND", "URE",
  ],
  3: [
    "STR", "GHT", "TION", "MENT", "NESS", "IGHT", "BLE", "TRA", "PLA", "BRA",
    "GRA", "CRE", "PRE", "CLO", "FLI", "SHI", "CHA", "SPE", "SWI", "TRE",
    "WHE", "WHO", "BLO", "BRO", "DRA", "FRO", "GLO", "SCR", "SHO", "STA",
  ],
  4: [
    "QU", "CHR", "TCH", "NCE", "GHT", "EX", "PH", "THR", "STR", "SPR",
    "SCR", "MPL", "ENT", "NDE", "NGE", "RCH", "RGE", "LTH", "NTH", "PTH",
    "QUE", "CTI", "XPL", "DGE", "CKL", "SHI", "FLI", "WRI", "KNO", "BLA",
  ],
  5: [
    "TION", "MENT", "ANCE", "ENCE", "ABLE", "IBLE", "NESS", "OUGH", "IGHT", "ATCH",
    "EDGE", "OUND", "OUNT", "RING", "SING", "TING", "LING", "NING", "PING", "VING",
    "CESS", "LESS", "RESS", "TIVE", "SIVE", "ICAL", "IOUS", "OUS", "TURE", "SURE",
  ],
};

export function getBaseFuseMs(difficulty: DifficultyLevel, round: number): number {
  const baseByDiff: Record<DifficultyLevel, number> = {
    1: 12000,
    2: 10000,
    3: 8500,
    4: 6800,
    5: 5400,
  };
  const decay = Math.min(2800, Math.max(0, round - 1) * 180);
  return Math.max(3600, baseByDiff[difficulty] - decay);
}

export function getMinWordLength(difficulty: DifficultyLevel): number {
  if (difficulty >= 4) return 5;
  if (difficulty === 3) return 4;
  return 3;
}

export function pickSyllable(
  seed: number,
  round: number,
  difficulty: DifficultyLevel
): string {
  const list = SYLLABLES_BY_DIFFICULTY[difficulty] || SYLLABLES_BY_DIFFICULTY[2];
  const rng = mulberry32(seed + round * 131 + difficulty * 977);
  return list[Math.floor(rng() * list.length)];
}
