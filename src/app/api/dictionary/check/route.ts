import { NextResponse } from "next/server";
import { isValidEnglishWordServer } from "@/server/fullDictionary";
import { lookupVietnameseMeaning } from "@/games/data/bilingualVocab";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const raw = (url.searchParams.get("word") || "").trim().toLowerCase();
  if (!raw || !/^[a-z]+$/.test(raw)) {
    return NextResponse.json({ word: raw, valid: false, meaning: null });
  }
  const valid = isValidEnglishWordServer(raw);
  const meaning = valid ? lookupVietnameseMeaning(raw) ?? null : null;
  return NextResponse.json({ word: raw, valid, meaning });
}
