import { NextResponse } from "next/server";
import { getCurrentPlayer } from "@/server/auth";
import { dbGet, dbRun } from "@/server/db";
import {
  evaluateCipherGuess,
  getCipherTargetsByLength,
} from "@/games/data/englishDictionary";
import { isValidEnglishWordServer } from "@/server/fullDictionary";
import { mulberry32 } from "@/games/registry";

export async function POST(req: Request) {
  try {
    const player = await getCurrentPlayer(req);
    if (!player) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as {
      runId?: string;
      word?: string;
    };
    const runId = String(body.runId || "");
    const run = await dbGet<Record<string, unknown>>(
      `SELECT * FROM avh_solo_runs WHERE id = ? AND player_id = ? AND game_type = 'cipher_race'`,
      [runId, player.id]
    );
    if (!run || String(run.status) !== "active") {
      return NextResponse.json({ error: "Run not active." }, { status: 404 });
    }

    const state = JSON.parse(String(run.state_json || "{}")) as {
      secret: string;
      wordLength: number;
      hardMode: boolean;
      guesses: string[];
      colors: ("G" | "Y" | "B")[][];
      solvedCount: number;
      streak: number;
    };

    const guess = String(body.word || "").toUpperCase().trim();
    if (guess.length !== state.wordLength || !/^[A-Z]+$/.test(guess)) {
      return NextResponse.json(
        { error: `Enter a ${state.wordLength}-letter English word.` },
        { status: 400 }
      );
    }
    if (!isValidEnglishWordServer(guess)) {
      return NextResponse.json(
        { error: `"${guess}" is not in the dictionary.` },
        { status: 400 }
      );
    }

    if (state.hardMode && state.guesses.length > 0) {
      const prevG = state.guesses[state.guesses.length - 1];
      const prevC = state.colors[state.colors.length - 1];
      for (let i = 0; i < prevC.length; i++) {
        if (prevC[i] === "G" && guess[i] !== prevG[i]) {
          return NextResponse.json(
            { error: `Hard Mode: Slot ${i + 1} must be ${prevG[i]}.` },
            { status: 400 }
          );
        }
        if (prevC[i] === "Y" && !guess.includes(prevG[i])) {
          return NextResponse.json(
            { error: `Hard Mode: Must include ${prevG[i]}.` },
            { status: 400 }
          );
        }
      }
    }

    const evalColors = evaluateCipherGuess(guess, state.secret);
    state.guesses.push(guess);
    state.colors.push(evalColors);

    const solved = guess === state.secret;
    const failed = !solved && state.guesses.length >= 6;
    const revealed = solved || failed ? state.secret : undefined;
    let points = 0;

    if (solved) {
      state.solvedCount += 1;
      state.streak += 1;
      points = Math.round(
        Math.max(120, 420 - (state.guesses.length - 1) * 55) *
          (1 + Math.min(2, (state.streak - 1) * 0.15))
      );
      // Roll next secret word for Endless Streak or 3-Round Sprint
      const pool = getCipherTargetsByLength(state.wordLength);
      const rng = mulberry32(Date.now() + state.solvedCount * 317);
      let nextSecret = state.secret;
      for (let tries = 0; tries < 10 && nextSecret === state.secret; tries++) {
        nextSecret = pool[Math.floor(rng() * pool.length)].toUpperCase();
      }
      state.secret = nextSecret;
      state.guesses = [];
      state.colors = [];
    } else if (failed) {
      state.streak = 0;
    }

    await dbRun(
      `UPDATE avh_solo_runs SET state_json = ? WHERE id = ?`,
      [JSON.stringify(state), runId]
    );

    return NextResponse.json({
      guess,
      colors: evalColors,
      solved,
      failed,
      revealed,
      points,
      solvedCount: state.solvedCount,
      streak: state.streak,
    });
  } catch (err) {
    console.error("[POST /api/solo/cipher-guess]", err);
    return NextResponse.json({ error: "Guess failed." }, { status: 500 });
  }
}
