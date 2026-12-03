import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { dbAll, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import {
  buildCompanionSystemInstruction,
  getAiRuntimeConfig,
} from "@/server/aiCompanion";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const [cfg, rows] = await Promise.all([
    getAiRuntimeConfig(),
    dbAll<{
      id: string;
      role: "user" | "assistant";
      content: string;
      created_at: string;
    }>(
      "SELECT id, role, content, created_at FROM ai_chat_messages WHERE user_id = ? ORDER BY created_at ASC LIMIT 80",
      [user.id]
    ),
  ]);

  return NextResponse.json({
    configured: Boolean(cfg.apiKey),
    assistantName: cfg.assistantName,
    provider: cfg.provider,
    messages: rows.map((r) => ({
      id: r.id,
      role: r.role,
      content: r.content,
      createdAt: r.created_at,
    })),
  });
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const body = await req.json();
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

    const systemInstruction = buildCompanionSystemInstruction({
      assistantName: cfg.assistantName,
      userName: user.fullName,
      userRole: user.jobTitle,
      extraPrompt: cfg.extraPrompt,
    });

    const recentRows = await dbAll<{
      role: "user" | "assistant";
      content: string;
      interaction_id: string | null;
    }>(
      "SELECT role, content, interaction_id FROM ai_chat_messages WHERE user_id = ? ORDER BY created_at DESC LIMIT 12",
      [user.id]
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
          max_output_tokens: 700,
          temperature: 0.8,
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
            .slice(-8)
            .map(
              (h) =>
                `${h.role === "user" ? user.fullName : cfg.assistantName}: ${h.content}`
            )
            .join("\n");
          const fallbackInput = contextTranscript
            ? `Bối cảnh trò chuyện gần đây:\n${contextTranscript}\n\nTin nhắn mới của ${user.fullName}: ${message}`
            : message;
          const retry = await ai.interactions.create({
            model: cfg.model,
            system_instruction: systemInstruction,
            input: fallbackInput,
            generation_config: {
              max_output_tokens: 700,
              temperature: 0.8,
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
          max_tokens: 700,
          temperature: 0.8,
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
      "INSERT INTO ai_chat_messages (id, user_id, role, content, interaction_id, created_at) VALUES (?, ?, 'user', ?, NULL, ?)",
      [userMsgId, user.id, message, nowUserIso]
    );
    await dbRun(
      "INSERT INTO ai_chat_messages (id, user_id, role, content, interaction_id, created_at) VALUES (?, ?, 'assistant', ?, ?, ?)",
      [botMsgId, user.id, replyText, newInteractionId, nowBotIso]
    );

    return NextResponse.json({
      ok: true,
      userMessage: {
        id: userMsgId,
        role: "user",
        content: message,
        createdAt: nowUserIso,
      },
      assistantMessage: {
        id: botMsgId,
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

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }
  await dbRun("DELETE FROM ai_chat_messages WHERE user_id = ?", [user.id]);
  return NextResponse.json({ ok: true });
}
