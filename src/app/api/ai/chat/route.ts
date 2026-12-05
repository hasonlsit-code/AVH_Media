import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { dbAll, dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import {
  buildCompanionSystemInstruction,
  getAiRuntimeConfig,
} from "@/server/aiCompanion";
import { getVietnamDateKey } from "@/lib/sudoku";
import { AiChatMessageItem, AiChatSession } from "@/types";

export const dynamic = "force-dynamic";

// Tự động tách phiên trò chuyện mới khi người dùng quay lại sau >= 30 phút (hoặc sang ngày mới)
const AUTO_NEW_SESSION_IDLE_MS = 30 * 60 * 1000;
const DEFAULT_SESSION_TITLE = "Phiên trò chuyện mới";

function makeSessionTitle(firstText: string): string {
  const clean = firstText.replace(/\s+/g, " ").trim();
  if (!clean) return DEFAULT_SESSION_TITLE;
  return clean.length > 48 ? `${clean.slice(0, 48).trim()}…` : clean;
}

function isSessionIdle(
  messageCount: number,
  updatedAtIso: string,
  sessionDate: string,
  todayKey: string
): boolean {
  if (messageCount <= 0) return false;
  if (sessionDate !== todayKey) return true;
  const updatedMs = Date.parse(updatedAtIso);
  if (Number.isNaN(updatedMs)) return false;
  return Date.now() - updatedMs >= AUTO_NEW_SESSION_IDLE_MS;
}

async function ensureLegacyMessagesMigrated(userId: string): Promise<void> {
  const orphans = await dbAll<{
    id: string;
    role: "user" | "assistant";
    content: string;
    created_at: string;
  }>(
    "SELECT id, role, content, created_at FROM ai_chat_messages WHERE user_id = ? AND (session_id IS NULL OR session_id = '') ORDER BY created_at ASC",
    [userId]
  );

  if (orphans.length === 0) return;

  type Group = typeof orphans;
  const groups: Group[] = [];
  let currentGroup: Group = [];

  for (const row of orphans) {
    if (currentGroup.length === 0) {
      currentGroup.push(row);
      continue;
    }
    const prev = currentGroup[currentGroup.length - 1];
    const prevMs = Date.parse(prev.created_at) || 0;
    const currMs = Date.parse(row.created_at) || 0;
    const prevDate = getVietnamDateKey(new Date(prevMs || Date.now()));
    const currDate = getVietnamDateKey(new Date(currMs || Date.now()));

    if (currMs - prevMs >= AUTO_NEW_SESSION_IDLE_MS || currDate !== prevDate) {
      groups.push(currentGroup);
      currentGroup = [row];
    } else {
      currentGroup.push(row);
    }
  }
  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }

  for (const group of groups) {
    const sid = `ais-${crypto.randomUUID()}`;
    const firstUser = group.find((m) => m.role === "user") || group[0];
    const title = makeSessionTitle(firstUser.content);
    const createdAt = group[0].created_at;
    const updatedAt = group[group.length - 1].created_at;
    const sessionDate = getVietnamDateKey(
      new Date(Date.parse(createdAt) || Date.now())
    );

    await dbRun(
      `INSERT INTO ai_chat_sessions (id, user_id, title, session_date, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [sid, userId, title, sessionDate, createdAt, updatedAt]
    );

    for (const msg of group) {
      await dbRun(
        "UPDATE ai_chat_messages SET session_id = ? WHERE id = ? AND user_id = ?",
        [sid, msg.id, userId]
      );
    }
  }
}

async function listUserSessions(userId: string): Promise<AiChatSession[]> {
  const [sessionRows, recentMsgRows] = await Promise.all([
    dbAll<Record<string, unknown>>(
      `SELECT
         s.id,
         s.title,
         s.session_date,
         s.created_at,
         s.updated_at,
         COUNT(m.id) AS message_count
       FROM ai_chat_sessions s
       LEFT JOIN ai_chat_messages m ON m.session_id = s.id
       WHERE s.user_id = ?
       GROUP BY s.id, s.title, s.session_date, s.created_at, s.updated_at
       ORDER BY s.updated_at DESC
       LIMIT 120`,
      [userId]
    ),
    dbAll<{ session_id: string; content: string }>(
      `SELECT session_id, content
       FROM ai_chat_messages
       WHERE user_id = ? AND session_id IS NOT NULL
       ORDER BY created_at DESC
       LIMIT 400`,
      [userId]
    ),
  ]);

  const previewMap = new Map<string, string>();
  for (const r of recentMsgRows) {
    if (r.session_id && !previewMap.has(r.session_id)) {
      const snippet = r.content.replace(/\s+/g, " ").trim();
      previewMap.set(
        r.session_id,
        snippet.length > 68 ? `${snippet.slice(0, 68)}…` : snippet
      );
    }
  }

  return sessionRows.map((r) => {
    const id = String(r.id);
    const messageCount = Number(r.message_count || 0);
    return {
      id,
      title: String(r.title || DEFAULT_SESSION_TITLE),
      sessionDate: String(r.session_date || ""),
      messageCount,
      preview:
        previewMap.get(id) ||
        (messageCount > 0 ? "Nhấn để xem nội dung phiên" : "Chưa có tin nhắn"),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  });
}

async function getSessionMessages(
  userId: string,
  sessionId: string
): Promise<AiChatMessageItem[]> {
  const rows = await dbAll<{
    id: string;
    session_id: string;
    role: "user" | "assistant";
    content: string;
    created_at: string;
  }>(
    `SELECT id, session_id, role, content, created_at
     FROM ai_chat_messages
     WHERE user_id = ? AND session_id = ?
     ORDER BY created_at ASC
     LIMIT 200`,
    [userId, sessionId]
  );

  return rows.map((r) => ({
    id: r.id,
    sessionId: r.session_id || sessionId,
    role: r.role === "user" ? "user" : "assistant",
    content: r.content,
    createdAt: r.created_at,
  }));
}

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  await ensureLegacyMessagesMigrated(user.id);

  const url = new URL(req.url);
  const requestedSessionId = url.searchParams.get("sessionId")?.trim() || "";
  const dateFilter = url.searchParams.get("date")?.trim() || "";
  const todayKey = getVietnamDateKey();

  const [cfg, allSessions] = await Promise.all([
    getAiRuntimeConfig(),
    listUserSessions(user.id),
  ]);

  const filteredSessions = dateFilter
    ? allSessions.filter((s) => s.sessionDate === dateFilter)
    : allSessions;

  let activeSessionId: string | null = null;
  let autoStartedNewSession = false;
  let previousSession: AiChatSession | null = null;

  if (requestedSessionId) {
    const found = allSessions.find((s) => s.id === requestedSessionId);
    if (found) {
      activeSessionId = found.id;
    }
  } else if (allSessions.length > 0) {
    const latest = allSessions[0];
    if (
      isSessionIdle(
        latest.messageCount,
        latest.updatedAt,
        latest.sessionDate,
        todayKey
      )
    ) {
      // Lâu mới quay lại (>= 30 phút hoặc sang ngày mới): giữ nguyên phiên cũ trong lịch sử & mở phiên mới
      activeSessionId = null;
      autoStartedNewSession = true;
      previousSession = latest;
    } else {
      activeSessionId = latest.id;
    }
  }

  const messages = activeSessionId
    ? await getSessionMessages(user.id, activeSessionId)
    : [];

  return NextResponse.json({
    configured: Boolean(cfg.apiKey),
    assistantName: cfg.assistantName,
    provider: cfg.provider,
    today: todayKey,
    idleMinutes: 30,
    activeSessionId,
    autoStartedNewSession,
    previousSession,
    sessions: filteredSessions,
    messages,
  });
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    await ensureLegacyMessagesMigrated(user.id);

    const body = await req.json();
    const action = String(body.action || "").trim();
    const todayKey = getVietnamDateKey();
    const nowIso = new Date().toISOString();

    // 1. Tạo phiên trò chuyện mới chủ động
    if (action === "create_session") {
      const customTitle = String(body.title || "").trim();
      const title = customTitle ? customTitle.slice(0, 60) : DEFAULT_SESSION_TITLE;
      const newId = `ais-${crypto.randomUUID()}`;

      await dbRun(
        `INSERT INTO ai_chat_sessions (id, user_id, title, session_date, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [newId, user.id, title, todayKey, nowIso, nowIso]
      );

      const session: AiChatSession = {
        id: newId,
        title,
        sessionDate: todayKey,
        messageCount: 0,
        preview: "Chưa có tin nhắn",
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      return NextResponse.json({ ok: true, session });
    }

    // 2. Đổi tên phiên trò chuyện
    if (action === "rename_session") {
      const sessionId = String(body.sessionId || "").trim();
      const title = String(body.title || "").trim().slice(0, 60);
      if (!sessionId || !title) {
        return NextResponse.json(
          { error: "Thiếu mã phiên hoặc tiêu đề mới." },
          { status: 400 }
        );
      }
      await dbRun(
        "UPDATE ai_chat_sessions SET title = ? WHERE id = ? AND user_id = ?",
        [title, sessionId, user.id]
      );
      return NextResponse.json({ ok: true, sessionId, title });
    }

    // 3. Gửi tin nhắn trò chuyện trong phiên
    const message = String(body.message || "").trim();
    if (!message) {
      return NextResponse.json(
        { error: "Vui lòng nhập nội dung tin nhắn." },
        { status: 400 }
      );
    }

    const cfg = await getAiRuntimeConfig();
    if (!cfg.apiKey) {
      return NextResponse.json(
        {
          error:
            "Trợ lý AI chưa được cấu hình API Key. Vui lòng nhờ Quản trị viên cài đặt API Key trong mục Quản trị.",
        },
        { status: 503 }
      );
    }

    const requestedSessionId = body.sessionId ? String(body.sessionId).trim() : "";
    const forceNew = Boolean(body.newSession);
    const forceContinue = Boolean(body.forceContinueSession);

    let targetSessionId = "";
    let targetTitle = "";
    let targetSessionDate = todayKey;
    let targetCreatedAt = nowIso;
    let targetMsgCountBefore = 0;
    let autoSplitFromIdle = false;

    if (!forceNew && requestedSessionId) {
      const existing = await dbGet<Record<string, unknown>>(
        `SELECT s.id, s.title, s.session_date, s.created_at, s.updated_at,
                (SELECT COUNT(*) FROM ai_chat_messages m WHERE m.session_id = s.id) AS msg_count
         FROM ai_chat_sessions s
         WHERE s.id = ? AND s.user_id = ?`,
        [requestedSessionId, user.id]
      );

      if (existing) {
        const count = Number(existing.msg_count || 0);
        const sDate = String(existing.session_date || todayKey);
        const uAt = String(existing.updated_at || nowIso);

        if (!forceContinue && isSessionIdle(count, uAt, sDate, todayKey)) {
          // Tab để mở quá 30 phút mới nhắn lại -> tự tách sang phiên mới
          autoSplitFromIdle = true;
        } else {
          targetSessionId = String(existing.id);
          targetTitle = String(existing.title || DEFAULT_SESSION_TITLE);
          targetSessionDate = sDate;
          targetCreatedAt = String(existing.created_at || nowIso);
          targetMsgCountBefore = count;
        }
      }
    } else if (!forceNew && !requestedSessionId) {
      // Trường hợp gọi nhanh từ Mascot Gà không truyền sessionId: nối tiếp nếu vừa chat < 30 phút
      const latest = await dbGet<Record<string, unknown>>(
        `SELECT s.id, s.title, s.session_date, s.created_at, s.updated_at,
                (SELECT COUNT(*) FROM ai_chat_messages m WHERE m.session_id = s.id) AS msg_count
         FROM ai_chat_sessions s
         WHERE s.user_id = ?
         ORDER BY s.updated_at DESC
         LIMIT 1`,
        [user.id]
      );
      if (latest) {
        const count = Number(latest.msg_count || 0);
        const sDate = String(latest.session_date || todayKey);
        const uAt = String(latest.updated_at || nowIso);
        if (!isSessionIdle(count, uAt, sDate, todayKey)) {
          targetSessionId = String(latest.id);
          targetTitle = String(latest.title || DEFAULT_SESSION_TITLE);
          targetSessionDate = sDate;
          targetCreatedAt = String(latest.created_at || nowIso);
          targetMsgCountBefore = count;
        } else {
          autoSplitFromIdle = true;
        }
      }
    }

    if (!targetSessionId) {
      targetSessionId = `ais-${crypto.randomUUID()}`;
      targetTitle = makeSessionTitle(message);
      targetSessionDate = todayKey;
      targetCreatedAt = nowIso;
      targetMsgCountBefore = 0;

      await dbRun(
        `INSERT INTO ai_chat_sessions (id, user_id, title, session_date, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          targetSessionId,
          user.id,
          targetTitle,
          targetSessionDate,
          targetCreatedAt,
          nowIso,
        ]
      );
    } else if (
      targetMsgCountBefore === 0 &&
      targetTitle === DEFAULT_SESSION_TITLE
    ) {
      targetTitle = makeSessionTitle(message);
      targetSessionDate = todayKey;
    }

    const systemInstruction = buildCompanionSystemInstruction({
      assistantName: cfg.assistantName,
      isAdmin: user.role === "admin",
      extraPrompt: cfg.extraPrompt,
    });

    const recentRows = await dbAll<{
      role: "user" | "assistant";
      content: string;
      interaction_id: string | null;
    }>(
      `SELECT role, content, interaction_id
       FROM ai_chat_messages
       WHERE user_id = ? AND session_id = ?
       ORDER BY created_at DESC
       LIMIT 8`,
      [user.id, targetSessionId]
    );
    const history = recentRows.reverse();

    let replyText = "";
    let newInteractionId: string | null = null;

    if (cfg.provider === "gemini") {
      const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
      const lastInteractionId =
        [...history].reverse().find((h) => h.interaction_id)?.interaction_id ||
        undefined;

      const createPayload = {
        model: cfg.model,
        system_instruction: systemInstruction,
        input: message,
        generation_config: {
          max_output_tokens: 650,
          temperature: 0.7,
        },
        ...(lastInteractionId
          ? { previous_interaction_id: lastInteractionId }
          : {}),
      };

      try {
        const interaction = await ai.interactions.create(createPayload);
        replyText = (interaction.output_text || "").trim();
        newInteractionId = interaction.id || null;
      } catch (err) {
        if (lastInteractionId) {
          const contextTranscript = history
            .slice(-6)
            .map(
              (h) =>
                `${h.role === "user" ? "Người dùng" : cfg.assistantName}: ${h.content}`
            )
            .join("\n");
          const fallbackInput = contextTranscript
            ? `Ngữ cảnh trong phiên:\n${contextTranscript}\n\nNgười dùng: ${message}`
            : message;
          const retry = await ai.interactions.create({
            model: cfg.model,
            system_instruction: systemInstruction,
            input: fallbackInput,
            generation_config: {
              max_output_tokens: 650,
              temperature: 0.7,
            },
          });
          replyText = (retry.output_text || "").trim();
          newInteractionId = retry.id || null;
        } else {
          throw err;
        }
      }
    } else {
      const endpoint = `${cfg.baseUrl.replace(/\/$/, "")}/chat/completions`;
      const messagesPayload = [
        { role: "system", content: systemInstruction },
        ...history.map((h) => ({ role: h.role, content: h.content })),
        { role: "user", content: message },
      ];
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: cfg.model,
          messages: messagesPayload,
          max_tokens: 650,
          temperature: 0.7,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data?.error?.message || `AI API trả về lỗi (${res.status})`
        );
      }
      replyText = String(data?.choices?.[0]?.message?.content || "").trim();
    }

    if (!replyText) {
      replyText =
        "Mình đang hơi chập chờn một chút, bạn nhắn lại giúp mình nhé!";
    }

    const nowUserIso = new Date().toISOString();
    const nowBotIso = new Date(Date.now() + 5).toISOString();
    const userMsgId = `ai-u-${crypto.randomUUID()}`;
    const botMsgId = `ai-b-${crypto.randomUUID()}`;

    await dbRun(
      `INSERT INTO ai_chat_messages (id, user_id, session_id, role, content, interaction_id, created_at)
       VALUES (?, ?, ?, 'user', ?, NULL, ?)`,
      [userMsgId, user.id, targetSessionId, message, nowUserIso]
    );
    await dbRun(
      `INSERT INTO ai_chat_messages (id, user_id, session_id, role, content, interaction_id, created_at)
       VALUES (?, ?, ?, 'assistant', ?, ?, ?)`,
      [
        botMsgId,
        user.id,
        targetSessionId,
        replyText,
        newInteractionId,
        nowBotIso,
      ]
    );

    await dbRun(
      `UPDATE ai_chat_sessions
       SET title = ?, session_date = ?, updated_at = ?
       WHERE id = ? AND user_id = ?`,
      [targetTitle, targetSessionDate, nowBotIso, targetSessionId, user.id]
    );

    const previewSnippet =
      replyText.replace(/\s+/g, " ").trim().length > 68
        ? `${replyText.replace(/\s+/g, " ").trim().slice(0, 68)}…`
        : replyText.replace(/\s+/g, " ").trim();

    const updatedSession: AiChatSession = {
      id: targetSessionId,
      title: targetTitle,
      sessionDate: targetSessionDate,
      messageCount: targetMsgCountBefore + 2,
      preview: previewSnippet,
      createdAt: targetCreatedAt,
      updatedAt: nowBotIso,
    };

    return NextResponse.json({
      ok: true,
      autoSplitFromIdle,
      session: updatedSession,
      userMessage: {
        id: userMsgId,
        sessionId: targetSessionId,
        role: "user",
        content: message,
        createdAt: nowUserIso,
      },
      assistantMessage: {
        id: botMsgId,
        sessionId: targetSessionId,
        role: "assistant",
        content: replyText,
        createdAt: nowBotIso,
      },
    });
  } catch (err) {
    console.error("[POST /api/ai/chat]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `AI không phản hồi: ${err.message}`
            : "Không thể kết nối Trợ lý AI.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const url = new URL(req.url);
  const sessionId = url.searchParams.get("sessionId")?.trim() || "";
  const deleteAll = url.searchParams.get("all") === "1";

  if (sessionId) {
    await dbRun(
      "DELETE FROM ai_chat_messages WHERE user_id = ? AND session_id = ?",
      [user.id, sessionId]
    );
    await dbRun("DELETE FROM ai_chat_sessions WHERE id = ? AND user_id = ?", [
      sessionId,
      user.id,
    ]);
    return NextResponse.json({ ok: true, deletedSessionId: sessionId });
  }

  if (deleteAll) {
    await dbRun("DELETE FROM ai_chat_messages WHERE user_id = ?", [user.id]);
    await dbRun("DELETE FROM ai_chat_sessions WHERE user_id = ?", [user.id]);
  }

  return NextResponse.json({ ok: true });
}
