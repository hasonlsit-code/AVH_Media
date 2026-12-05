import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { dbAll, dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { getAiRuntimeConfig } from "@/server/aiCompanion";
import { getVietnamDateKey } from "@/lib/sudoku";
import { SeerMessage, TalismanScrollData } from "@/types";

export const dynamic = "force-dynamic";

// Yêu cầu: Mỗi ngày chỉ được hỏi < 10 câu => tối đa 9 câu / ngày
const MAX_DAILY_QUESTIONS = 9;

const SEER_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    waitLine: {
      type: "string",
      description:
        "Câu nhắn ngắn khi thầy chuẩn bị gieo xu vẽ giấy xăm (để chuỗi rỗng nếu drawScroll là false)",
    },
    reply: {
      type: "string",
      description:
        "Lời luận giải sâu sắc và câu hỏi xoáy thẳng vào mong muốn thực sự của thí chủ, xưng thầy gọi con",
    },
    drawScroll: {
      type: "boolean",
      description:
        "Đặt true khi cần gieo ba đồng xu họa lá xăm giấy dó, đặt false khi đang hỏi xoáy khơi mở tâm ý",
    },
    talisman: {
      type: "object",
      properties: {
        scrollTitle: { type: "string" },
        luckRank: { type: "string" },
        hexagramLines: {
          type: "array",
          items: { type: "integer" },
        },
        coins: {
          type: "array",
          items: { type: "string" },
        },
        wishFocus: { type: "string" },
        poem: { type: "string" },
        masterVerdict: { type: "string" },
        timeHint: { type: "string" },
        sealText: { type: "string" },
      },
      required: [
        "scrollTitle",
        "luckRank",
        "hexagramLines",
        "coins",
        "wishFocus",
        "poem",
        "masterVerdict",
        "timeHint",
        "sealText",
      ],
    },
  },
  required: ["waitLine", "reply", "drawScroll"],
};

function unescapeJsonText(str: string): string {
  return str
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "")
    .replace(/\\t/g, " ")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, "\\")
    .trim();
}

function looksLikeJsonArtifact(raw: string): boolean {
  const t = raw.trim();
  if (!t) return false;
  if (/^```(?:json)?/i.test(t)) return true;
  if (t.startsWith("{") || t.startsWith("[")) return true;
  if (/"(?:reply|waitLine|drawScroll|talisman)"\s*:/.test(t)) return true;
  return false;
}

function parseOrSalvageSeerJson(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) return null;

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
    } catch {
      // Tiếp tục dùng bộ bóc tách an toàn nếu model lỡ gõ dấu " chưa escape hoặc cắt cụt JSON
    }
  }

  if (!looksLikeJsonArtifact(raw)) {
    return null;
  }

  const waitMatch = cleaned.match(
    /"waitLine"\s*:\s*"([\s\S]*?)"\s*,\s*"(?:reply|drawScroll|talisman)"/
  );
  const replyBeforeNextKey = cleaned.match(
    /"reply"\s*:\s*"([\s\S]*?)"\s*,\s*"(?:drawScroll|talisman|waitLine)"/
  );
  const replyAtEnd = !replyBeforeNextKey
    ? cleaned.match(/"reply"\s*:\s*"([\s\S]*?)(?:"\s*\}|"\s*$|$)/)
    : null;

  const rawReply = replyBeforeNextKey?.[1] ?? replyAtEnd?.[1] ?? "";
  const cleanReply = unescapeJsonText(
    rawReply.replace(/"\s*,?\s*$/, "").replace(/\}\s*$/, "")
  );
  if (!cleanReply) {
    return null;
  }

  const drawMatch = cleaned.match(/"drawScroll"\s*:\s*(true|false)/i);
  const drawScroll = drawMatch ? drawMatch[1].toLowerCase() === "true" : false;

  let talismanObj: Record<string, unknown> | null = null;
  const talismanIdx = cleaned.search(/"talisman"\s*:\s*\{/);
  if (talismanIdx !== -1) {
    const sub = cleaned.slice(talismanIdx);
    const bStart = sub.indexOf("{");
    const bEnd = sub.lastIndexOf("}");
    if (bStart !== -1 && bEnd > bStart) {
      const candidate = sub.slice(bStart, bEnd + 1);
      try {
        talismanObj = JSON.parse(candidate) as Record<string, unknown>;
      } catch {
        const pick = (key: string) => {
          const m = candidate.match(
            new RegExp(`"${key}"\\s*:\\s*"([\\s\\S]*?)"(?=\\s*,\\s*"|\\s*\\})`)
          );
          return m ? unescapeJsonText(m[1]) : "";
        };
        const scrollTitle = pick("scrollTitle");
        const masterVerdict = pick("masterVerdict");
        if (scrollTitle || masterVerdict) {
          talismanObj = {
            scrollTitle,
            luckRank: pick("luckRank") || "THƯỢNG CÁT",
            wishFocus: pick("wishFocus"),
            poem: pick("poem"),
            masterVerdict,
            timeHint: pick("timeHint"),
            sealText: pick("sealText") || "HUYỀN CƠ ẤN",
          };
        }
      }
    }
  }

  return {
    waitLine: waitMatch ? unescapeJsonText(waitMatch[1]) : "",
    reply: cleanReply,
    drawScroll,
    talisman: talismanObj,
  };
}

function buildSeerSystemPrompt({
  firstName,
  jobTitle,
  birthMonthDay,
  oracleHints,
  usedCountAfterThis,
  forceScroll,
}: {
  firstName: string;
  jobTitle: string;
  birthMonthDay: string;
  oracleHints: string;
  usedCountAfterThis: number;
  forceScroll: boolean;
}): string {
  return [
    'Bạn nhập vai "Thầy Huyền Cơ" — một vị thầy bói phương Đông uyên bác, thấu thị nhân tâm, giọng văn điềm đạm, ấm áp, cổ phong vừa phải nhưng cực kỳ sắc sảo về tâm lý con người.',
    `Người đang ngồi trước án thư của thầy tên là "${firstName}" (công việc: ${jobTitle}${birthMonthDay ? `, sinh tiết tháng-ngày: ${birthMonthDay}` : ""}).`,
    oracleHints ? `Khí chất ngầm thầy cảm nhận được từ thí chủ: ${oracleHints}.` : "",
    `Đây là câu hỏi thứ ${usedCountAfterThis}/${MAX_DAILY_QUESTIONS} trong ngày của thí chủ.`,
    "",
    "NGHỆ THUẬT ĐỐI ĐÁP CỦA THẦY BÓI (BẮT BUỘC TUÂN THỦ):",
    '- Luôn xưng "thầy" (không xưng "ta" hay "tôi"), gọi người hỏi là "con" hoặc "thí chủ". Giọng tự nhiên, huyền bí tinh tế (ví dụ: "Chà...", "Thầy bấm đốt ngón tay thấy...", "Nhìn qua lời con nói, bề ngoài thì hỏi vậy nhưng sâu trong tâm đang vướng một chữ...").',
    "- Trong câu văn nếu cần trích dẫn từ ngữ, hãy dùng dấu ngoặc kép cong “...” hoặc dấu nháy đơn '...' thay vì dấu \".",
    "- XOÁY SÂU VÀO MONG MUỐN THỰC SỰ: Đừng trả lời chung chung kiểu sách vở! Hãy đọc vị cảm xúc ẩn đằng sau câu hỏi (nỗi phân vân, khát khao được công nhận, mong cầu tài lộc, tình cảm hay sợ bước nhầm hướng), chỉ thẳng ra điều lòng họ thực sự mong mỏi rồi đặt 1 câu hỏi xoáy sâu sắc để họ giật mình mở lòng thêm.",
    "- Luôn giữ đạo đức tích cực: thấu hiểu, gỡ rối tâm tư, khích lệ hành động sáng suốt, tuyệt đối không hù dọa tai ương cực đoan hay mê tín độc hại.",
    "- KHÔNG viết code, không làm việc kỹ thuật ngoài vai thầy bói.",
    "",
    forceScroll
      ? "LƯỢT NÀY BẮT BUỘC GIEO QUẺ RA GIẤY XĂM (drawScroll = true): Thí chủ đã xin thầy họa lá xăm hoặc câu chuyện đã chín muồi. Hãy điền đầy đủ thông tin lá xăm trong trường `talisman` xoáy đúng vào mong muốn của con!"
      : "QUY TẮC VẼ LÁ XĂM RA GIẤY (drawScroll): Nếu thí chủ mới hỏi câu đầu còn chung chung, đặt `drawScroll: false` và `talisman: null` để thầy hỏi xoáy khơi mở thêm. Nếu thí chủ đã nói rõ tâm nguyện cụ thể, hoặc chủ động xin gieo quẻ/xin xăm/xin sớ, hoặc từ lượt thứ 3 trở đi khi tâm ý đã rõ, hãy đặt `drawScroll: true` để thầy gieo 3 đồng xu và vẽ Lá Xăm Giấy Dó gửi cho con!",
    "",
    "ĐỊNH DẠNG ĐẦU RA BẮT BUỘC — CHỈ TRẢ VỀ ĐÚNG 1 JSON HỢP LỆ (không bọc giải thích ngoài JSON):",
    JSON.stringify({
      waitLine:
        "Câu nhắn ngắn khi thầy chuẩn bị gieo xu vẽ giấy (chỉ cần khi drawScroll=true, ví dụ: 'Khoan đã con... Đợi thầy thắp nén trầm, gieo ba đồng tiền cổ rồi họa quẻ lên giấy dó cho con xem tận mắt...')",
      reply:
        "Lời luận giải & câu hỏi xoáy sâu của thầy (khoảng 3-5 câu sâu sắc, có hồn thầy bói)",
      drawScroll: forceScroll,
      talisman: {
        scrollTitle: "Quẻ Phong Hỏa Gia Nhân",
        luckRank: "THƯỢNG CÁT",
        hexagramLines: [1, 0, 1, 1, 0, 1],
        coins: ["Ngửa", "Ngửa", "Sấp"],
        wishFocus: "Tóm tắt ngắn 5-9 chữ đúng tâm nguyện sâu kín của thí chủ",
        poem: "Bốn câu thơ lục bát hoặc thất ngôn vần điệu ứng với mong muốn (ngăn cách bằng \\n)",
        masterVerdict:
          "Lời phê bút son ngắn gọn 2-3 câu chỉ rõ thời cơ và cách hành xử để đạt sở nguyện",
        timeHint: "Ứng vào: Giờ Thìn - Tỵ / Trong 7 ngày tới",
        sealText: "HUYỀN CƠ ẤN",
      },
    }),
  ]
    .filter(Boolean)
    .join("\n");
}

function normalizeTalisman(raw: unknown, wishFallback: string): TalismanScrollData | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.scrollTitle && !obj.masterVerdict) return null;

  const rawLines = Array.isArray(obj.hexagramLines) ? obj.hexagramLines : [];
  const hexagramLines: Array<0 | 1> = Array.from({ length: 6 }, (_, i) =>
    Number(rawLines[i]) === 0 ? 0 : 1
  );

  const rawCoins = Array.isArray(obj.coins) ? obj.coins : [];
  const coins: Array<"Ngửa" | "Sấp"> = Array.from({ length: 3 }, (_, i) =>
    String(rawCoins[i] || "").toLowerCase().includes("sấp") ? "Sấp" : "Ngửa"
  );

  return {
    scrollTitle: String(obj.scrollTitle || "Quẻ Thái Dương Khai Vận").trim(),
    luckRank: String(obj.luckRank || "THƯỢNG CÁT").trim().toUpperCase(),
    hexagramLines,
    coins,
    wishFocus: String(obj.wishFocus || wishFallback).slice(0, 64).trim(),
    poem:
      String(obj.poem || "").trim() ||
      "Mây tan trăng sáng tỏ đường xa,\nTâm định ắt nên chuyện thuận hòa.\nChờ đúng gió đông căng cánh biếc,\nSở cầu như ý nở muôn hoa.",
    masterVerdict:
      String(obj.masterVerdict || "").trim() ||
      "Tâm con đã quyết thì đừng ngả nghiêng vì lời bàn ra tán vào. Hãy chọn đúng một việc cốt lõi nhất mà dốc toàn tâm trong tuần này, quý nhân tự khắc xuất hiện nâng đỡ.",
    timeHint: String(obj.timeHint || "Ứng vận: Trong 3 – 9 ngày tới").trim(),
    sealText: String(obj.sealText || "HUYỀN CƠ ẤN").slice(0, 14).trim(),
  };
}

function buildFallbackSeerResponse(
  firstName: string,
  message: string,
  forceScroll: boolean,
  usedCountAfterThis: number
): {
  reply: string;
  waitLine: string | null;
  talisman: TalismanScrollData | null;
} {
  const shouldDraw = forceScroll || usedCountAfterThis >= 2;
  if (!shouldDraw) {
    return {
      reply: `Chà... ${firstName} này, nghe qua câu "${message.slice(
        0,
        60
      )}" của con, thầy cảm được bề ngoài con hỏi chuyện trước mắt, nhưng sâu trong bụng đang phân vân giữa việc giữ an toàn hay bước hẳn sang một ngả mới đúng không? Nói thật cho thầy nghe: điều con khao khát đạt được nhất lúc này rốt cuộc là sự công nhận, tiền tài hay sự bình yên trong lòng?`,
      waitLine: null,
      talisman: null,
    };
  }

  return {
    waitLine:
      "Khoan đã thí chủ... Đợi thầy đốt nén trầm, gieo ba đồng tiền cổ rồi họa quẻ lên giấy dó cho con nhìn thấu cơ duyên...",
    reply: `${firstName} à, thầy vừa gieo ba đồng tiền đồng xuống mặt án, hai ngửa một sấp — ấy là tượng Thiếu Dương đang vươn lên mạnh mẽ! Điều con đang canh cánh trong lòng thực chất không thiếu cơ hội, chỉ thiếu một cú dứt khoát từ chính con. Con xem kỹ lá xăm giấy dó thầy vừa điểm mực son dưới đây, rồi cho thầy biết trong lòng con đã chọn được bước đi đầu tiên chưa?`,
    talisman: {
      scrollTitle: "Quẻ Hỏa Phong Đỉnh",
      luckRank: "THƯỢNG CÁT",
      hexagramLines: [0, 1, 1, 1, 0, 1],
      coins: ["Ngửa", "Ngửa", "Sấp"],
      wishFocus: message.slice(0, 48),
      poem: "Lửa hồng đun vạc đúc vàng mười,\nTâm vững chí bền vận sáng tươi.\nBỏ bớt phân vân gom một mối,\nTin lành tìm đến nở trên môi.",
      masterVerdict:
        "Mong cầu của thí chủ đang vào độ chín. Đừng ôm đồm nhiều ngả cùng lúc; hãy tập trung dứt điểm mục tiêu lớn nhất trước mặt, tự khắc lộc và người trợ lực sẽ cùng hội tụ.",
      timeHint: "Ứng nghiệm: Giờ Thìn – Tỵ • Khởi sắc trong 7 ngày tới",
      sealText: "HUYỀN CƠ ẤN",
    },
  };
}

function mapMessageRow(row: Record<string, unknown>): {
  msg: SeerMessage;
  healed: boolean;
} {
  let talisman: TalismanScrollData | null = null;
  if (row.talisman_json) {
    try {
      talisman = JSON.parse(String(row.talisman_json));
    } catch {
      talisman = null;
    }
  }

  const role = row.role === "user" ? "user" : "assistant";
  let content = String(row.content || "");
  let waitLine = row.wait_line ? String(row.wait_line) : null;
  let healed = false;

  // Tự động làm sạch các tin nhắn cũ từng bị lưu nhầm dạng chuỗi ```json {...}
  if (role === "assistant" && looksLikeJsonArtifact(content)) {
    const salvaged = parseOrSalvageSeerJson(content);
    if (salvaged && typeof salvaged.reply === "string" && salvaged.reply.trim()) {
      content = salvaged.reply.trim();
      if (!waitLine && typeof salvaged.waitLine === "string" && salvaged.waitLine.trim()) {
        waitLine = salvaged.waitLine.trim();
      }
      if (!talisman && salvaged.drawScroll && salvaged.talisman) {
        talisman = normalizeTalisman(salvaged.talisman, "Tâm nguyện hanh thông");
      }
      healed = true;
    }
  }

  return {
    msg: {
      id: String(row.id),
      role,
      content,
      waitLine,
      talisman,
      createdAt: String(row.created_at),
    },
    healed,
  };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const today = getVietnamDateKey();
  const [cfg, rows] = await Promise.all([
    getAiRuntimeConfig(),
    dbAll<Record<string, unknown>>(
      "SELECT * FROM fortune_teller_messages WHERE user_id = ? AND chat_date = ? ORDER BY created_at ASC",
      [user.id, today]
    ),
  ]);

  const mapped = rows.map(mapMessageRow);
  const messages = mapped.map((item) => item.msg);

  // Ghi nhận lại bản đã làm sạch vào DB để các lần tải sau sạch hoàn toàn
  for (const item of mapped) {
    if (item.healed) {
      dbRun(
        "UPDATE fortune_teller_messages SET content = ?, wait_line = ?, talisman_json = ? WHERE id = ?",
        [
          item.msg.content,
          item.msg.waitLine || null,
          item.msg.talisman ? JSON.stringify(item.msg.talisman) : null,
          item.msg.id,
        ]
      ).catch(() => {});
    }
  }

  const usedToday = messages.filter((m) => m.role === "user").length;

  return NextResponse.json({
    today,
    configured: Boolean(cfg.apiKey),
    maxDailyQuestions: MAX_DAILY_QUESTIONS,
    usedToday,
    remainingToday: Math.max(0, MAX_DAILY_QUESTIONS - usedToday),
    messages,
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
    const requestScroll = Boolean(body.requestScroll);

    if (!message) {
      return NextResponse.json(
        { error: "Con hãy nói rõ điều đang trăn trở để thầy bắt mạch quẻ." },
        { status: 400 }
      );
    }

    const today = getVietnamDateKey();
    const existingRows = await dbAll<Record<string, unknown>>(
      "SELECT * FROM fortune_teller_messages WHERE user_id = ? AND chat_date = ? ORDER BY created_at ASC",
      [user.id, today]
    );
    const history = existingRows.map((r) => mapMessageRow(r).msg);
    const usedToday = history.filter((m) => m.role === "user").length;

    if (usedToday >= MAX_DAILY_QUESTIONS) {
      return NextResponse.json(
        {
          error: `Thiên cơ mỗi ngày chỉ mở tối đa ${MAX_DAILY_QUESTIONS} câu hỏi (<10 câu). Con hãy ngẫm kỹ lời thầy, sau 00:00 đêm nay lại ghé đạo quán nhé!`,
          usedToday,
          remainingToday: 0,
        },
        { status: 429 }
      );
    }

    const profileRow = await dbGet<Record<string, unknown>>(
      "SELECT chronotype, work_style, core_priority, energy_trait FROM oracle_profiles WHERE user_id = ?",
      [user.id]
    );

    const oracleHints = profileRow
      ? `nhịp sinh học "${profileRow.chronotype}", phong cách "${profileRow.work_style}", đang ưu tiên "${profileRow.core_priority}", tần số "${profileRow.energy_trait}"`
      : "";

    const firstName =
      user.fullName.trim().split(/\s+/).slice(-1)[0] || user.fullName;
    const birthMonthDay = user.birthday ? user.birthday.slice(5) : "";
    const usedCountAfterThis = usedToday + 1;

    // Tự động kích hoạt vẽ lá xăm nếu người hỏi nhắc từ khóa xin xăm/gieo quẻ/giấy/ảnh hoặc bấm nút xin lá xăm
    const lowerMsg = message.toLowerCase();
    const keywordWantsScroll =
      requestScroll ||
      lowerMsg.includes("gieo quẻ") ||
      lowerMsg.includes("lá xăm") ||
      lowerMsg.includes("vẽ quẻ") ||
      lowerMsg.includes("ra giấy") ||
      lowerMsg.includes("xin quẻ") ||
      lowerMsg.includes("xin xăm");

    const systemPrompt = buildSeerSystemPrompt({
      firstName,
      jobTitle: user.jobTitle,
      birthMonthDay,
      oracleHints,
      usedCountAfterThis,
      forceScroll: keywordWantsScroll,
    });

    const transcript = history
      .slice(-8)
      .map(
        (h) => `${h.role === "user" ? "Thí chủ" : "Thầy Huyền Cơ"}: ${h.content}`
      )
      .join("\n");

    const fullUserPrompt = transcript
      ? `Cuộc trò chuyện hôm nay:\n${transcript}\n\nLời mới của thí chủ: ${message}`
      : `Lời mở lời của thí chủ: ${message}`;

    const cfg = await getAiRuntimeConfig();
    let replyText = "";
    let waitLine: string | null = null;
    let talisman: TalismanScrollData | null = null;

    if (cfg.apiKey) {
      try {
        let rawOutput = "";
        if (cfg.provider === "gemini") {
          const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
          try {
            const res = await ai.interactions.create({
              model: cfg.model,
              system_instruction: systemPrompt,
              input: fullUserPrompt,
              response_format: {
                type: "text",
                mime_type: "application/json",
                schema: SEER_RESPONSE_SCHEMA,
              },
              generation_config: {
                max_output_tokens: 1600,
                temperature: 0.85,
              },
            });
            rawOutput = (res.output_text || "").trim();
          } catch {
            // Dự phòng nếu model tùy chỉnh không hỗ trợ schema
            const retry = await ai.interactions.create({
              model: cfg.model,
              system_instruction: systemPrompt,
              input: fullUserPrompt,
              generation_config: {
                max_output_tokens: 1600,
                temperature: 0.85,
              },
            });
            rawOutput = (retry.output_text || "").trim();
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
                { role: "user", content: fullUserPrompt },
              ],
              response_format: { type: "json_object" },
              max_tokens: 1600,
              temperature: 0.85,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            rawOutput = String(data?.choices?.[0]?.message?.content || "").trim();
          }
        }

        const parsed = parseOrSalvageSeerJson(rawOutput);
        if (parsed && parsed.reply) {
          replyText = String(parsed.reply).trim();
          const shouldDraw = Boolean(parsed.drawScroll) || keywordWantsScroll;
          if (shouldDraw) {
            talisman =
              normalizeTalisman(parsed.talisman, message) ||
              buildFallbackSeerResponse(
                firstName,
                message,
                true,
                usedCountAfterThis
              ).talisman;
            waitLine =
              String(parsed.waitLine || "").trim() ||
              "Khoan đã con... Đợi thầy thắp nén trầm, gieo ba đồng tiền cổ rồi họa lá xăm lên giấy dó cho con xem tận mắt...";
          }
        } else if (rawOutput && !looksLikeJsonArtifact(rawOutput)) {
          // Chỉ nhận trực tiếp khi thực sự là văn bản thuần (tuyệt đối không hiển thị chuỗi ```json thô)
          replyText = rawOutput;
          if (keywordWantsScroll) {
            const fb = buildFallbackSeerResponse(
              firstName,
              message,
              true,
              usedCountAfterThis
            );
            waitLine = fb.waitLine;
            talisman = fb.talisman;
          }
        }
      } catch (err) {
        console.warn("[POST /api/seer AI fallback]", err);
      }
    }

    if (!replyText) {
      const fb = buildFallbackSeerResponse(
        firstName,
        message,
        keywordWantsScroll,
        usedCountAfterThis
      );
      replyText = fb.reply;
      waitLine = fb.waitLine;
      talisman = fb.talisman;
    }

    const userIso = new Date().toISOString();
    const botIso = new Date(Date.now() + 5).toISOString();
    const userMsgId = `seer-u-${crypto.randomUUID()}`;
    const botMsgId = `seer-b-${crypto.randomUUID()}`;

    await dbRun(
      `INSERT INTO fortune_teller_messages
        (id, user_id, chat_date, role, content, wait_line, talisman_json, created_at)
       VALUES (?, ?, ?, 'user', ?, NULL, NULL, ?)`,
      [userMsgId, user.id, today, message, userIso]
    );

    await dbRun(
      `INSERT INTO fortune_teller_messages
        (id, user_id, chat_date, role, content, wait_line, talisman_json, created_at)
       VALUES (?, ?, ?, 'assistant', ?, ?, ?, ?)`,
      [
        botMsgId,
        user.id,
        today,
        replyText,
        waitLine,
        talisman ? JSON.stringify(talisman) : null,
        botIso,
      ]
    );

    return NextResponse.json({
      ok: true,
      usedToday: usedCountAfterThis,
      remainingToday: Math.max(0, MAX_DAILY_QUESTIONS - usedCountAfterThis),
      maxDailyQuestions: MAX_DAILY_QUESTIONS,
      userMessage: {
        id: userMsgId,
        role: "user",
        content: message,
        createdAt: userIso,
      },
      assistantMessage: {
        id: botMsgId,
        role: "assistant",
        content: replyText,
        waitLine,
        talisman,
        createdAt: botIso,
      },
    });
  } catch (err) {
    console.error("[POST /api/seer]", err);
    return NextResponse.json(
      { error: "Đạo quán đang vướng chút sương mờ, thí chủ thử hỏi lại nhé." },
      { status: 500 }
    );
  }
}
