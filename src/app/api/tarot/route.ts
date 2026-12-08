import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { dbAll, dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { getAiRuntimeConfig } from "@/server/aiCompanion";
import { getVietnamDateKey } from "@/lib/sudoku";
import { MAJOR_ARCANA_DECK, MajorArcanaMeta } from "@/lib/tarotDeck";
import {
  TarotDailySession,
  TarotDrawnCard,
  TarotFollowupItem,
  TarotReadingSynthesis,
} from "@/types";

export const dynamic = "force-dynamic";

// Mỗi ngày chỉ trải bài 1 lần và hỏi sâu vào vấn đề đó tối đa 5 lần
const MAX_FOLLOWUP_QUESTIONS = 5;

const SPREAD_POSITIONS: Array<{
  key: TarotDrawnCard["positionKey"];
  label: string;
}> = [
  { key: "root", label: "I • Căn Nguyên & Hiện Tại" },
  { key: "challenge", label: "II • Biến Số & Thử Thách" },
  { key: "outcome", label: "III • Lời Khuyên & Kết Cục" },
];

const TAROT_DRAW_SCHEMA = {
  type: "object",
  properties: {
    card1Interpretation: {
      type: "string",
      description:
        "Luận giải sâu sắc lá bài số 1 ở vị trí Căn Nguyên & Hiện Tại gắn trực tiếp với vấn đề người dùng hỏi (2-3 câu)",
    },
    card2Interpretation: {
      type: "string",
      description:
        "Luận giải sâu sắc lá bài số 2 ở vị trí Biến Số & Thử Thách gắn trực tiếp với vấn đề người dùng hỏi (2-3 câu)",
    },
    card3Interpretation: {
      type: "string",
      description:
        "Luận giải sâu sắc lá bài số 3 ở vị trí Lời Khuyên & Kết Cục gắn trực tiếp với vấn đề người dùng hỏi (2-3 câu)",
    },
    overview: {
      type: "string",
      description:
        "Bức tranh tổng kết xâu chuỗi mạch năng lượng của cả 3 lá bài trả lời thẳng vào vấn đề đang hỏi (3-4 câu)",
    },
    deepAdvice: {
      type: "string",
      description:
        "Lời khuyên hành động thực tế, sắc bén và truyền cảm hứng nhất dành cho người hỏi (2 câu)",
    },
    energyKeyword: {
      type: "string",
      description: "Thông điệp năng lượng cô đọng 4-8 chữ",
    },
    luckyElement: {
      type: "string",
      description: "Nguyên tố hoặc biểu tượng trợ vận trong ngày",
    },
  },
  required: [
    "card1Interpretation",
    "card2Interpretation",
    "card3Interpretation",
    "overview",
    "deepAdvice",
    "energyKeyword",
    "luckyElement",
  ],
};

const TAROT_FOLLOWUP_SCHEMA = {
  type: "object",
  properties: {
    answer: {
      type: "string",
      description:
        "Câu trả lời đào sâu (3-5 câu) bám chặt vào 3 lá Tarot đã rút và vấn đề gốc để giải đáp khúc mắc cụ thể của người hỏi",
    },
  },
  required: ["answer"],
};

function parseJsonObjectSafe(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    const answerMatch = cleaned.match(
      /"answer"\s*:\s*"([\s\S]*?)(?:"\s*\}|"\s*$|$)/
    );
    if (answerMatch?.[1]) {
      return {
        answer: answerMatch[1]
          .replace(/\\n/g, "\n")
          .replace(/\\"/g, '"')
          .trim(),
      };
    }
    return null;
  }
}

async function callAiStructured(
  systemPrompt: string,
  userPrompt: string,
  schema: Record<string, unknown>,
  maxTokens = 1450
): Promise<Record<string, unknown> | null> {
  const cfg = await getAiRuntimeConfig();
  if (!cfg.apiKey) return null;

  try {
    let raw = "";
    if (cfg.provider === "gemini") {
      const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
      try {
        const res = await ai.interactions.create({
          model: cfg.model,
          system_instruction: systemPrompt,
          input: userPrompt,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema,
          },
          generation_config: {
            max_output_tokens: maxTokens,
            temperature: 0.82,
          },
        });
        raw = (res.output_text || "").trim();
      } catch {
        const retry = await ai.interactions.create({
          model: cfg.model,
          system_instruction: systemPrompt,
          input: userPrompt,
          generation_config: {
            max_output_tokens: maxTokens,
            temperature: 0.82,
          },
        });
        raw = (retry.output_text || "").trim();
      }
    } else {
      const endpoint = `${cfg.baseUrl.replace(/\/$/, "")}/chat/completions`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: cfg.model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          response_format: { type: "json_object" },
          max_tokens: maxTokens,
          temperature: 0.82,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        raw = String(data?.choices?.[0]?.message?.content || "").trim();
      }
    }

    return raw ? parseJsonObjectSafe(raw) : null;
  } catch (err) {
    console.warn("[Tarot AI fallback]", err);
    return null;
  }
}

function drawThreeDistinctArcana(
  pickedFanSlots: number[]
): Array<{ meta: MajorArcanaMeta; isReversed: boolean }> {
  // Xáo trộn mật mã học toàn bộ 22 lá Major Arcana
  const pool = [...MAJOR_ARCANA_DECK];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const normalizedSlots = [0, 1, 2].map((idx) => {
    const raw = Number(pickedFanSlots[idx]);
    if (Number.isFinite(raw) && raw >= 0) {
      return Math.floor(raw) % pool.length;
    }
    return idx;
  });

  // Đảm bảo 3 lá rút ra hoàn toàn khác nhau
  const chosenIds = new Set<number>();
  const result: Array<{ meta: MajorArcanaMeta; isReversed: boolean }> = [];

  for (let s of normalizedSlots) {
    while (chosenIds.has(pool[s].id)) {
      s = (s + 1) % pool.length;
    }
    chosenIds.add(pool[s].id);
    // ~72% lá Xuôi, ~28% lá Ngược như xác suất tráo bài thực tế
    const isReversed = crypto.randomInt(0, 100) < 28;
    result.push({ meta: pool[s], isReversed });
  }

  return result;
}

function mapSessionRow(row: Record<string, unknown>): TarotDailySession | null {
  try {
    const cards = JSON.parse(String(row.cards_json || "[]")) as TarotDrawnCard[];
    const reading = JSON.parse(
      String(row.reading_json || "{}")
    ) as TarotReadingSynthesis;
    const followups = JSON.parse(
      String(row.followups_json || "[]")
    ) as TarotFollowupItem[];

    return {
      id: String(row.id),
      sessionDate: String(row.session_date),
      topic: String(row.topic || ""),
      cards,
      reading,
      followupCount: Number(row.followup_count || followups.length || 0),
      maxFollowups: MAX_FOLLOWUP_QUESTIONS,
      followups,
      createdAt: String(row.created_at),
    };
  } catch {
    return null;
  }
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const today = getVietnamDateKey();
  const [todayRow, historyRows] = await Promise.all([
    dbGet<Record<string, unknown>>(
      "SELECT * FROM tarot_daily_sessions WHERE user_id = ? AND session_date = ?",
      [user.id, today]
    ),
    dbAll<Record<string, unknown>>(
      "SELECT * FROM tarot_daily_sessions WHERE user_id = ? ORDER BY session_date DESC LIMIT 7",
      [user.id]
    ),
  ]);

  const todaySession = todayRow ? mapSessionRow(todayRow) : null;
  const history = historyRows
    .map(mapSessionRow)
    .filter((s): s is TarotDailySession => Boolean(s));

  return NextResponse.json({
    today,
    maxFollowups: MAX_FOLLOWUP_QUESTIONS,
    todaySession,
    history,
  });
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
    }

    const body = await req.json();
    const action = String(body.action || "draw").trim();
    const today = getVietnamDateKey();
    const nowIso = new Date().toISOString();
    const firstName =
      user.fullName.trim().split(/\s+/).slice(-1)[0] || user.fullName;

    // ==================== 1. TRẢI BÀI MỚI (1 LẦN DUY NHẤT / NGÀY) ====================
    if (action === "draw") {
      const existingRow = await dbGet<Record<string, unknown>>(
        "SELECT * FROM tarot_daily_sessions WHERE user_id = ? AND session_date = ?",
        [user.id, today]
      );

      if (existingRow) {
        return NextResponse.json(
          {
            error:
              "Mỗi ngày bạn chỉ được trải bài Tarot 1 lần duy nhất! Bạn vẫn có thể hỏi sâu thêm tối đa 5 câu về trải bài hôm nay ở bên dưới.",
            todaySession: mapSessionRow(existingRow),
          },
          { status: 400 }
        );
      }

      const topic = String(body.topic || "").trim().slice(0, 220);
      if (!topic) {
        return NextResponse.json(
          { error: "Vui lòng nhập vấn đề bạn muốn trải bài Tarot hôm nay." },
          { status: 400 }
        );
      }

      const pickedSlots = Array.isArray(body.pickedSlots)
        ? body.pickedSlots
        : [0, 5, 10];
      const drawn = drawThreeDistinctArcana(pickedSlots);

      const cardSummariesForPrompt = drawn
        .map((d, i) => {
          const pos = SPREAD_POSITIONS[i];
          const orient = d.isReversed ? "Ngược (Reversed)" : "Xuôi (Upright)";
          const kw = (
            d.isReversed ? d.meta.reversedKeywords : d.meta.uprightKeywords
          ).join(", ");
          return `Lá ${i + 1} [${pos.label}]: ${d.meta.roman} - ${d.meta.nameEn} (${d.meta.nameVi}) — Chiều: ${orient} — Từ khóa: ${kw}`;
        })
        .join("\n");

      const sys = [
        "Bạn là một Tarot Reader chuyên nghiệp, tinh tế, thấu cảm sâu sắc tâm lý và giàu trực giác.",
        `Người đang ngồi trước bàn Tarot là "${firstName}" (${user.jobTitle}).`,
        "Hãy giải mã trải bài 3 lá (Căn Nguyên - Biến Số - Kết Cục) BÁM SÁT TRỰC TIẾP vào vấn đề cụ thể người hỏi đặt ra.",
        "Phân tích rõ chiều Xuôi (Upright) hoặc Ngược (Reversed) của từng lá ảnh hưởng thế nào đến câu chuyện của họ. Văn phong tiếng Việt sang trọng, ấm áp, sắc sảo, hướng tới giải pháp làm chủ vận mệnh (không hù dọa tiêu cực). Dùng dấu nháy đơn '...' thay vì dấu ngoặc kép thẳng.",
      ].join("\n");

      const prompt = [
        `VẤN ĐỀ NGƯỜI DÙNG MUỐN XEM HÔM NAY: "${topic}"`,
        `3 LÁ BÀI VỪA ĐƯỢC RÚT TRÊN BÀN NHUNG:\n${cardSummariesForPrompt}`,
        "Hãy luận giải chi tiết từng lá và đúc kết bức tranh tổng thể.",
      ].join("\n");

      const aiParsed = await callAiStructured(sys, prompt, TAROT_DRAW_SCHEMA);

      const fallbackInterps = drawn.map((d, idx) => {
        const core = d.isReversed ? d.meta.reversedCore : d.meta.uprightCore;
        const posName =
          idx === 0
            ? "Ở vị trí Căn Nguyên hiện tại"
            : idx === 1
            ? "Ở vị trí Biến Số & Thử Thách"
            : "Ở vị trí Lời Khuyên & Kết Cục";
        return `${posName}, lá ${d.meta.nameEn} (${
          d.isReversed ? "Ngược" : "Xuôi"
        }) phản chiếu trực tiếp vấn đề '${topic}': ${core}`;
      });

      const cards: TarotDrawnCard[] = drawn.map((d, idx) => {
        const aiKey =
          idx === 0
            ? "card1Interpretation"
            : idx === 1
            ? "card2Interpretation"
            : "card3Interpretation";
        const aiText = aiParsed?.[aiKey]
          ? String(aiParsed[aiKey]).trim()
          : "";

        return {
          arcanaId: d.meta.id,
          roman: d.meta.roman,
          nameEn: d.meta.nameEn,
          nameVi: d.meta.nameVi,
          element: d.meta.element,
          motif: d.meta.motif,
          gradientFrom: d.meta.gradientFrom,
          gradientTo: d.meta.gradientTo,
          accentHex: d.meta.accentHex,
          positionKey: SPREAD_POSITIONS[idx].key,
          positionLabel: SPREAD_POSITIONS[idx].label,
          isReversed: d.isReversed,
          keywords: d.isReversed
            ? d.meta.reversedKeywords
            : d.meta.uprightKeywords,
          cardInterpretation: aiText || fallbackInterps[idx],
        };
      });

      const pickStr = (key: string): string =>
        typeof aiParsed?.[key] === "string" ? String(aiParsed[key]).trim() : "";

      const reading: TarotReadingSynthesis = {
        overview:
          pickStr("overview") ||
          `Trải bài 3 lá từ ${cards[0].nameEn} qua ${cards[1].nameEn} tới ${cards[2].nameEn} cho thấy vấn đề "${topic}" của ${firstName} đang ở giai đoạn chuyển giao quan trọng. Khi bạn nhận diện rõ nút thắt ở lá giữa và giữ vững tinh thần của lá kết, cục diện sẽ mở ra theo hướng rất sáng sủa.`,
        deepAdvice:
          pickStr("deepAdvice") ||
          `Hãy tập trung giải quyết từng bước theo gợi mở của lá ${cards[2].nameEn} (${cards[2].nameVi}), kết hợp lắng nghe trực giác và hành động dứt khoát đúng thời điểm.`,
        energyKeyword:
          pickStr("energyKeyword") ||
          "Thấu suốt nội tâm • Vững bước mở đường",
        luckyElement: pickStr("luckyElement") || cards[2].element,
      };

      const sessionId = `tarot-${crypto.randomUUID()}`;
      await dbRun(
        `INSERT INTO tarot_daily_sessions
          (id, user_id, session_date, topic, cards_json, reading_json, followup_count, followups_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, '[]', ?, ?)`,
        [
          sessionId,
          user.id,
          today,
          topic,
          JSON.stringify(cards),
          JSON.stringify(reading),
          nowIso,
          nowIso,
        ]
      );

      const todaySession: TarotDailySession = {
        id: sessionId,
        sessionDate: today,
        topic,
        cards,
        reading,
        followupCount: 0,
        maxFollowups: MAX_FOLLOWUP_QUESTIONS,
        followups: [],
        createdAt: nowIso,
      };

      return NextResponse.json({
        ok: true,
        todaySession,
      });
    }

    // ==================== 2. HỎI SÂU VÀO VẤN ĐỀ ĐÃ RÚT (TỐI ĐA 5 LẦN / NGÀY) ====================
    if (action === "followup") {
      const existingRow = await dbGet<Record<string, unknown>>(
        "SELECT * FROM tarot_daily_sessions WHERE user_id = ? AND session_date = ?",
        [user.id, today]
      );

      const session = existingRow ? mapSessionRow(existingRow) : null;
      if (!session) {
        return NextResponse.json(
          {
            error:
              "Bạn hãy tráo bài và rút trải bài Tarot của hôm nay trước khi đặt câu hỏi đào sâu nhé!",
          },
          { status: 400 }
        );
      }

      if (session.followupCount >= MAX_FOLLOWUP_QUESTIONS) {
        return NextResponse.json(
          {
            error: `Bạn đã hỏi đủ ${MAX_FOLLOWUP_QUESTIONS}/${MAX_FOLLOWUP_QUESTIONS} câu đào sâu cho vấn đề hôm nay. Hãy tĩnh tâm chiêm nghiệm trải bài, sau 00:00 lại mở trải bài mới nhé!`,
            followupCount: session.followupCount,
            remainingFollowups: 0,
          },
          { status: 429 }
        );
      }

      const question = String(body.question || "").trim().slice(0, 280);
      if (!question) {
        return NextResponse.json(
          { error: "Vui lòng nhập câu hỏi bạn muốn đào sâu thêm." },
          { status: 400 }
        );
      }

      const cardsContext = session.cards
        .map(
          (c, i) =>
            `${i + 1}. [${c.positionLabel}] ${c.roman} ${c.nameEn} (${c.nameVi}) - ${
              c.isReversed ? "Ngược" : "Xuôi"
            }: ${c.cardInterpretation}`
        )
        .join("\n");

      const prevQa = session.followups
        .map(
          (f, idx) =>
            `Hỏi sâu #${idx + 1}: ${f.question}\nReader giải đáp: ${f.answer}`
        )
        .join("\n\n");

      const nextTurn = session.followupCount + 1;

      const sys = [
        "Bạn là Tarot Reader đang trực tiếp đối thoại đào sâu với người hỏi về ĐÚNG trải bài 3 lá họ đã rút hôm nay.",
        `Đây là câu hỏi đào sâu thứ ${nextTurn}/${MAX_FOLLOWUP_QUESTIONS} của "${firstName}" xoay quanh vấn đề gốc: "${session.topic}".`,
        "QUY TẮC BẮT BUỘC: Hãy liên hệ trực tiếp tới hình ảnh, năng lượng và vị trí của 1 hoặc nhiều lá trong 3 lá đã rút trên bàn để soi chiếu thẳng vào khúc mắc mới này. Văn phong sâu sắc, ấm áp, thực tế, cô đọng khoảng 3-5 câu. Không viết code hay trả lời lạc sang chủ đề kỹ thuật.",
      ].join("\n");

      const prompt = [
        `VẤN ĐỀ GỐC HÔM NAY: "${session.topic}"`,
        `3 LÁ BÀI ĐANG MỞ TRÊN BÀN:\n${cardsContext}`,
        `TỔNG KẾT BAN ĐẦU: ${session.reading.overview}`,
        prevQa ? `CÁC CÂU ĐÀO SÂU TRƯỚC ĐÓ:\n${prevQa}` : "",
        `CÂU HỎI ĐÀO SÂU THỨ ${nextTurn}/${MAX_FOLLOWUP_QUESTIONS}: "${question}"`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const parsed = await callAiStructured(
        sys,
        prompt,
        TAROT_FOLLOWUP_SCHEMA,
        900
      );

      const leadCard = session.cards[nextTurn % session.cards.length];
      const rawAnswer =
        typeof parsed?.answer === "string" ? parsed.answer.trim() : "";
      const answer =
        rawAnswer ||
        `Nhìn sâu hơn vào câu hỏi "${question}" của ${firstName} dưới ánh sáng của lá ${leadCard.nameEn} (${
          leadCard.isReversed ? "Ngược" : "Xuôi"
        }) kết hợp cùng lá kết ${session.cards[2].nameEn}: thông điệp cốt lõi ở đây là bạn không cần nóng vội ép mọi thứ ngã ngũ ngay trong một khoảnh khắc. Hãy ưu tiên làm rõ điểm mấu chốt thuộc về ${leadCard.keywords[0].toLowerCase()}, giữ sự chủ động mềm dẻo thì hướng đi cho "${session.topic}" sẽ tự khắc sáng tỏ theo chiều có lợi nhất cho bạn.`;

      const newItem: TarotFollowupItem = {
        id: `tf-${crypto.randomUUID()}`,
        question,
        answer,
        createdAt: nowIso,
      };

      const updatedFollowups = [...session.followups, newItem];
      await dbRun(
        `UPDATE tarot_daily_sessions
         SET followup_count = ?, followups_json = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`,
        [
          updatedFollowups.length,
          JSON.stringify(updatedFollowups),
          nowIso,
          session.id,
          user.id,
        ]
      );

      return NextResponse.json({
        ok: true,
        followupItem: newItem,
        followupCount: updatedFollowups.length,
        remainingFollowups: Math.max(
          0,
          MAX_FOLLOWUP_QUESTIONS - updatedFollowups.length
        ),
      });
    }

    return NextResponse.json(
      { error: "Hành động không hợp lệ." },
      { status: 400 }
    );
  } catch (err) {
    console.error("[POST /api/tarot]", err);
    return NextResponse.json(
      { error: "Bàn Tarot đang nhiễu sóng nhẹ, bạn thử lại ngay nhé." },
      { status: 500 }
    );
  }
}
