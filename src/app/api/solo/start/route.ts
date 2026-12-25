import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { dbRun, generateId } from "@/server/db";
import { generateTypeForgePrompt, getBossConfig } from "@/games/data/typeforgeTexts";
import { getCipherTargetsByLength } from "@/games/data/englishDictionary";
import { getDefaultMode, isValidGameType, mulberry32 } from "@/games/registry";
import type { DifficultyLevel, GameType } from "@/types/game";

export async function POST(req: Request) {
  try {
    const player = await getCurrentPlayer(req);
    if (!player) {
      return NextResponse.json(
        { error: "Create a character name first." },
        { status: 401 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as {
      gameType?: string;
      mode?: string;
      difficulty?: number;
    };

    const gameType: GameType =
      body.gameType && isValidGameType(body.gameType)
        ? body.gameType
        : "typeforge";
    const difficulty = Math.min(5, Math.max(1, body.difficulty || 2)) as DifficultyLevel;
    const mode = body.mode || getDefaultMode(gameType, false);
    const seed = Math.floor(Math.random() * 900_000_000) + 1000;
    const runId = generateId("run");
    const now = new Date().toISOString();

    let serverState: Record<string, unknown> = {};
    let clientSetup: Record<string, unknown> = { seed, difficulty, mode };

    if (gameType === "typeforge") {
      const promptText = generateTypeForgePrompt(seed, difficulty, 26);
      clientSetup = { ...clientSetup, promptText };
      if (mode === "boss") {
        const boss = getBossConfig(seed, difficulty, 1);
        clientSetup = { ...clientSetup, ...boss };
      }
    } else if (gameType === "cipher_race") {
      const wordLength =
        difficulty === 1 ? 4 : difficulty === 2 ? 5 : difficulty === 5 ? 7 : 6;
      const pool = getCipherTargetsByLength(wordLength);
      const rng = mulberry32(seed);
      const secret = pool[Math.floor(rng() * pool.length)].toUpperCase();
      serverState = {
        secret,
        wordLength,
        hardMode: difficulty === 4,
        guesses: [],
        colors: [],
        solvedCount: 0,
        streak: 0,
      };
      // Secret word stays strictly on the server!
      clientSetup = {
        ...clientSetup,
        wordLength,
        hardMode: difficulty === 4,
        roundTimeLimitSec: difficulty === 5 ? 45 : null,
      };
    } else if (gameType === "word_bomb") {
      clientSetup = {
        ...clientSetup,
        startingHearts: 3 + (player.pveBonuses.extraHp >= 45 ? 1 : 0),
      };
    } else if (gameType === "neural_rush") {
      clientSetup = {
        ...clientSetup,
        startingHp: 100 + player.pveBonuses.extraHp,
      };
    } else if (gameType === "flash_vocab") {
      clientSetup = {
        ...clientSetup,
        totalQuestions: 15,
        startingHearts: 3 + (player.pveBonuses.extraHp >= 45 ? 1 : 0),
      };
    } else if (gameType === "word_match") {
      clientSetup = {
        ...clientSetup,
        totalBoards: 3,
      };
    } else if (gameType === "territory_clash") {
      clientSetup = {
        ...clientSetup,
        stealEnabled: difficulty >= 3,
        timeLimitSec: 75,
      };
    } else if (gameType === "word_tug") {
      clientSetup = {
        ...clientSetup,
        timeLimitSec: 60,
      };
    }

    await dbRun(
      `INSERT INTO avh_solo_runs (id, player_id, game_type, mode, difficulty, seed, state_json, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)`,
      [runId, player.id, gameType, mode, difficulty, seed, JSON.stringify(serverState), now]
    );

    return NextResponse.json({
      runId,
      gameType,
      mode,
      difficulty,
      seed,
      setup: clientSetup,
    });
  } catch (err) {
    console.error("[POST /api/solo/start]", err);
    return NextResponse.json(
      { error: "Failed to start solo run." },
      { status: 500 }
    );
  }
}
