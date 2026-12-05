import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { dbAll, dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { getAiRuntimeConfig } from "@/server/aiCompanion";
import { getVietnamDateKey } from "@/lib/sudoku";
import { DailyFortune, OracleProfile, OracleQuestion } from "@/types";

export const dynamic = "force-dynamic";

async function callConfiguredAiJson(
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 1200
): Promise<string | null> {
  const cfg = await getAiRuntimeConfig();
  if (!cfg.apiKey) return null;

  try {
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
          },
          generation_config: {
            max_output_tokens: Math.max(maxTokens, 1100),
            temperature: 0.85,
          },
        });
        return (res.output_text || "").trim() || null;
      } catch {
        const retry = await ai.interactions.create({
          model: cfg.model,
          system_instruction: systemPrompt,
          input: userPrompt,
          generation_config: {
            max_output_tokens: Math.max(maxTokens, 1100),
            temperature: 0.85,
          },
        });
        return (retry.output_text || "").trim() || null;
      }
    }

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
        max_tokens: maxTokens,
        temperature: 0.85,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return String(data?.choices?.[0]?.message?.content || "").trim() || null;
  } catch (err) {
    console.warn("[Oracle AI fallback]", err);
    return null;
  }
}

function extractJsonBlock(raw: string): unknown {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const firstBrace = cleaned.search(/[\[{]/);
  if (firstBrace > 0) {
    return JSON.parse(cleaned.slice(firstBrace));
  }
  return JSON.parse(cleaned);
}

function buildFallbackQuestions(dateKey: string): OracleQuestion[] {
  const seed = dateKey
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  const bank1: OracleQuestion[] = [
    {
      id: "q1",
      pillar: "Nhịp sinh học & Cảm xúc (Affective Check-in)",
      question:
        "Khi vừa bắt đầu ngày hôm nay, nguồn năng lượng bên trong bạn giống với hình ảnh nào nhất?",
      options: [
        "☀️ Tia nắng sớm: Tỉnh táo, sẵn sàng bứt tốc ngay",
        "🌊 Mặt hồ tĩnh: Điềm đạm, muốn làm từng việc chắc chắn",
        "🔥 Ngọn lửa ấm: Đầy cảm hứng sáng tạo và muốn thử cái mới",
        "🌿 Cơn gió nhẹ: Hơi chậm nhịp, cần khởi động từ tốn",
      ],
    },
    {
      id: "q1",
      pillar: "Năng lượng nhận thức (Circadian Rhythm)",
      question:
        "Trạng thái tâm trí hiện tại của bạn đang nghiêng về tần số nào nhất?",
      options: [
        "⚡ Sắc bén & quyết đoán, muốn chốt nhanh đầu việc",
        "🎨 Bay bổng & giàu trí tưởng tượng",
        "🤝 Muốn trò chuyện, kết nối và lắng nghe mọi người",
        "🧘 Cần không gian yên tĩnh để tập trung sâu",
      ],
    },
  ];

  const bank2: OracleQuestion[] = [
    {
      id: "q2",
      pillar: "Trạng thái Dòng chảy (Flow State — Csikszentmihalyi)",
      question:
        "Đâu là thử thách hoặc mục tiêu chính bạn muốn hóa giải đẹp nhất trong hôm nay?",
      options: [
        "🎯 Hoàn thành xuất sắc một đầu việc quan trọng đang chờ",
        "💡 Tìm ra ý tưởng đột phá cho dự án / sản phẩm",
        "💬 Tháo gỡ nút thắt giao tiếp hoặc phối hợp nhóm mượt hơn",
        "⚖️ Giữ cân bằng, không để bản thân bị quá tải",
      ],
    },
    {
      id: "q2",
      pillar: "Động lực Mục tiêu (Goal Framing)",
      question:
        "Nếu tối nay nhìn lại ngày hôm nay, điều gì sẽ khiến bạn mỉm cười hài lòng nhất?",
      options: [
        "🏆 Vượt tiến độ công việc khó nhằn nhất",
        "✨ Học hoặc tạo ra được một thành phẩm thật ưng ý",
        "💛 Mang lại niềm vui và năng lượng tích cực cho đồng đội",
        "🌱 Chăm sóc tốt tinh thần và giữ nhịp làm việc bền bỉ",
      ],
    },
  ];

  const bank3: OracleQuestion[] = [
    {
      id: "q3",
      pillar: "Trực giác phóng chiếu (Jungian Synchronicity)",
      question:
        "Hãy chọn ngay biểu tượng thu hút ánh nhìn của bạn ở giây đầu tiên để kết nối quẻ hôm nay:",
      options: [
        "🐉 Kim Long Vượt Mây — Biểu tượng của cơ hội & bứt phá",
        "🪷 Liên Hoa Tỏa Sáng — Biểu tượng của sự minh mẫn & hài hòa",
        "🧭 La Bàn Ánh Sao — Biểu tượng của định hướng chuẩn xác",
        "🎋 Trúc Xanh Đón Gió — Biểu tượng của bản lĩnh & dẻo dai",
      ],
    },
    {
      id: "q3",
      pillar: "Cộng hưởng biểu tượng (Projective Archetype)",
      question:
        "Trong khoảnh khắc này, cổ vật nào dưới đây gợi cho bạn cảm giác may mắn nhất?",
      options: [
        "🔔 Chuông Gió Bạch Ngọc — Tin vui và quý nhân tương trợ",
        "📜 Cuộn Thư Vàng — Trí tuệ sáng suốt và lời giải thông suốt",
        "💎 Thạch Anh Tím — Trực giác nhạy bén và cảm hứng nghệ thuật",
        "🏮 Đèn Lồng Đỏ — Nhiệt huyết ấm áp và tài lộc hanh thông",
      ],
    },
  ];

  return [
    bank1[seed % bank1.length],
    bank2[(seed + 1) % bank2.length],
    bank3[(seed + 2) % bank3.length],
  ];
}

async function generateDailyQuestions(
  profile: OracleProfile,
  jobTitle: string,
  dateKey: string
): Promise<OracleQuestion[]> {
  const sys = [
    "Bạn là chuyên gia tâm lý học hành vi ứng dụng kết hợp nghệ thuật gieo quẻ phương Đông hiện đại.",
    "Hãy tạo ĐÚNG 3 câu hỏi trắc nghiệm ngắn gọn, cuốn hút bằng tiếng Việt để khảo sát trạng thái trong ngày của người dùng trước khi gieo quẻ.",
    "Dựa trên 3 nền tảng nghiên cứu: (1) Nhịp sinh học & Cảm xúc đầu ngày (Circadian/Affect), (2) Trạng thái Dòng chảy công việc (Flow State), (3) Trực giác biểu tượng phóng chiếu (Jungian Archetype).",
    "CHỈ trả về JSON hợp lệ dạng mảng 3 phần tử, KHÔNG giải thích thêm:",
    '[{"id":"q1","pillar":"...","question":"...","options":["...","...","...","..."]}, ...]',
  ].join("\n");

  const prompt = `Ngày: ${dateKey}. Vai trò công việc: ${jobTitle}. Hồ sơ nền: nhịp năng lượng "${profile.chronotype}", phong cách "${profile.workStyle}", ưu tiên "${profile.corePriority}", tính cách "${profile.energyTrait}". Tạo 3 câu hỏi mới mẻ, gần gũi, mỗi câu 4 lựa chọn có emoji sinh động.`;

  const raw = await callConfiguredAiJson(sys, prompt, 520);
  if (raw) {
    try {
      const parsed = extractJsonBlock(raw);
      if (Array.isArray(parsed) && parsed.length >= 3) {
        const normalized: OracleQuestion[] = parsed.slice(0, 3).map((item, idx) => ({
          id: `q${idx + 1}`,
          pillar: String(item?.pillar || ` Khía cạnh #${idx + 1}`).trim(),
          question: String(item?.question || "").trim(),
          options: Array.isArray(item?.options)
            ? item.options.slice(0, 4).map((o: unknown) => String(o).trim()).filter(Boolean)
            : [],
        }));
        if (
          normalized.every(
            (q) => q.question.length > 8 && q.options.length >= 3
          )
        ) {
          return normalized;
        }
      }
    } catch {
      // Fallback bên dưới
    }
  }

  return buildFallbackQuestions(dateKey);
}

function buildFallbackFortune(
  fullName: string,
  jobTitle: string,
  profile: OracleProfile,
  answers: { question: string; answer: string }[],
  dateKey: string
): DailyFortune {
  const seed = (fullName + dateKey + answers.map((a) => a.answer).join(""))
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  const hexagrams = [
    {
      num: 14,
      name: "Quẻ Hỏa Thiên Đại Hữu",
      tier: "Đại Cát",
      poem: "Mặt trời tỏa rạng giữa trời cao,\nÝ sáng tâm thông lộc dạt dào.\nĐồng đội chung tay thêm vững bước,\nViệc khó hôm nay hóa nhẹ nhàng.",
      color: "Vàng Hổ Phách",
    },
    {
      num: 37,
      name: "Quẻ Phong Hỏa Gia Nhân",
      tier: "Thượng Cát",
      poem: "Gió thổi lửa hồng ấm bốn phương,\nLời hay ý đẹp mở trăm đường.\nTập trung một đích đừng phân tán,\nThành quả chiều về rạng sắc hương.",
      color: "Xanh Ngọc Lam",
    },
    {
      num: 46,
      name: "Quẻ Địa Phong Thăng",
      tier: "Thượng Cát",
      poem: "Mầm xanh vươn thẳng đón mây lành,\nTừng bước kiên trì nghiệp tất thành.\nQuý nhân bên cạnh trao gợi mở,\n Vững vàng tiến bước đón tin nhanh.",
      color: "Xanh Lá Trúc",
    },
    {
      num: 61,
      name: "Quẻ Phong Trạch Trung Phu",
      tier: "Cát Lành",
      poem: "Tâm sáng như gương chiếu mặt hồ,\nChân thành kết nối vạn duyên phô.\nGiữ nhịp khoan thai mà chuẩn xác,\nÝ tưởng đơm hoa đẹp bất ngờ.",
      color: "Trắng Ánh Kim",
    },
  ];

  const picked = hexagrams[seed % hexagrams.length];
  const goldenHour = profile.chronotype.includes("Sáng")
    ? "08:45 – 11:00"
    : profile.chronotype.includes("Đêm") || profile.chronotype.includes("Chiều")
    ? "14:30 – 17:00"
    : "09:30 – 11:30";

  return {
    hexagramNumber: picked.num,
    hexagramName: picked.name,
    luckTier: picked.tier,
    poem: picked.poem,
    researchInsight: `Dựa trên nhịp năng lượng (${profile.chronotype}) và phong cách "${profile.workStyle}", tâm trí bạn hôm nay đạt hiệu suất cao nhất khi gom các việc cùng nhóm lại thay vì chuyển ngữ cảnh liên tục.`,
    workFortune: `Trong vai trò ${jobTitle || "thành viên"}, hôm nay rất thuận lợi để bạn chốt gọn đầu việc trọng tâm trong khung giờ vàng. Một chi tiết tinh tế bạn chăm chút sẽ tạo ấn tượng tốt bất ngờ.`,
    connectionFortune:
      "Sự cởi mở và một lời khen đúng lúc dành cho đồng nghiệp sẽ giúp không khí làm việc nhóm hôm nay cực kỳ ăn ý và suôn sẻ.",
    luckyScore: 84 + (seed % 15),
    goldenHour,
    luckyColor: picked.color,
    microAction:
      "Dành 2 phút viết ra 1 đầu việc quan trọng nhất hôm nay và hoàn thành nó trước khi mở mạng xã hội.",
  };
}

async function castFortune(
  fullName: string,
  jobTitle: string,
  birthday: string,
  profile: OracleProfile,
  answers: { question: string; answer: string }[],
  dateKey: string
): Promise<DailyFortune> {
  const sys = [
    "Bạn là bậc thầy luận quẻ Kinh Dịch hiện đại kết hợp Tâm lý học Năng suất (Flow & Chronobiology) dành cho thành viên An Viet Media.",
    "Dựa vào hồ sơ nền của thành viên và 3 câu trả lời hôm nay, hãy gieo 1 quẻ tích cực, sâu sắc, truyền cảm hứng và cá nhân hóa sát thực tế.",
    "TUYỆT ĐỐI không phán xui xẻo tiêu cực gây hoang mang; luôn hướng tới giải pháp chủ động, may mắn và khích lệ.",
    "CHỈ trả về đúng 1 object JSON hợp lệ (KHÔNG kèm markdown hay lời dẫn):",
    '{"hexagramNumber":14,"hexagramName":"Quẻ ...","luckTier":"Đại Cát | Thượng Cát | Trung Cát","poem":"4 câu thơ ngắn vần điệu xuống dòng bằng \\n","researchInsight":"1-2 câu phân tích tâm lý học ứng dụng từ câu trả lời hôm nay","workFortune":"Lời khuyên công việc cụ thể hôm nay (2-3 câu)","connectionFortune":"Lời khuyên giao tiếp đồng đội & cảm xúc (1-2 câu)","luckyScore":92,"goldenHour":"09:30 - 11:30","luckyColor":"Xanh Ngọc Lam","microAction":"1 hành động nhỏ 2 phút kích hoạt may mắn & năng suất"}',
  ].join("\n");

  const birthMonthDay = birthday ? birthday.slice(5) : "ẩn";
  const qaText = answers
    .map((a, idx) => `${idx + 1}. ${a.question} -> Chọn: ${a.answer}`)
    .join("\n");

  const prompt = [
    `Ngày gieo quẻ: ${dateKey}`,
    `Tên gọi: ${fullName} | Vai trò: ${jobTitle} | Sinh nhật (MM-DD): ${birthMonthDay}`,
    `Hồ sơ gốc: Nhịp sinh học="${profile.chronotype}", Phong cách làm việc="${profile.workStyle}", Ưu tiên="${profile.corePriority}", Năng lượng="${profile.energyTrait}"`,
    `Câu trả lời hôm nay:\n${qaText}`,
  ].join("\n");

  const raw = await callConfiguredAiJson(sys, prompt, 620);
  if (raw) {
    try {
      const p = extractJsonBlock(raw) as Record<string, unknown>;
      if (p && p.hexagramName && p.workFortune) {
        return {
          hexagramNumber: Math.max(
            1,
            Math.min(64, Number(p.hexagramNumber) || 14)
          ),
          hexagramName: String(p.hexagramName),
          luckTier: String(p.luckTier || "Thượng Cát"),
          poem: String(p.poem || ""),
          researchInsight: String(p.researchInsight || ""),
          workFortune: String(p.workFortune || ""),
          connectionFortune: String(p.connectionFortune || ""),
          luckyScore: Math.max(
            78,
            Math.min(99, Math.round(Number(p.luckyScore) || 90))
          ),
          goldenHour: String(p.goldenHour || "09:30 – 11:30"),
          luckyColor: String(p.luckyColor || "Xanh Ngọc Lam"),
          microAction: String(
            p.microAction ||
              "Uống một ngụm nước ấm và chọn 1 việc quan trọng nhất để bắt đầu ngay."
          ),
        };
      }
    } catch {
      // Fallback bên dưới
    }
  }

  return buildFallbackFortune(fullName, jobTitle, profile, answers, dateKey);
}

function mapProfileRow(row: Record<string, unknown>): OracleProfile {
  return {
    userId: String(row.user_id),
    chronotype: String(row.chronotype || ""),
    workStyle: String(row.work_style || ""),
    corePriority: String(row.core_priority || ""),
    energyTrait: String(row.energy_trait || ""),
    updatedAt: String(row.updated_at || ""),
  };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const today = getVietnamDateKey();
  const [profileRow, todaySession, historyRows] = await Promise.all([
    dbGet<Record<string, unknown>>(
      "SELECT * FROM oracle_profiles WHERE user_id = ?",
      [user.id]
    ),
    dbGet<Record<string, unknown>>(
      "SELECT * FROM oracle_daily_sessions WHERE user_id = ? AND fortune_date = ?",
      [user.id, today]
    ),
    dbAll<Record<string, unknown>>(
      "SELECT fortune_date, fortune_json FROM oracle_daily_sessions WHERE user_id = ? AND fortune_json IS NOT NULL ORDER BY fortune_date DESC LIMIT 7",
      [user.id]
    ),
  ]);

  const profile = profileRow ? mapProfileRow(profileRow) : null;
  let todayFortune: DailyFortune | null = null;
  let todayQuestions: OracleQuestion[] = [];

  if (todaySession) {
    if (todaySession.fortune_json) {
      try {
        todayFortune = JSON.parse(String(todaySession.fortune_json));
      } catch {
        todayFortune = null;
      }
    }
    if (todaySession.questions_json) {
      try {
        todayQuestions = JSON.parse(String(todaySession.questions_json));
      } catch {
        todayQuestions = [];
      }
    }
  }

  // Nếu đã có hồ sơ 1 lần & hôm nay chưa bói quẻ mà chưa sinh câu hỏi -> sinh và lưu câu hỏi hôm nay
  if (profile && !todayFortune && todayQuestions.length === 0) {
    todayQuestions = await generateDailyQuestions(
      profile,
      user.jobTitle,
      today
    );
    const now = new Date().toISOString();
    await dbRun(
      `INSERT INTO oracle_daily_sessions (user_id, fortune_date, questions_json, answers_json, fortune_json, created_at, updated_at)
       VALUES (?, ?, ?, '[]', NULL, ?, ?)
       ON CONFLICT (user_id, fortune_date) DO UPDATE SET questions_json = ?, updated_at = ?`,
      [
        user.id,
        today,
        JSON.stringify(todayQuestions),
        now,
        now,
        JSON.stringify(todayQuestions),
        now,
      ]
    );
  }

  const history = historyRows
    .map((r) => {
      try {
        return {
          date: String(r.fortune_date),
          fortune: JSON.parse(String(r.fortune_json)) as DailyFortune,
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean);

  return NextResponse.json({
    today,
    profile,
    todayQuestions,
    todayFortune,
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
    const action = String(body.action || "");
    const today = getVietnamDateKey();
    const now = new Date().toISOString();

    // 1. Lưu hồ sơ nền tảng (chỉ hỏi 1 lần duy nhất, có thể cập nhật lại nếu muốn)
    if (action === "save_profile") {
      const chronotype = String(body.chronotype || "").trim();
      const workStyle = String(body.workStyle || "").trim();
      const corePriority = String(body.corePriority || "").trim();
      const energyTrait = String(body.energyTrait || "").trim();

      if (!chronotype || !workStyle || !corePriority || !energyTrait) {
        return NextResponse.json(
          { error: "Vui lòng chọn đầy đủ 4 thông tin bản sắc năng lượng." },
          { status: 400 }
        );
      }

      await dbRun(
        `INSERT INTO oracle_profiles (user_id, chronotype, work_style, core_priority, energy_trait, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (user_id) DO UPDATE SET
           chronotype = ?, work_style = ?, core_priority = ?, energy_trait = ?, updated_at = ?`,
        [
          user.id,
          chronotype,
          workStyle,
          corePriority,
          energyTrait,
          now,
          now,
          chronotype,
          workStyle,
          corePriority,
          energyTrait,
          now,
        ]
      );

      const profile: OracleProfile = {
        userId: user.id,
        chronotype,
        workStyle,
        corePriority,
        energyTrait,
        updatedAt: now,
      };

      // Kiểm tra phiên hôm nay, nếu chưa có câu hỏi thì sinh ngay bằng AI
      const existingSession = await dbGet<Record<string, unknown>>(
        "SELECT * FROM oracle_daily_sessions WHERE user_id = ? AND fortune_date = ?",
        [user.id, today]
      );

      let todayQuestions: OracleQuestion[] = [];
      let todayFortune: DailyFortune | null = null;

      if (existingSession?.fortune_json) {
        try {
          todayFortune = JSON.parse(String(existingSession.fortune_json));
        } catch {
          todayFortune = null;
        }
      }

      if (!todayFortune) {
        todayQuestions = await generateDailyQuestions(
          profile,
          user.jobTitle,
          today
        );
        await dbRun(
          `INSERT INTO oracle_daily_sessions (user_id, fortune_date, questions_json, answers_json, fortune_json, created_at, updated_at)
           VALUES (?, ?, ?, '[]', NULL, ?, ?)
           ON CONFLICT (user_id, fortune_date) DO UPDATE SET questions_json = ?, updated_at = ?`,
          [
            user.id,
            today,
            JSON.stringify(todayQuestions),
            now,
            now,
            JSON.stringify(todayQuestions),
            now,
          ]
        );
      }

      return NextResponse.json({
        ok: true,
        profile,
        todayQuestions,
        todayFortune,
      });
    }

    // 2. Gieo quẻ trong ngày (giới hạn nghiêm ngặt 1 quẻ / ngày)
    if (action === "cast") {
      const profileRow = await dbGet<Record<string, unknown>>(
        "SELECT * FROM oracle_profiles WHERE user_id = ?",
        [user.id]
      );
      if (!profileRow) {
        return NextResponse.json(
          { error: "Vui lòng hoàn thành hồ sơ năng lượng lần đầu trước khi bói quẻ." },
          { status: 400 }
        );
      }

      const existingSession = await dbGet<Record<string, unknown>>(
        "SELECT * FROM oracle_daily_sessions WHERE user_id = ? AND fortune_date = ?",
        [user.id, today]
      );

      if (existingSession?.fortune_json) {
        return NextResponse.json(
          {
            error:
              "Hôm nay bạn đã gieo quẻ duy nhất trong ngày rồi! Hẹn gặp lại sau 00:00 ngày mai nhé.",
            todayFortune: JSON.parse(String(existingSession.fortune_json)),
          },
          { status: 400 }
        );
      }

      const rawAnswers = Array.isArray(body.answers) ? body.answers : [];
      const answers = rawAnswers
        .slice(0, 4)
        .map((a: Record<string, unknown>) => ({
          question: String(a?.question || "").trim(),
          answer: String(a?.answer || "").trim(),
        }))
        .filter((a: { question: string; answer: string }) => a.question && a.answer);

      if (answers.length < 3) {
        return NextResponse.json(
          { error: "Vui lòng trả lời đủ 3 câu hỏi dẫn dắt trước khi gieo quẻ." },
          { status: 400 }
        );
      }

      const profile = mapProfileRow(profileRow);
      const displayFirstName =
        user.fullName.trim().split(/\s+/).slice(-1)[0] || user.fullName;

      const fortune = await castFortune(
        displayFirstName,
        user.jobTitle,
        user.birthday || "",
        profile,
        answers,
        today
      );

      await dbRun(
        `INSERT INTO oracle_daily_sessions (user_id, fortune_date, questions_json, answers_json, fortune_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (user_id, fortune_date) DO UPDATE SET
           answers_json = ?, fortune_json = ?, updated_at = ?`,
        [
          user.id,
          today,
          existingSession?.questions_json
            ? String(existingSession.questions_json)
            : "[]",
          JSON.stringify(answers),
          JSON.stringify(fortune),
          now,
          now,
          JSON.stringify(answers),
          JSON.stringify(fortune),
          now,
        ]
      );

      return NextResponse.json({
        ok: true,
        today,
        todayFortune: fortune,
      });
    }

    return NextResponse.json(
      { error: "Hành động không hợp lệ." },
      { status: 400 }
    );
  } catch (err) {
    console.error("[POST /api/oracle]", err);
    return NextResponse.json(
      { error: "Không thể xử lý quẻ hôm nay, vui lòng thử lại." },
      { status: 500 }
    );
  }
}
