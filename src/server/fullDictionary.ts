import { createRequire } from "node:module";
import { getEnglishDictionary } from "@/games/data/englishDictionary";

declare global {
  var __avhFullDict: Set<string> | undefined;
}

export function getFullEnglishDictionary(): Set<string> {
  if (globalThis.__avhFullDict) return globalThis.__avhFullDict;

  const merged = new Set<string>(getEnglishDictionary());
  try {
    const req = createRequire(import.meta.url);
    const arr = req("an-array-of-english-words") as string[];
    if (Array.isArray(arr)) {
      for (const w of arr) {
        if (typeof w === "string" && w.length >= 2) {
          merged.add(w.toLowerCase());
        }
      }
    }
  } catch (err) {
    console.error("[fullDictionary] Failed to load an-array-of-english-words:", err);
  }

  globalThis.__avhFullDict = merged;
  return merged;
}

export function isValidEnglishWordServer(raw: string): boolean {
  const w = raw.toLowerCase().trim();
  if (w.length < 2 || !/^[a-z]+$/.test(w)) return false;
  return getFullEnglishDictionary().has(w);
}

export function getFullDictionarySize(): number {
  return getFullEnglishDictionary().size;
}
