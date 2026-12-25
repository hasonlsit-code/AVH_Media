import { dbAll, dbGet, dbRun, generateId, generateRoomCode } from "./db";
import { getRankInfo } from "./ranking";
import { commitMatchReward } from "./rewardCommit";
import {
  generateTypeForgePrompt,
  getBossConfig,
  pickBombAttackWord,
} from "@/games/data/typeforgeTexts";
import {
  evaluateCipherGuess,
  getCipherTargetsByLength,
} from "@/games/data/englishDictionary";
import { isValidEnglishWordServer } from "./fullDictionary";
import {
  BINGO_LINES,
  generateTerritoryBoard,
  type TerritoryTile,
} from "@/games/data/bilingualVocab";
import { getAvatarMeta } from "./shopCatalog";
import {
  getBaseFuseMs,
  getMinWordLength,
  pickSyllable,
} from "@/games/data/wordBombSyllables";
import { getDefaultMode, isValidGameType, mulberry32 } from "@/games/registry";
import type {
  DifficultyLevel,
  GameType,
  RewardBreakdown,
  RoomChatMessage,
  RoomDetail,
  RoomPlayerView,
  RoomStatus,
  RoomSummary,
} from "@/types/game";

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function createRoom(params: {
  hostPlayerId: string;
  name?: string;
  gameType: GameType;
  mode?: string;
  difficulty?: DifficultyLevel;
  isPublic?: boolean;
  maxPlayers?: number;
}): Promise<RoomDetail> {
  let code = generateRoomCode(6);
  for (let i = 0; i < 8; i++) {
    const exists = await dbGet<{ id: string }>(
      `SELECT id FROM avh_rooms WHERE code = ?`,
      [code]
    );
    if (!exists) break;
    code = generateRoomCode(6);
  }

  const roomId = generateId("rm");
  const now = new Date().toISOString();
  const mode = params.mode || getDefaultMode(params.gameType, true);
  const difficulty = Math.min(5, Math.max(1, params.difficulty || 2)) as DifficultyLevel;
  const maxPlayers = Math.min(8, Math.max(2, params.maxPlayers || 8));
  const name = (params.name || `Room ${code}`).trim().slice(0, 32);

  await dbRun(
    `INSERT INTO avh_rooms (
       id, code, name, game_type, mode, difficulty, is_public, max_players,
       host_player_id, status, round_seed, config_json, state_json,
       updated_at, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'waiting', 0, '{}', '{}', ?, ?)`,
    [
      roomId,
      code,
      name,
      params.gameType,
      mode,
      difficulty,
      params.isPublic === false ? 0 : 1,
      maxPlayers,
      params.hostPlayerId,
      now,
      now,
    ]
  );

  await dbRun(
    `INSERT INTO avh_room_players (
       room_id, player_id, seat_index, is_ready, is_alive, progress_pct, score,
       wpm, accuracy, hp, combo, damage_dealt, meta_json, reward_claimed,
       last_heartbeat_at, joined_at
     ) VALUES (?, ?, 0, 1, 1, 0, 0, 0, 100, 100, 0, 0, '{}', 0, ?, ?)`,
    [roomId, params.hostPlayerId, now, now]
  );

  const detail = await getSanitizedRoomState(code, params.hostPlayerId);
  if (!detail) throw new Error("Failed to load newly created room.");
  return detail;
}

export async function listPublicRooms(filterGame?: string): Promise<RoomSummary[]> {
  const params: (string | number)[] = [];
  let gameClause = "";
  if (filterGame && isValidGameType(filterGame)) {
    gameClause = " AND r.game_type = ?";
    params.push(filterGame);
  }

  const rows = await dbAll<Record<string, unknown>>(
    `SELECT r.*, p.display_name AS host_name,
            (SELECT COUNT(*) FROM avh_room_players rp WHERE rp.room_id = r.id) AS player_count
     FROM avh_rooms r
     LEFT JOIN avh_players p ON p.id = r.host_player_id
     WHERE r.is_public = 1 AND r.status IN ('waiting', 'countdown', 'playing')${gameClause}
     ORDER BY
       CASE r.status WHEN 'waiting' THEN 0 WHEN 'countdown' THEN 1 ELSE 2 END,
       r.updated_at DESC
     LIMIT 30`,
    params
  );

  return rows.map((r) => ({
    id: String(r.id),
    code: String(r.code),
    name: String(r.name),
    gameType: String(r.game_type) as GameType,
    mode: String(r.mode),
    difficulty: Number(r.difficulty || 2) as DifficultyLevel,
    isPublic: Boolean(r.is_public),
    maxPlayers: Number(r.max_players || 8),
    playerCount: Number(r.player_count || 0),
    hostPlayerId: String(r.host_player_id),
    hostName: String(r.host_name || "Host"),
    status: String(r.status) as RoomStatus,
    createdAt: String(r.created_at),
  }));
}

export async function joinRoom(codeRaw: string, playerId: string): Promise<RoomDetail> {
  const code = codeRaw.toUpperCase().trim();
  const room = await dbGet<Record<string, unknown>>(
    `SELECT * FROM avh_rooms WHERE code = ?`,
    [code]
  );
  if (!room) throw new Error("Room not found.");

  const roomId = String(room.id);
  const existing = await dbGet<{ player_id: string }>(
    `SELECT player_id FROM avh_room_players WHERE room_id = ? AND player_id = ?`,
    [roomId, playerId]
  );

  const now = new Date().toISOString();
  if (existing) {
    await dbRun(
      `UPDATE avh_room_players SET last_heartbeat_at = ? WHERE room_id = ? AND player_id = ?`,
      [now, roomId, playerId]
    );
  } else {
    const status = String(room.status);
    if (status !== "waiting" && status !== "finished") {
      throw new Error("Match is already in progress. Wait for the next round.");
    }
    const members = await dbAll<{ seat_index: number }>(
      `SELECT seat_index FROM avh_room_players WHERE room_id = ? ORDER BY seat_index ASC`,
      [roomId]
    );
    if (members.length >= Number(room.max_players || 8)) {
      throw new Error("Room is full.");
    }
    const usedSeats = new Set(members.map((m) => Number(m.seat_index)));
    let nextSeat = 0;
    while (usedSeats.has(nextSeat)) nextSeat++;

    await dbRun(
      `INSERT INTO avh_room_players (
         room_id, player_id, seat_index, is_ready, is_alive, progress_pct, score,
         wpm, accuracy, hp, combo, damage_dealt, meta_json, reward_claimed,
         last_heartbeat_at, joined_at
       ) VALUES (?, ?, ?, 0, 1, 0, 0, 0, 100, 100, 0, 0, '{}', 0, ?, ?)`,
      [roomId, playerId, nextSeat, now, now]
    );
    await dbRun(`UPDATE avh_rooms SET updated_at = ? WHERE id = ?`, [now, roomId]);
  }

  const detail = await getSanitizedRoomState(code, playerId);
  if (!detail) throw new Error("Failed to load room.");
  return detail;
}

export async function leaveRoom(codeRaw: string, playerId: string): Promise<void> {
  const code = codeRaw.toUpperCase().trim();
  const room = await dbGet<Record<string, unknown>>(
    `SELECT * FROM avh_rooms WHERE code = ?`,
    [code]
  );
  if (!room) return;
  const roomId = String(room.id);

  await dbRun(
    `DELETE FROM avh_room_players WHERE room_id = ? AND player_id = ?`,
    [roomId, playerId]
  );

  const remaining = await dbAll<{ player_id: string }>(
    `SELECT player_id FROM avh_room_players WHERE room_id = ? ORDER BY seat_index ASC`,
    [roomId]
  );

  if (remaining.length === 0) {
    await dbRun(`DELETE FROM avh_room_chat WHERE room_id = ?`, [roomId]);
    await dbRun(`DELETE FROM avh_rooms WHERE id = ?`, [roomId]);
    return;
  }

  if (String(room.host_player_id) === playerId) {
    await dbRun(
      `UPDATE avh_rooms SET host_player_id = ?, updated_at = ? WHERE id = ?`,
      [remaining[0].player_id, new Date().toISOString(), roomId]
    );
  }
}

export async function updateRoomSettings(
  codeRaw: string,
  hostPlayerId: string,
  patch: {
    gameType?: GameType;
    mode?: string;
    difficulty?: DifficultyLevel;
    isPublic?: boolean;
    maxPlayers?: number;
    name?: string;
  }
): Promise<RoomDetail> {
  const code = codeRaw.toUpperCase().trim();
  const room = await dbGet<Record<string, unknown>>(
    `SELECT * FROM avh_rooms WHERE code = ?`,
    [code]
  );
  if (!room) throw new Error("Room not found.");
  if (String(room.host_player_id) !== hostPlayerId) {
    throw new Error("Only the host can change room settings.");
  }
  if (String(room.status) !== "waiting" && String(room.status) !== "finished") {
    throw new Error("Cannot change settings during an active match.");
  }

  const nextGame =
    patch.gameType && isValidGameType(patch.gameType)
      ? patch.gameType
      : (String(room.game_type) as GameType);
  const nextMode =
    patch.mode ||
    (nextGame !== String(room.game_type)
      ? getDefaultMode(nextGame, true)
      : String(room.mode));
  const nextDiff = Math.min(
    5,
    Math.max(1, patch.difficulty || Number(room.difficulty || 2))
  ) as DifficultyLevel;
  const nextPublic =
    typeof patch.isPublic === "boolean"
      ? patch.isPublic
        ? 1
        : 0
      : Number(room.is_public || 0);
  const nextMax = Math.min(
    8,
    Math.max(2, patch.maxPlayers || Number(room.max_players || 8))
  );
  const nextName = patch.name
    ? patch.name.trim().slice(0, 32)
    : String(room.name);

  await dbRun(
    `UPDATE avh_rooms
     SET game_type = ?, mode = ?, difficulty = ?, is_public = ?, max_players = ?, name = ?,
         status = 'waiting', state_json = '{}', updated_at = ?
     WHERE id = ?`,
    [
      nextGame,
      nextMode,
      nextDiff,
      nextPublic,
      nextMax,
      nextName,
      new Date().toISOString(),
      String(room.id),
    ]
  );

  const detail = await getSanitizedRoomState(code, hostPlayerId);
  if (!detail) throw new Error("Room not found.");
  return detail;
}

export async function toggleReady(
  codeRaw: string,
  playerId: string,
  ready?: boolean
): Promise<RoomDetail> {
  const code = codeRaw.toUpperCase().trim();
  const room = await dbGet<Record<string, unknown>>(
    `SELECT * FROM avh_rooms WHERE code = ?`,
    [code]
  );
  if (!room) throw new Error("Room not found.");
  const roomId = String(room.id);

  const rp = await dbGet<{ is_ready: number }>(
    `SELECT is_ready FROM avh_room_players WHERE room_id = ? AND player_id = ?`,
    [roomId, playerId]
  );
  if (!rp) throw new Error("You are not in this room.");

  const next = typeof ready === "boolean" ? (ready ? 1 : 0) : rp.is_ready ? 0 : 1;
  await dbRun(
    `UPDATE avh_room_players SET is_ready = ?, last_heartbeat_at = ? WHERE room_id = ? AND player_id = ?`,
    [next, new Date().toISOString(), roomId, playerId]
  );

  const detail = await getSanitizedRoomState(code, playerId);
  if (!detail) throw new Error("Room not found.");
  return detail;
}

export async function startRoomMatch(
  codeRaw: string,
  hostPlayerId: string
): Promise<RoomDetail> {
  const code = codeRaw.toUpperCase().trim();
  const room = await dbGet<Record<string, unknown>>(
    `SELECT * FROM avh_rooms WHERE code = ?`,
    [code]
  );
  if (!room) throw new Error("Room not found.");
  if (String(room.host_player_id) !== hostPlayerId) {
    throw new Error("Only the host can start the match.");
  }

  const roomId = String(room.id);
  const gameType = String(room.game_type) as GameType;
  const mode = String(room.mode);
  const difficulty = Number(room.difficulty || 2) as DifficultyLevel;

  const players = await dbAll<{ player_id: string }>(
    `SELECT player_id FROM avh_room_players WHERE room_id = ? ORDER BY seat_index ASC`,
    [roomId]
  );
  if (players.length === 0) throw new Error("No players in room.");

  const seed = Math.floor(Math.random() * 900_000_000) + 1000;
  const nowMs = Date.now();
  const countdownEndsAt = new Date(nowMs + 3200).toISOString();
  const startMs = nowMs + 3200;

  let stateObj: Record<string, unknown> = {};
  let startingHp = 100;

  if (gameType === "typeforge") {
    const promptText = generateTypeForgePrompt(seed, difficulty, 28);
    if (mode === "boss") {
      const boss = getBossConfig(seed, difficulty, players.length);
      stateObj = {
        promptText,
        bossName: boss.bossName,
        bossMaxHp: boss.bossMaxHp,
        bossHp: boss.bossHp,
        timeLimitSec: boss.timeLimitSec,
        attacks: [],
      };
    } else {
      stateObj = {
        promptText,
        timeLimitSec: 90,
        attacks: [],
      };
    }
  } else if (gameType === "word_bomb") {
    startingHp = 3;
    const fuseMs = getBaseFuseMs(difficulty, 1);
    const syllable = pickSyllable(seed, 1, difficulty);
    stateObj = {
      turnPlayerId: players[0].player_id,
      turnIndex: 0,
      round: 1,
      currentSyllable: syllable,
      minWordLength: getMinWordLength(difficulty),
      fuseMs,
      fuseEndsAt: new Date(startMs + fuseMs).toISOString(),
      usedWords: [],
      curseActive: false,
      lastEvent: `Match starts with syllable "${syllable}"`,
    };
  } else if (gameType === "cipher_race") {
    const wordLength =
      difficulty === 1 ? 4 : difficulty === 2 ? 5 : difficulty === 5 ? 7 : 6;
    const pool = getCipherTargetsByLength(wordLength);
    const rng = mulberry32(seed);
    const secrets: string[] = [];
    while (secrets.length < 3) {
      const cand = pool[Math.floor(rng() * pool.length)].toUpperCase();
      if (!secrets.includes(cand)) secrets.push(cand);
    }
    stateObj = {
      secrets,
      wordLength,
      totalRounds: 3,
      hardMode: difficulty === 4,
      roundTimeLimitSec: difficulty === 5 ? 45 : 90,
      timeLimitSec: difficulty === 5 ? 150 : 240,
    };
  } else if (gameType === "neural_rush") {
    stateObj = {
      seed,
      timeLimitSec: 60,
      difficulty,
    };
  } else if (gameType === "flash_vocab") {
    stateObj = {
      seed,
      totalQuestions: 15,
      timeLimitSec: 120,
    };
  } else if (gameType === "word_match") {
    stateObj = {
      seed,
      totalBoards: 3,
      timeLimitSec: 110,
    };
  } else if (gameType === "territory_clash") {
    const tiles = generateTerritoryBoard(seed, difficulty);
    stateObj = {
      seed,
      tiles,
      stealEnabled: difficulty >= 3,
      completedLines: [],
      timeLimitSec: 75,
      lastEvent: "Bàn cờ 5×5 đã mở! Bấm ô bất kỳ để chiếm đất!",
    };
  } else if (gameType === "word_tug") {
    const teamBlueIds: string[] = [];
    const teamRedIds: string[] = [];
    players.forEach((p, idx) => {
      if (idx % 2 === 0) teamBlueIds.push(p.player_id);
      else teamRedIds.push(p.player_id);
    });
    stateObj = {
      seed,
      ropePos: 0,
      teamBlueIds,
      teamRedIds,
      timeLimitSec: 60,
      pullLog: [],
      winnerTeam: null,
      lastEvent: "Kéo Co bắt đầu! Đội Xanh 🔵 vs Đội Đỏ 🔴",
    };
  }

  // Reset all room players
  await dbRun(
    `UPDATE avh_room_players
     SET is_alive = 1, progress_pct = 0, score = 0, wpm = 0, accuracy = 100,
         hp = ?, combo = 0, damage_dealt = 0, meta_json = '{}',
         finished_at = NULL, placement = NULL, reward_claimed = 0
     WHERE room_id = ?`,
    [startingHp, roomId]
  );

  await dbRun(
    `UPDATE avh_rooms
     SET status = 'countdown', round_seed = ?, state_json = ?,
         countdown_ends_at = ?, started_at = NULL, ended_at = NULL, updated_at = ?
     WHERE id = ?`,
    [seed, JSON.stringify(stateObj), countdownEndsAt, new Date(nowMs).toISOString(), roomId]
  );

  const detail = await getSanitizedRoomState(code, hostPlayerId);
  if (!detail) throw new Error("Failed to start room.");
  return detail;
}

export async function rematchRoom(
  codeRaw: string,
  hostPlayerId: string
): Promise<RoomDetail> {
  const code = codeRaw.toUpperCase().trim();
  const room = await dbGet<Record<string, unknown>>(
    `SELECT * FROM avh_rooms WHERE code = ?`,
    [code]
  );
  if (!room) throw new Error("Room not found.");
  if (String(room.host_player_id) !== hostPlayerId) {
    throw new Error("Only the host can reset the lobby.");
  }

  const roomId = String(room.id);
  const now = new Date().toISOString();
  await dbRun(
    `UPDATE avh_rooms
     SET status = 'waiting', state_json = '{}', countdown_ends_at = NULL,
         started_at = NULL, ended_at = NULL, updated_at = ?
     WHERE id = ?`,
    [now, roomId]
  );
  await dbRun(
    `UPDATE avh_room_players
     SET is_ready = CASE WHEN player_id = ? THEN 1 ELSE 0 END,
         is_alive = 1, progress_pct = 0, score = 0, wpm = 0, accuracy = 100,
         hp = 100, combo = 0, damage_dealt = 0, meta_json = '{}',
         finished_at = NULL, placement = NULL, reward_claimed = 0
     WHERE room_id = ?`,
    [hostPlayerId, roomId]
  );

  const detail = await getSanitizedRoomState(code, hostPlayerId);
  if (!detail) throw new Error("Room not found.");
  return detail;
}

export async function addRoomChat(
  codeRaw: string,
  playerId: string,
  displayName: string,
  messageRaw: string
): Promise<RoomChatMessage> {
  const code = codeRaw.toUpperCase().trim();
  const room = await dbGet<{ id: string }>(`SELECT id FROM avh_rooms WHERE code = ?`, [code]);
  if (!room) throw new Error("Room not found.");

  const message = messageRaw.trim().slice(0, 160);
  if (!message) throw new Error("Empty message.");

  const id = generateId("msg");
  const now = new Date().toISOString();
  await dbRun(
    `INSERT INTO avh_room_chat (id, room_id, player_id, display_name, message, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, room.id, playerId, displayName, message, now]
  );

  return { id, playerId, displayName, message, createdAt: now };
}

function rankRoomPlayers(
  gameType: GameType,
  mode: string,
  players: Record<string, unknown>[],
  stateObj?: Record<string, unknown>
): Record<string, unknown>[] {
  const copy = [...players];
  if (gameType === "word_tug") {
    const ropePos = Number(stateObj?.ropePos || 0);
    const blueIds = new Set(
      Array.isArray(stateObj?.teamBlueIds) ? (stateObj!.teamBlueIds as string[]) : []
    );
    const winnerTeam =
      stateObj?.winnerTeam === "blue"
        ? "blue"
        : stateObj?.winnerTeam === "red"
        ? "red"
        : ropePos < 0
        ? "blue"
        : ropePos > 0
        ? "red"
        : "draw";
    copy.sort((a, b) => {
      if (winnerTeam !== "draw") {
        const aWin = (blueIds.has(String(a.player_id)) ? "blue" : "red") === winnerTeam ? 1 : 0;
        const bWin = (blueIds.has(String(b.player_id)) ? "blue" : "red") === winnerTeam ? 1 : 0;
        if (aWin !== bWin) return bWin - aWin;
      }
      return Number(b.score || 0) - Number(a.score || 0);
    });
    return copy;
  }
  if (gameType === "typeforge") {
    if (mode === "boss") {
      copy.sort((a, b) => Number(b.damage_dealt || 0) - Number(a.damage_dealt || 0));
    } else if (mode === "battle") {
      copy.sort((a, b) => {
        const aliveDiff = Number(Boolean(b.is_alive)) - Number(Boolean(a.is_alive));
        if (aliveDiff !== 0) return aliveDiff;
        const hpDiff = Number(b.hp || 0) - Number(a.hp || 0);
        if (hpDiff !== 0) return hpDiff;
        return Number(b.progress_pct || 0) - Number(a.progress_pct || 0);
      });
    } else {
      copy.sort((a, b) => {
        const af = a.finished_at ? new Date(String(a.finished_at)).getTime() : Infinity;
        const bf = b.finished_at ? new Date(String(b.finished_at)).getTime() : Infinity;
        if (af !== bf) return af - bf;
        const prog = Number(b.progress_pct || 0) - Number(a.progress_pct || 0);
        if (prog !== 0) return prog;
        return Number(b.wpm || 0) - Number(a.wpm || 0);
      });
    }
  } else if (gameType === "word_bomb") {
    copy.sort((a, b) => {
      const aliveDiff = Number(Boolean(b.is_alive)) - Number(Boolean(a.is_alive));
      if (aliveDiff !== 0) return aliveDiff;
      const hpDiff = Number(b.hp || 0) - Number(a.hp || 0);
      if (hpDiff !== 0) return hpDiff;
      return Number(b.score || 0) - Number(a.score || 0);
    });
  } else if (
    gameType === "cipher_race" ||
    gameType === "flash_vocab" ||
    gameType === "word_match" ||
    gameType === "territory_clash"
  ) {
    copy.sort((a, b) => {
      const scoreDiff = Number(b.score || 0) - Number(a.score || 0);
      if (scoreDiff !== 0) return scoreDiff;
      const progDiff = Number(b.progress_pct || 0) - Number(a.progress_pct || 0);
      if (progDiff !== 0) return progDiff;
      const af = a.finished_at ? new Date(String(a.finished_at)).getTime() : Infinity;
      const bf = b.finished_at ? new Date(String(b.finished_at)).getTime() : Infinity;
      return af - bf;
    });
  } else {
    copy.sort((a, b) => {
      const aliveDiff = Number(Boolean(b.is_alive)) - Number(Boolean(a.is_alive));
      if (aliveDiff !== 0) return aliveDiff;
      return Number(b.score || 0) - Number(a.score || 0);
    });
  }
  return copy;
}

async function finalizeRoomMatch(
  room: Record<string, unknown>,
  stateObj: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const roomId = String(room.id);
  const code = String(room.code);
  const gameType = String(room.game_type) as GameType;
  const mode = String(room.mode);
  const difficulty = Number(room.difficulty || 2) as DifficultyLevel;
  const now = new Date().toISOString();
  const startedMs = room.started_at
    ? new Date(String(room.started_at)).getTime()
    : Date.now() - 20_000;
  const elapsedMs = Math.max(2000, Date.now() - startedMs);

  const rawPlayers = await dbAll<Record<string, unknown>>(
    `SELECT * FROM avh_room_players WHERE room_id = ?`,
    [roomId]
  );

  const ranked = rankRoomPlayers(gameType, mode, rawPlayers, stateObj);
  const rewardsByPlayer: Record<string, RewardBreakdown> =
    (stateObj.rewardsByPlayer as Record<string, RewardBreakdown>) || {};

  for (let i = 0; i < ranked.length; i++) {
    const p = ranked[i];
    const pid = String(p.player_id);
    const placement = i + 1;

    if (!Boolean(p.reward_claimed)) {
      const reward = await commitMatchReward({
        playerId: pid,
        roomCode: code,
        gameType,
        mode,
        difficulty,
        isMultiplayer: ranked.length >= 2,
        placement,
        totalPlayers: ranked.length,
        score: Number(p.score || p.damage_dealt || p.wpm || 0),
        wpm: Number(p.wpm || 0),
        accuracy: Number(p.accuracy || 100),
        elapsedMs,
        streak: Number(p.combo || 0),
      });
      rewardsByPlayer[pid] = reward;

      await dbRun(
        `UPDATE avh_room_players SET placement = ?, reward_claimed = 1 WHERE room_id = ? AND player_id = ?`,
        [placement, roomId, pid]
      );
    }
  }

  const updatedState = {
    ...stateObj,
    rewardsByPlayer,
  };

  await dbRun(
    `UPDATE avh_rooms SET status = 'finished', ended_at = ?, state_json = ?, updated_at = ? WHERE id = ?`,
    [now, JSON.stringify(updatedState), now, roomId]
  );

  return updatedState;
}

async function advanceAuthoritativeRoomState(
  room: Record<string, unknown>
): Promise<{ room: Record<string, unknown>; stateObj: Record<string, unknown> }> {
  const roomId = String(room.id);
  let status = String(room.status) as RoomStatus;
  let stateObj = safeParseJson<Record<string, unknown>>(room.state_json, {});
  const gameType = String(room.game_type) as GameType;
  const mode = String(room.mode);
  const difficulty = Number(room.difficulty || 2) as DifficultyLevel;
  const nowMs = Date.now();

  if (status === "countdown" && room.countdown_ends_at) {
    const endsMs = new Date(String(room.countdown_ends_at)).getTime();
    if (nowMs >= endsMs) {
      const startedAt = new Date(nowMs).toISOString();
      if (gameType === "word_bomb") {
        const fuseMs = Number(stateObj.fuseMs || getBaseFuseMs(difficulty, 1));
        stateObj = {
          ...stateObj,
          fuseEndsAt: new Date(nowMs + fuseMs).toISOString(),
        };
      }
      await dbRun(
        `UPDATE avh_rooms SET status = 'playing', started_at = ?, state_json = ?, updated_at = ? WHERE id = ?`,
        [startedAt, JSON.stringify(stateObj), startedAt, roomId]
      );
      room = { ...room, status: "playing", started_at: startedAt };
      status = "playing";
    }
  }

  if (status === "playing") {
    const players = await dbAll<Record<string, unknown>>(
      `SELECT * FROM avh_room_players WHERE room_id = ? ORDER BY seat_index ASC`,
      [roomId]
    );

    // Check Word Bomb authoritative fuse expiration
    if (gameType === "word_bomb" && stateObj.fuseEndsAt) {
      const fuseEnd = new Date(String(stateObj.fuseEndsAt)).getTime();
      if (nowMs >= fuseEnd) {
        const turnPid = String(stateObj.turnPlayerId || "");
        const holder = players.find((p) => String(p.player_id) === turnPid);
        let explodedName = "Player";
        if (holder && Boolean(holder.is_alive)) {
          const pRow = await dbGet<{ display_name: string }>(
            `SELECT display_name FROM avh_players WHERE id = ?`,
            [turnPid]
          );
          explodedName = pRow?.display_name || "Player";
          const nextHp = Math.max(0, Number(holder.hp || 1) - 1);
          const nextAlive = nextHp > 0 ? 1 : 0;
          await dbRun(
            `UPDATE avh_room_players SET hp = ?, is_alive = ?, combo = 0 WHERE room_id = ? AND player_id = ?`,
            [nextHp, nextAlive, roomId, turnPid]
          );
          holder.hp = nextHp;
          holder.is_alive = nextAlive;
        }

        const alivePlayers = players.filter((p) => Boolean(p.is_alive));
        const shouldEnd =
          players.length >= 2 ? alivePlayers.length <= 1 : alivePlayers.length === 0;

        if (shouldEnd) {
          stateObj = {
            ...stateObj,
            lastEvent: `BOOM! ${explodedName} ran out of time!`,
          };
          stateObj = await finalizeRoomMatch(room, stateObj);
          room = { ...room, status: "finished" };
        } else {
          const nextRound = Number(stateObj.round || 1) + 1;
          const prevIdx = Number(stateObj.turnIndex || 0);
          let nextIdx = prevIdx;
          for (let step = 1; step <= players.length; step++) {
            const idx = (prevIdx + step) % players.length;
            if (Boolean(players[idx].is_alive)) {
              nextIdx = idx;
              break;
            }
          }
          const nextFuseMs = getBaseFuseMs(difficulty, nextRound);
          const nextSyllable = pickSyllable(
            Number(room.round_seed || 1),
            nextRound,
            difficulty
          );
          stateObj = {
            ...stateObj,
            turnPlayerId: String(players[nextIdx].player_id),
            turnIndex: nextIdx,
            round: nextRound,
            currentSyllable: nextSyllable,
            fuseMs: nextFuseMs,
            fuseEndsAt: new Date(nowMs + nextFuseMs).toISOString(),
            curseActive: false,
            lastEvent: `BOOM! ${explodedName} lost a heart! Next: "${nextSyllable}"`,
          };
          await dbRun(
            `UPDATE avh_rooms SET state_json = ?, updated_at = ? WHERE id = ?`,
            [JSON.stringify(stateObj), new Date(nowMs).toISOString(), roomId]
          );
        }
      }
    }

    // Check time limits / completion for other games
    if (String(room.status) === "playing") {
      const timeLimitSec = Number(stateObj.timeLimitSec || 0);
      const startedMs = room.started_at
        ? new Date(String(room.started_at)).getTime()
        : nowMs;
      const timedOut = timeLimitSec > 0 && nowMs - startedMs >= timeLimitSec * 1000;

      const allFinished =
        players.length > 0 && players.every((p) => Boolean(p.finished_at));
      const bossDead =
        gameType === "typeforge" &&
        mode === "boss" &&
        Number(stateObj.bossHp ?? 1) <= 0;
      const battleEnded =
        (gameType === "typeforge" && mode === "battle" || gameType === "neural_rush" && players.length >= 2) &&
        players.filter((p) => Boolean(p.is_alive)).length <= (players.length >= 2 ? 1 : 0);
      const tugEnded =
        gameType === "word_tug" &&
        (Number(stateObj.ropePos || 0) <= -100 || Number(stateObj.ropePos || 0) >= 100);
      const territoryFull =
        gameType === "territory_clash" &&
        !Boolean(stateObj.stealEnabled) &&
        Array.isArray(stateObj.tiles) &&
        (stateObj.tiles as TerritoryTile[]).every((t) => Boolean(t.ownerId));

      if (timedOut || allFinished || bossDead || battleEnded || tugEnded || territoryFull) {
        stateObj = await finalizeRoomMatch(room, stateObj);
        room = { ...room, status: "finished" };
      }
    }
  }

  return { room, stateObj };
}

export async function getSanitizedRoomState(
  codeRaw: string,
  viewerId?: string | null
): Promise<RoomDetail | null> {
  const code = codeRaw.toUpperCase().trim();
  const initialRoom = await dbGet<Record<string, unknown>>(
    `SELECT * FROM avh_rooms WHERE code = ?`,
    [code]
  );
  if (!initialRoom) return null;

  const { room, stateObj } = await advanceAuthoritativeRoomState(initialRoom);
  const roomId = String(room.id);
  const gameType = String(room.game_type) as GameType;

  const playerRows = await dbAll<Record<string, unknown>>(
    `SELECT rp.*, p.display_name, p.avatar_id, p.accent_color, p.frame_id,
            p.title_id, p.level, p.is_guest, p.global_rp,
            gs.rank_points AS game_rp
     FROM avh_room_players rp
     JOIN avh_players p ON p.id = rp.player_id
     LEFT JOIN avh_player_game_stats gs
       ON gs.player_id = rp.player_id AND gs.game_type = ?
     WHERE rp.room_id = ?
     ORDER BY rp.seat_index ASC`,
    [gameType, roomId]
  );

  const chatRows = await dbAll<Record<string, unknown>>(
    `SELECT id, player_id, display_name, message, created_at
     FROM avh_room_chat
     WHERE room_id = ?
     ORDER BY created_at DESC
     LIMIT 35`,
    [roomId]
  );

  const players: RoomPlayerView[] = playerRows.map((r) => {
    const meta = safeParseJson<Record<string, unknown>>(r.meta_json, {});
    // For Cipher Race, strip letter guesses for OTHER players so rivals only see tile colors!
    let sanitizedMeta = meta;
    if (gameType === "cipher_race" && String(r.player_id) !== viewerId) {
      const rounds = Array.isArray(meta.rounds)
        ? (meta.rounds as Record<string, unknown>[]).map((rd) => ({
            colors: rd.colors || [],
            solved: Boolean(rd.solved),
            failed: Boolean(rd.failed),
          }))
        : [];
      sanitizedMeta = { ...meta, rounds };
    }

    const rpVal = Number(r.game_rp ?? r.global_rp ?? 1000);
    return {
      playerId: String(r.player_id),
      displayName: String(r.display_name),
      avatarId: String(r.avatar_id || "cyber-fox"),
      accentColor: String(r.accent_color || "#22d3ee"),
      frameId: String(r.frame_id || "frame-default"),
      titleId: String(r.title_id || "title-rookie"),
      level: Number(r.level || 1),
      isGuest: Boolean(r.is_guest),
      rank: getRankInfo(rpVal),
      seatIndex: Number(r.seat_index || 0),
      isReady: Boolean(r.is_ready),
      isAlive: Boolean(r.is_alive),
      progressPct: Number(r.progress_pct || 0),
      score: Number(r.score || 0),
      wpm: Number(r.wpm || 0),
      accuracy: Number(r.accuracy || 100),
      hp: Number(r.hp || 0),
      combo: Number(r.combo || 0),
      damageDealt: Number(r.damage_dealt || 0),
      meta: sanitizedMeta,
      finishedAt: r.finished_at ? String(r.finished_at) : null,
      placement: r.placement !== null && r.placement !== undefined ? Number(r.placement) : null,
    };
  });

  // Never leak Cipher Race secret words to clients!
  const publicState = { ...stateObj };
  if (gameType === "cipher_race") {
    const rawSecrets = Array.isArray(publicState.secrets)
      ? (publicState.secrets as string[])
      : [];
    delete publicState.secrets;
    if (String(room.status) === "finished") {
      publicState.revealedSecrets = rawSecrets;
    }
  }

  return {
    id: roomId,
    code: String(room.code),
    name: String(room.name),
    gameType,
    mode: String(room.mode),
    difficulty: Number(room.difficulty || 2) as DifficultyLevel,
    isPublic: Boolean(room.is_public),
    maxPlayers: Number(room.max_players || 8),
    hostPlayerId: String(room.host_player_id),
    status: String(room.status) as RoomStatus,
    roundSeed: Number(room.round_seed || 0),
    config: safeParseJson<Record<string, unknown>>(room.config_json, {}),
    state: publicState,
    countdownEndsAt: room.countdown_ends_at ? String(room.countdown_ends_at) : null,
    startedAt: room.started_at ? String(room.started_at) : null,
    endedAt: room.ended_at ? String(room.ended_at) : null,
    serverNow: new Date().toISOString(),
    players,
    chat: chatRows.reverse().map((c) => ({
      id: String(c.id),
      playerId: String(c.player_id),
      displayName: String(c.display_name),
      message: String(c.message),
      createdAt: String(c.created_at),
    })),
    rewardsByPlayer: stateObj.rewardsByPlayer as Record<string, RewardBreakdown> | undefined,
  };
}

export async function handleRoomAction(
  codeRaw: string,
  playerId: string,
  action: Record<string, unknown>
): Promise<{ ok: boolean; error?: string; result?: Record<string, unknown>; room: RoomDetail }> {
  const code = codeRaw.toUpperCase().trim();
  const initialRoom = await dbGet<Record<string, unknown>>(
    `SELECT * FROM avh_rooms WHERE code = ?`,
    [code]
  );
  if (!initialRoom) throw new Error("Room not found.");

  const { room, stateObj } = await advanceAuthoritativeRoomState(initialRoom);
  if (String(room.status) !== "playing") {
    const view = await getSanitizedRoomState(code, playerId);
    return { ok: false, error: "Match is not active.", room: view! };
  }

  const roomId = String(room.id);
  const gameType = String(room.game_type) as GameType;
  const mode = String(room.mode);
  const difficulty = Number(room.difficulty || 2) as DifficultyLevel;
  const nowIso = new Date().toISOString();
  const type = String(action.type || "");

  const rpRow = await dbGet<Record<string, unknown>>(
    `SELECT * FROM avh_room_players WHERE room_id = ? AND player_id = ?`,
    [roomId, playerId]
  );
  if (!rpRow) throw new Error("Player not in room.");

  // === TYPEFORGE ===
  if (gameType === "typeforge") {
    if (type === "progress" || type === "finish") {
      const progressPct = Math.min(100, Math.max(0, Number(action.progressPct || 0)));
      const wpm = Math.min(240, Math.max(0, Number(action.wpm || 0)));
      const accuracy = Math.min(100, Math.max(0, Number(action.accuracy || 100)));
      const combo = Math.max(0, Math.floor(Number(action.combo || 0)));
      const hp = Math.max(0, Math.min(100, Number(action.hp ?? rpRow.hp ?? 100)));
      const score = Math.max(0, Number(action.score ?? Math.round(wpm * (accuracy / 100) * 10)));
      const dmg = Math.max(0, Number(action.damageDelta || 0));
      const nextDmgTotal = Number(rpRow.damage_dealt || 0) + dmg;
      const isAlive = hp > 0 ? 1 : 0;
      const finishedAt =
        type === "finish" || progressPct >= 100
          ? rpRow.finished_at
            ? String(rpRow.finished_at)
            : nowIso
          : null;

      await dbRun(
        `UPDATE avh_room_players
         SET progress_pct = ?, wpm = ?, accuracy = ?, combo = ?, hp = ?,
             is_alive = ?, score = ?, damage_dealt = ?, finished_at = ?, last_heartbeat_at = ?
         WHERE room_id = ? AND player_id = ?`,
        [progressPct, wpm, accuracy, combo, hp, isAlive, score, nextDmgTotal, finishedAt, nowIso, roomId, playerId]
      );

      if (mode === "boss" && dmg > 0) {
        const curBossHp = Number(stateObj.bossHp ?? stateObj.bossMaxHp ?? 1000);
        const nextBossHp = Math.max(0, Math.round(curBossHp - dmg));
        const nextState = { ...stateObj, bossHp: nextBossHp };
        await dbRun(
          `UPDATE avh_rooms SET state_json = ?, updated_at = ? WHERE id = ?`,
          [JSON.stringify(nextState), nowIso, roomId]
        );
      }
    } else if (type === "attack" && mode === "battle") {
      const targetId = String(action.targetPlayerId || "");
      const word = pickBombAttackWord(Date.now() + Math.floor(Math.random() * 9999));
      const attacks = Array.isArray(stateObj.attacks)
        ? (stateObj.attacks as Record<string, unknown>[])
        : [];
      attacks.push({
        id: generateId("atk"),
        fromPlayerId: playerId,
        targetPlayerId: targetId,
        word,
        damage: 18,
        createdAt: nowIso,
      });
      const trimmed = attacks.slice(-24);
      await dbRun(
        `UPDATE avh_rooms SET state_json = ?, updated_at = ? WHERE id = ?`,
        [JSON.stringify({ ...stateObj, attacks: trimmed }), nowIso, roomId]
      );
    } else if (type === "clear_attack" && mode === "battle") {
      const atkId = String(action.attackId || "");
      const attacks = Array.isArray(stateObj.attacks)
        ? (stateObj.attacks as Record<string, unknown>[]).filter((a) => a.id !== atkId)
        : [];
      await dbRun(
        `UPDATE avh_rooms SET state_json = ?, updated_at = ? WHERE id = ?`,
        [JSON.stringify({ ...stateObj, attacks }), nowIso, roomId]
      );
    }
  }

  // === WORD BOMB ===
  if (gameType === "word_bomb" && type === "submit_word") {
    const turnPid = String(stateObj.turnPlayerId || "");
    if (turnPid !== playerId) {
      const view = await getSanitizedRoomState(code, playerId);
      return { ok: false, error: "Not your turn!", room: view! };
    }
    const word = String(action.word || "").toLowerCase().trim();
    const syllable = String(stateObj.currentSyllable || "").toLowerCase();
    const minLen = Number(stateObj.minWordLength || getMinWordLength(difficulty));
    const usedWords = Array.isArray(stateObj.usedWords)
      ? (stateObj.usedWords as string[])
      : [];

    if (!/^[a-z]+$/.test(word) || word.length < minLen) {
      const view = await getSanitizedRoomState(code, playerId);
      return { ok: false, error: `Word must be at least ${minLen} letters.`, room: view! };
    }
    if (!word.includes(syllable)) {
      const view = await getSanitizedRoomState(code, playerId);
      return { ok: false, error: `Must contain "${syllable.toUpperCase()}"`, room: view! };
    }
    if (usedWords.includes(word)) {
      const view = await getSanitizedRoomState(code, playerId);
      return { ok: false, error: `"${word.toUpperCase()}" was already used!`, room: view! };
    }
    if (!isValidEnglishWordServer(word)) {
      const view = await getSanitizedRoomState(code, playerId);
      return { ok: false, error: `"${word.toUpperCase()}" chưa có trong từ điển.`, room: view! };
    }

    const isCurseWord = word.length >= 9;
    const pts = word.length * 15 + (isCurseWord ? 60 : 0);
    const meta = safeParseJson<Record<string, unknown>>(rpRow.meta_json, {});
    const usedLetters = new Set<string>(
      Array.isArray(meta.letters) ? (meta.letters as string[]) : []
    );
    for (const ch of word.toUpperCase()) {
      if (ch >= "A" && ch <= "Z") usedLetters.add(ch);
    }
    let nextHp = Number(rpRow.hp || 3);
    let bonusMsg = "";
    if (usedLetters.size >= 26) {
      usedLetters.clear();
      nextHp = Math.min(4, nextHp + 1);
      bonusMsg = " +1♥ A–Z Bonus!";
    }

    await dbRun(
      `UPDATE avh_room_players
       SET score = ?, combo = ?, hp = ?, meta_json = ?, last_heartbeat_at = ?
       WHERE room_id = ? AND player_id = ?`,
      [
        Number(rpRow.score || 0) + pts,
        Number(rpRow.combo || 0) + 1,
        nextHp,
        JSON.stringify({ letters: Array.from(usedLetters), lastWord: word.toUpperCase() }),
        nowIso,
        roomId,
        playerId,
      ]
    );

    const allPlayers = await dbAll<Record<string, unknown>>(
      `SELECT player_id, is_alive FROM avh_room_players WHERE room_id = ? ORDER BY seat_index ASC`,
      [roomId]
    );
    const nextRound = Number(stateObj.round || 1) + 1;
    const prevIdx = Number(stateObj.turnIndex || 0);
    let nextIdx = prevIdx;
    for (let step = 1; step <= allPlayers.length; step++) {
      const idx = (prevIdx + step) % allPlayers.length;
      if (Boolean(allPlayers[idx].is_alive)) {
        nextIdx = idx;
        break;
      }
    }
    let nextFuseMs = getBaseFuseMs(difficulty, nextRound);
    if (isCurseWord) {
      nextFuseMs = Math.max(3200, Math.round(nextFuseMs * 0.72));
    }
    const nextSyllable = pickSyllable(Number(room.round_seed || 1), nextRound, difficulty);
    const nextState = {
      ...stateObj,
      turnPlayerId: String(allPlayers[nextIdx].player_id),
      turnIndex: nextIdx,
      round: nextRound,
      currentSyllable: nextSyllable,
      fuseMs: nextFuseMs,
      fuseEndsAt: new Date(Date.now() + nextFuseMs).toISOString(),
      usedWords: [...usedWords, word].slice(-120),
      curseActive: isCurseWord,
      lastEvent: `${word.toUpperCase()} (+${pts})${isCurseWord ? " — CURSE SENT!" : ""}${bonusMsg}`,
    };

    await dbRun(
      `UPDATE avh_rooms SET state_json = ?, updated_at = ? WHERE id = ?`,
      [JSON.stringify(nextState), nowIso, roomId]
    );
    const view = await getSanitizedRoomState(code, playerId);
    return { ok: true, result: { accepted: word.toUpperCase(), points: pts, curse: isCurseWord }, room: view! };
  }

  // === CIPHER RACE ===
  if (gameType === "cipher_race" && type === "guess") {
    const secrets = Array.isArray(stateObj.secrets)
      ? (stateObj.secrets as string[])
      : [];
    const wordLen = Number(stateObj.wordLength || 5);
    const guess = String(action.word || "").toUpperCase().trim();
    if (guess.length !== wordLen || !/^[A-Z]+$/.test(guess)) {
      const view = await getSanitizedRoomState(code, playerId);
      return { ok: false, error: `Enter a ${wordLen}-letter English word.`, room: view! };
    }
    if (!isValidEnglishWordServer(guess)) {
      const view = await getSanitizedRoomState(code, playerId);
      return { ok: false, error: `"${guess}" chưa có trong từ điển.`, room: view! };
    }

    const meta = safeParseJson<Record<string, unknown>>(rpRow.meta_json, {});
    const rounds = Array.isArray(meta.rounds)
      ? (meta.rounds as {
          guesses: string[];
          colors: ("G" | "Y" | "B")[][];
          solved: boolean;
          failed: boolean;
          revealed?: string;
        }[])
      : [];

    let roundIdx = rounds.findIndex((r) => !r.solved && !r.failed);
    if (roundIdx === -1) roundIdx = rounds.length;
    if (roundIdx >= secrets.length) {
      const view = await getSanitizedRoomState(code, playerId);
      return { ok: false, error: "All rounds completed.", room: view! };
    }

    if (!rounds[roundIdx]) {
      rounds[roundIdx] = { guesses: [], colors: [], solved: false, failed: false };
    }
    const curRound = rounds[roundIdx];

    // Hard Mode constraint on Difficulty 4
    if (Boolean(stateObj.hardMode) && curRound.guesses.length > 0) {
      const prevG = curRound.guesses[curRound.guesses.length - 1];
      const prevC = curRound.colors[curRound.colors.length - 1];
      for (let i = 0; i < prevC.length; i++) {
        if (prevC[i] === "G" && guess[i] !== prevG[i]) {
          const view = await getSanitizedRoomState(code, playerId);
          return {
            ok: false,
            error: `Hard Mode: Position ${i + 1} must be ${prevG[i]}.`,
            room: view!,
          };
        }
        if (prevC[i] === "Y" && !guess.includes(prevG[i])) {
          const view = await getSanitizedRoomState(code, playerId);
          return {
            ok: false,
            error: `Hard Mode: Guess must include ${prevG[i]}.`,
            room: view!,
          };
        }
      }
    }

    const secret = secrets[roundIdx];
    const evalColors = evaluateCipherGuess(guess, secret);
    curRound.guesses.push(guess);
    curRound.colors.push(evalColors);

    let gainedScore = 0;
    if (guess === secret) {
      curRound.solved = true;
      curRound.revealed = secret;
      gainedScore = Math.max(120, 420 - (curRound.guesses.length - 1) * 55);
    } else if (curRound.guesses.length >= 6) {
      curRound.failed = true;
      curRound.revealed = secret;
    }

    const completedCount = rounds.filter((r) => r.solved || r.failed).length;
    const progressPct = Math.round((completedCount / secrets.length) * 100);
    const nextScore = Number(rpRow.score || 0) + gainedScore;
    const finishedAt = completedCount >= secrets.length ? nowIso : null;

    await dbRun(
      `UPDATE avh_room_players
       SET score = ?, progress_pct = ?, meta_json = ?, finished_at = ?, last_heartbeat_at = ?
       WHERE room_id = ? AND player_id = ?`,
      [nextScore, progressPct, JSON.stringify({ rounds }), finishedAt, nowIso, roomId, playerId]
    );

    const view = await getSanitizedRoomState(code, playerId);
    return {
      ok: true,
      result: {
        colors: evalColors,
        solved: curRound.solved,
        failed: curRound.failed,
        revealed: curRound.revealed,
        roundIdx,
      },
      room: view!,
    };
  }

  // === FLASH VOCAB / WORD MATCH ===
  if (
    (gameType === "flash_vocab" && type === "quiz_progress") ||
    (gameType === "word_match" && type === "match_progress")
  ) {
    const score = Math.max(0, Math.round(Number(action.score || 0)));
    const progressPct = Math.min(100, Math.max(0, Math.round(Number(action.progressPct || 0))));
    const accuracy = Math.min(100, Math.max(0, Number(action.accuracy ?? 100)));
    const combo = Math.max(0, Math.round(Number(action.combo || 0)));
    const finishedAt =
      progressPct >= 100 || Boolean(action.finished)
        ? rpRow.finished_at
          ? String(rpRow.finished_at)
          : nowIso
        : null;

    await dbRun(
      `UPDATE avh_room_players
       SET score = ?, progress_pct = ?, accuracy = ?, combo = ?, finished_at = ?, last_heartbeat_at = ?
       WHERE room_id = ? AND player_id = ?`,
      [score, progressPct, accuracy, combo, finishedAt, nowIso, roomId, playerId]
    );
  }

  // === TERRITORY CLASH (5x5 SHARED BOARD) ===
  if (gameType === "territory_clash" && type === "claim_tile") {
    const tileIndex = Number(action.tileIndex);
    const answerIdx = Number(action.answerIdx);
    const tiles = Array.isArray(stateObj.tiles)
      ? ([...(stateObj.tiles as TerritoryTile[])])
      : [];
    const tile = tiles[tileIndex];
    if (!tile) {
      const view = await getSanitizedRoomState(code, playerId);
      return { ok: false, error: "Ô không hợp lệ.", room: view! };
    }
    const stealEnabled = Boolean(stateObj.stealEnabled);
    if (tile.ownerId && tile.ownerId === playerId) {
      const view = await getSanitizedRoomState(code, playerId);
      return { ok: false, error: "Bạn đã sở hữu ô này rồi.", room: view! };
    }
    if (tile.ownerId && !stealEnabled) {
      const view = await getSanitizedRoomState(code, playerId);
      return { ok: false, error: "Ô này đã bị đối thủ chiếm!", room: view! };
    }
    if (answerIdx !== tile.correctIdx) {
      const view = await getSanitizedRoomState(code, playerId);
      return {
        ok: false,
        error: `Sai rồi! "${tile.en}" = "${tile.vi}". Ô tạm khóa 2 giây.`,
        result: { correctVi: tile.vi },
        room: view!,
      };
    }

    const pInfo = await dbGet<{
      display_name: string;
      avatar_id: string;
      accent_color: string;
    }>(
      `SELECT display_name, avatar_id, accent_color FROM avh_players WHERE id = ?`,
      [playerId]
    );
    const wasStolen = Boolean(tile.ownerId);
    const emoji = getAvatarMeta(pInfo?.avatar_id || "cyber-fox").emoji;
    const ownerName = pInfo?.display_name || "Player";
    const ownerColor = pInfo?.accent_color || "#22d3ee";

    tiles[tileIndex] = {
      ...tile,
      ownerId: playerId,
      ownerColor,
      ownerEmoji: emoji,
      ownerName,
    };

    let gained = tile.isCrown ? 160 : 80;
    if (wasStolen) gained += 40;

    // Check 12 Bingo lines
    const completedLines = Array.isArray(stateObj.completedLines)
      ? [...(stateObj.completedLines as { key: string; ownerId: string; ownerName: string }[])]
      : [];
    let bingoCount = 0;
    for (let li = 0; li < BINGO_LINES.length; li++) {
      const lineKey = `${playerId}-${li}`;
      if (completedLines.some((l) => l.key === lineKey)) continue;
      if (BINGO_LINES[li].every((idx) => tiles[idx]?.ownerId === playerId)) {
        completedLines.push({ key: lineKey, ownerId: playerId, ownerName });
        bingoCount++;
        gained += 250;
      }
    }

    const ownedCount = tiles.filter((t) => t.ownerId === playerId).length;
    const nextScore = Number(rpRow.score || 0) + gained;
    const nextCombo = Number(rpRow.combo || 0) + 1;

    await dbRun(
      `UPDATE avh_room_players
       SET score = ?, progress_pct = ?, combo = ?, last_heartbeat_at = ?
       WHERE room_id = ? AND player_id = ?`,
      [nextScore, Math.round((ownedCount / 25) * 100), nextCombo, nowIso, roomId, playerId]
    );

    const lastEvent = bingoCount > 0
      ? `🎉 BINGO! ${ownerName} nối 5 ô (+250 đ)!`
      : wasStolen
      ? `⚔️ ${ownerName} cướp ô "${tile.en}" (${tile.vi})!`
      : `${emoji} ${ownerName} chiếm "${tile.en}" = ${tile.vi}`;

    const nextState = {
      ...stateObj,
      tiles,
      completedLines,
      lastEvent,
    };
    await dbRun(
      `UPDATE avh_rooms SET state_json = ?, updated_at = ? WHERE id = ?`,
      [JSON.stringify(nextState), nowIso, roomId]
    );

    const view = await getSanitizedRoomState(code, playerId);
    return { ok: true, result: { gained, bingoCount, tileVi: tile.vi }, room: view! };
  }

  // === WORD TUG (SHARED TUG-OF-WAR ROPE) ===
  if (gameType === "word_tug" && type === "tug_pull") {
    const correct = Boolean(action.correct);
    const wordEn = String(action.wordEn || "").slice(0, 24);
    const blueIds = Array.isArray(stateObj.teamBlueIds)
      ? (stateObj.teamBlueIds as string[])
      : [];
    const isBlue = blueIds.includes(playerId);
    const dir = isBlue ? -1 : 1; // Blue pulls left (-100), Red pulls right (+100)
    const prevRope = Number(stateObj.ropePos || 0);

    const pInfo = await dbGet<{ display_name: string }>(
      `SELECT display_name FROM avh_players WHERE id = ?`,
      [playerId]
    );
    const pName = pInfo?.display_name || "Player";

    let nextCombo = Number(rpRow.combo || 0);
    let nextScore = Number(rpRow.score || 0);
    let delta = 0;
    let pullMsg = "";

    if (correct) {
      nextCombo += 1;
      const overdrive = nextCombo >= 3;
      const strength = Math.min(18, (8 + Math.min(6, nextCombo)) * (overdrive ? 1.5 : 1));
      delta = dir * Math.round(strength);
      nextScore += Math.round(strength * 14);
      pullMsg = `${isBlue ? "🔵" : "🔴"} ${pName} kéo ${overdrive ? "BẠO KÍCH " : ""}${Math.round(strength)}% (${wordEn})`;
    } else {
      nextCombo = 0;
      delta = -dir * 5;
      pullMsg = `💦 ${pName} trượt chân! Tụt 5%`;
    }

    const nextRope = Math.max(-100, Math.min(100, prevRope + delta));
    const winnerTeam = nextRope <= -100 ? "blue" : nextRope >= 100 ? "red" : null;
    const pullLog = [
      pullMsg,
      ...(Array.isArray(stateObj.pullLog) ? (stateObj.pullLog as string[]) : []),
    ].slice(0, 6);

    await dbRun(
      `UPDATE avh_room_players
       SET score = ?, combo = ?, progress_pct = ?, last_heartbeat_at = ?
       WHERE room_id = ? AND player_id = ?`,
      [
        nextScore,
        nextCombo,
        Math.min(100, Math.round(isBlue ? Math.max(0, -nextRope) : Math.max(0, nextRope))),
        nowIso,
        roomId,
        playerId,
      ]
    );

    let nextState: Record<string, unknown> = {
      ...stateObj,
      ropePos: nextRope,
      pullLog,
      winnerTeam,
      lastEvent: pullMsg,
    };

    if (winnerTeam) {
      nextState = await finalizeRoomMatch(room, nextState);
    } else {
      await dbRun(
        `UPDATE avh_rooms SET state_json = ?, updated_at = ? WHERE id = ?`,
        [JSON.stringify(nextState), nowIso, roomId]
      );
    }

    const view = await getSanitizedRoomState(code, playerId);
    return { ok: true, result: { ropePos: nextRope, delta, winnerTeam }, room: view! };
  }

  // === NEURAL RUSH ===
  if (gameType === "neural_rush" && type === "wave_update") {
    const score = Math.max(0, Math.round(Number(action.score || 0)));
    const hp = Math.max(0, Math.min(100, Math.round(Number(action.hp ?? 100))));
    const combo = Math.max(0, Math.round(Number(action.combo || 0)));
    const wave = Math.max(1, Math.round(Number(action.wave || 1)));
    const avgMs = Math.max(0, Math.round(Number(action.avgReactionMs || 0)));
    const accuracy = Math.min(100, Math.max(0, Number(action.accuracy ?? 100)));
    const isAlive = hp > 0 ? 1 : 0;

    await dbRun(
      `UPDATE avh_room_players
       SET score = ?, hp = ?, is_alive = ?, combo = ?, accuracy = ?,
           progress_pct = ?, meta_json = ?, last_heartbeat_at = ?
       WHERE room_id = ? AND player_id = ?`,
      [
        score,
        hp,
        isAlive,
        combo,
        accuracy,
        Math.min(100, wave * 5),
        JSON.stringify({ wave, avgReactionMs: avgMs }),
        nowIso,
        roomId,
        playerId,
      ]
    );
  }

  const view = await getSanitizedRoomState(code, playerId);
  return { ok: true, room: view! };
}
