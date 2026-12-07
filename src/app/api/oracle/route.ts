import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import { dbAll, dbGet, dbRun } from "@/server/db";
import { getSessionUser } from "@/server/auth";
import { getAiRuntimeConfig } from "@/server/aiCompanion";
import { getVietnamDateKey } from "@/lib/sudoku";
import { DailyFortune } from "@/types";

export const dynamic = "force-dynamic";

const ORACLE_FORTUNE_SCHEMA = {
  type: "object",
  properties: {
    luckTier: {
      type: "string",
      description: "Đại Cát, Thượng Cát hoặc Cát Lành",
    },
    poem: {
      type: "string",
      description:
        "4 câu thơ lục bát hoặc thất ngôn vần điệu ứng với tượng đũa và mong cầu, ngăn cách bằng xuống dòng",
    },
    wishReading: {
      type: "string",
      description:
        "Lời giải đáp trực diện, sâu sắc và ấm áp (2-3 câu) cho đúng điều người dùng vừa nhập muốn xin quẻ",
    },
    researchInsight: {
      type: "string",
      description:
        "Giải nghĩa ngắn gọn vì sao tượng 6 chiếc đũa âm dương (Thượng quái - Hạ quái) và giờ gieo lại ứng với mong cầu này",
    },
    workFortune: {
      type: "string",
      description: "Lời khuyên thực tế cho công việc & dự án trong ngày (2 câu)",
    },
    connectionFortune: {
      type: "string",
      description:
        "Lời khuyên về nhân duyên, đồng đội & tinh thần sức khỏe hôm nay (2 câu)",
    },
    luckyScore: {
      type: "integer",
      description: "Chỉ số cát tường từ 82 đến 99",
    },
    goldenHour: {
      type: "string",
      description: "Khung giờ đẹp nhất hôm nay, ví dụ 09:30 – 11:30",
    },
    luckyColor: {
      type: "string",
      description: "Màu sắc mang lại may mắn hôm nay",
    },
    microAction: {
      type: "string",
      description: "1 hành động nhỏ may mắn dễ làm ngay trong 2 phút",
    },
  },
  required: [
    "luckTier",
    "poem",
    "wishReading",
    "researchInsight",
    "workFortune",
    "connectionFortune",
    "luckyScore",
    "goldenHour",
    "luckyColor",
    "microAction",
  ],
};

interface TrigramInfo {
  code: string;
  symbol: string;
  element: string;
  trigramName: string;
}

const TRIGRAMS: Record<string, TrigramInfo> = {
  "111": { code: "111", symbol: "☰", element: "Thiên", trigramName: "Càn" },
  "110": { code: "110", symbol: "☱", element: "Trạch", trigramName: "Đoài" },
  "101": { code: "101", symbol: "☲", element: "Hỏa", trigramName: "Ly" },
  "100": { code: "100", symbol: "☳", element: "Lôi", trigramName: "Chấn" },
  "011": { code: "011", symbol: "☴", element: "Phong", trigramName: "Tốn" },
  "010": { code: "010", symbol: "☵", element: "Thủy", trigramName: "Khảm" },
  "001": { code: "001", symbol: "☶", element: "Sơn", trigramName: "Cấn" },
  "000": { code: "000", symbol: "☷", element: "Địa", trigramName: "Khôn" },
};

// Bảng tên chuẩn 64 quẻ Kinh Dịch theo khóa "Thượng_Hạ"
const HEXAGRAM_TITLES: Record<string, { num: number; name: string }> = {
  "111_111": { num: 1, name: "Quẻ Thuần Càn (Khởi Vận Hanh Thông)" },
  "000_000": { num: 2, name: "Quẻ Thuần Khôn (Đất Lành Chở Che)" },
  "010_100": { num: 3, name: "Quẻ Thủy Lôi Truân (Mầm Xanh Vươn Nắng)" },
  "001_010": { num: 4, name: "Quẻ Sơn Thủy Mông (Khai Mở Trí Sáng)" },
  "010_111": { num: 5, name: "Quẻ Thủy Thiên Nhu (Thời Cơ Chín Muồi)" },
  "111_010": { num: 6, name: "Quẻ Thiên Thủy Tụng (Hóa Giải Thuận Hòa)" },
  "000_010": { num: 7, name: "Quẻ Địa Thủy Sư (Vững Vàng Đội Ngũ)" },
  "010_000": { num: 8, name: "Quẻ Thủy Địa Tỷ (Gắn Kết Tương Trợ)" },
  "011_111": { num: 9, name: "Quẻ Phong Thiên Tiểu Súc (Tích Tiểu Thành Đại)" },
  "111_110": { num: 10, name: "Quẻ Thiên Trạch Lý (Vững Bước Đường Xa)" },
  "000_111": { num: 11, name: "Quẻ Địa Thiên Thái (Thiên Địa Giao Hòa)" },
  "111_000": { num: 12, name: "Quẻ Thiên Địa Bĩ (Chuyển Mình Khai Sáng)" },
  "111_101": { num: 13, name: "Quẻ Thiên Hỏa Đồng Nhân (Đồng Tâm Hiệp Lực)" },
  "101_111": { num: 14, name: "Quẻ Hỏa Thiên Đại Hữu (Tài Lộc Rực Rỡ)" },
  "000_001": { num: 15, name: "Quẻ Địa Sơn Khiêm (Khiêm Nhu Đắc Lộc)" },
  "100_000": { num: 16, name: "Quẻ Lôi Địa Dự (Hứng Khởi Đón Tin Vui)" },
  "110_100": { num: 17, name: "Quẻ Trạch Lôi Tùy (Thuận Dòng Đắc Lợi)" },
  "001_011": { num: 18, name: "Quẻ Sơn Phong Cổ (Đổi Mới Thành Công)" },
  "000_110": { num: 19, name: "Quẻ Địa Trạch Lâm (Phúc Khí Lâm Môn)" },
  "011_000": { num: 20, name: "Quẻ Phong Địa Quan (Thấu Suốt Cơ Duyên)" },
  "101_100": { num: 21, name: "Quẻ Hỏa Lôi Phệ Hạp (Quyết Đoán Khai Thông)" },
  "001_101": { num: 22, name: "Quẻ Sơn Hỏa Bí (Sáng Tạo Thăng Hoa)" },
  "001_000": { num: 23, name: "Quẻ Sơn Địa Bác (Buông Nhẹ Đón Mới)" },
  "000_100": { num: 24, name: "Quẻ Địa Lôi Phục (Dương Khí Hồi Sinh)" },
  "111_100": { num: 25, name: "Quẻ Thiên Lôi Vô Vọng (Chân Thành Đắc Phúc)" },
  "001_111": { num: 26, name: "Quẻ Sơn Thiên Đại Súc (Nội Lực Sung Mãn)" },
  "001_100": { num: 27, name: "Quẻ Sơn Lôi Di (Bồi Đắp Sức Khỏe)" },
  "110_011": { num: 28, name: "Quẻ Trạch Phong Đại Quá (Bứt Phá Phi Thường)" },
  "010_010": { num: 29, name: "Quẻ Thuần Khảm (Bền Chí Vượt Sóng)" },
  "101_101": { num: 30, name: "Quẻ Thuần Ly (Hào Quang Tỏa Rạng)" },
  "110_001": { num: 31, name: "Quẻ Trạch Sơn Hàm (Tâm Ý Tương Thông)" },
  "100_011": { num: 32, name: "Quẻ Lôi Phong Hằng (Kiên Định Bền Lâu)" },
  "111_001": { num: 33, name: "Quẻ Thiên Sơn Độn (Tĩnh Tâm Dưỡng Sức)" },
  "100_111": { num: 34, name: "Quẻ Lôi Thiên Đại Tráng (Khí Thế Vươn Cao)" },
  "101_000": { num: 35, name: "Quẻ Hỏa Địa Tấn (Thăng Tiến Rộng Mở)" },
  "000_101": { num: 36, name: "Quẻ Địa Hỏa Minh Di (Giữ Lửa Nội Tâm)" },
  "011_101": { num: 37, name: "Quẻ Phong Hỏa Gia Nhân (Ấm Êm Hòa Thuận)" },
  "101_110": { num: 38, name: "Quẻ Hỏa Trạch Khuê (Dị Biệt Hóa Duyên)" },
  "010_001": { num: 39, name: "Quẻ Thủy Sơn Kiển (Chuyển Khó Hóa Lành)" },
  "100_010": { num: 40, name: "Quẻ Lôi Thủy Giải (Cởi Mở Hanh Thông)" },
  "001_110": { num: 41, name: "Quẻ Sơn Trạch Tổn (Tinh Gọn Đắc Lộc)" },
  "011_100": { num: 42, name: "Quẻ Phong Lôi Ích (Tài Vận Gia Tăng)" },
  "110_111": { num: 43, name: "Quẻ Trạch Thiên Quải (Dứt Khoát Đón Lộc)" },
  "111_011": { num: 44, name: "Quẻ Thiên Phong Cấu (Cơ Duyên Bất Ngờ)" },
  "110_000": { num: 45, name: "Quẻ Trạch Địa Tụy (Quý Nhân Hội Tụ)" },
  "000_011": { num: 46, name: "Quẻ Địa Phong Thăng (Vươn Lên Từng Bậc)" },
  "110_010": { num: 47, name: "Quẻ Trạch Thủy Khốn (Vững Tâm Hóa Giải)" },
  "010_011": { num: 48, name: "Quẻ Thủy Phong Tỉnh (Mạch Nguồn Dồi Dào)" },
  "110_101": { num: 49, name: "Quẻ Trạch Hỏa Cách (Đổi Mới Đột Phá)" },
  "101_011": { num: 50, name: "Quẻ Hỏa Phong Đỉnh (Vững Vàng Thành Tựu)" },
  "100_100": { num: 51, name: "Quẻ Thuần Chấn (Khởi Động Mạnh Mẽ)" },
  "001_001": { num: 52, name: "Quẻ Thuần Cấn (An Tĩnh Tự Tại)" },
  "011_001": { num: 53, name: "Quẻ Phong Sơn Tiệm (Tiến Bước Vững Chắc)" },
  "100_110": { num: 54, name: "Quẻ Lôi Trạch Quy Muội (Hài Hòa Nhân Duyên)" },
  "100_101": { num: 55, name: "Quẻ Lôi Hỏa Phong (Đầy Đặn Thịnh Vượng)" },
  "101_001": { num: 56, name: "Quẻ Hỏa Sơn Lữ (Trải Nghiệm Đắc Ý)" },
  "011_011": { num: 57, name: "Quẻ Thuần Tốn (Gió Lành Đưa Lối)" },
  "110_110": { num: 58, name: "Quẻ Thuần Đoài (Niềm Vui Lan Tỏa)" },
  "011_010": { num: 59, name: "Quẻ Phong Thủy Hoán (Mây Tan Trời Sáng)" },
  "010_110": { num: 60, name: "Quẻ Thủy Trạch Tiết (Điều Độ Vững Bền)" },
  "011_110": { num: 61, name: "Quẻ Phong Trạch Trung Phu (Tín Nghĩa Viên Mãn)" },
  "100_001": { num: 62, name: "Quẻ Lôi Sơn Tiểu Quá (Chăm Chút Chi Tiết)" },
  "010_101": { num: 63, name: "Quẻ Thủy Hỏa Ký Tế (Mọi Sự Viên Thành)" },
  "101_010": { num: 64, name: "Quẻ Hỏa Thủy Vị Tế (Khởi Mở Hành Trình Mới)" },
};

function getVietnamHourSign(now = new Date()): string {
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const h = vnTime.getUTCHours();
  const m = String(vnTime.getUTCMinutes()).padStart(2, "0");
  const hh = String(h).padStart(2, "0");
  const branches = [
    "Giờ Tý",
    "Giờ Sửu",
    "Giờ Dần",
    "Giờ Mão",
    "Giờ Thìn",
    "Giờ Tỵ",
    "Giờ Ngọ",
    "Giờ Mùi",
    "Giờ Thân",
    "Giờ Dậu",
    "Giờ Tuất",
    "Giờ Hợi",
  ];
  const branchIdx = Math.floor(((h + 1) % 24) / 2);
  return `${branches[branchIdx]} (${hh}:${m})`;
}

function resolveHexagramFromChopsticks(chopsticks: Array<"Dương" | "Âm">) {
  const bits = chopsticks.map((c) => (c === "Dương" ? "1" : "0"));
  const lowerKey = `${bits[0]}${bits[1]}${bits[2]}`;
  const upperKey = `${bits[3]}${bits[4]}${bits[5]}`;
  const lower = TRIGRAMS[lowerKey] || TRIGRAMS["111"];
  const upper = TRIGRAMS[upperKey] || TRIGRAMS["101"];
  const found = HEXAGRAM_TITLES[`${upperKey}_${lowerKey}`] || {
    num: 14,
    name: "Quẻ Hỏa Thiên Đại Hữu",
  };
  const yangCount = chopsticks.filter((c) => c === "Dương").length;
  const yinCount = 6 - yangCount;

  return {
    hexagramNumber: found.num,
    hexagramName: found.name,
    upper,
    lower,
    yangCount,
    yinCount,
  };
}

function generateRandomChopsticks(): Array<"Dương" | "Âm"> {
  const sticks: Array<"Dương" | "Âm"> = [];
  for (let i = 0; i < 6; i++) {
    sticks.push(crypto.randomInt(0, 2) === 1 ? "Dương" : "Âm");
  }
  return sticks;
}

function parseJsonSafe(raw: string): Record<string, unknown> | null {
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
    return null;
  }
}

async function callConfiguredAiJson(
  systemPrompt: string,
  userPrompt: string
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
            schema: ORACLE_FORTUNE_SCHEMA,
          },
          generation_config: {
            max_output_tokens: 1350,
            temperature: 0.85,
          },
        });
        raw = (res.output_text || "").trim();
      } catch {
        const retry = await ai.interactions.create({
          model: cfg.model,
          system_instruction: systemPrompt,
          input: userPrompt,
          generation_config: {
            max_output_tokens: 1350,
            temperature: 0.85,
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
          max_tokens: 1350,
          temperature: 0.85,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        raw = String(data?.choices?.[0]?.message?.content || "").trim();
      }
    }

    return raw ? parseJsonSafe(raw) : null;
  } catch (err) {
    console.warn("[Oracle AI fallback]", err);
    return null;
  }
}

function buildFallbackChopstickFortune({
  firstName,
  jobTitle,
  wishTopic,
  chopsticks,
  castTimeSign,
  dateKey,
}: {
  firstName: string;
  jobTitle: string;
  wishTopic: string;
  chopsticks: Array<"Dương" | "Âm">;
  castTimeSign: string;
  dateKey: string;
}): DailyFortune {
  const hex = resolveHexagramFromChopsticks(chopsticks);
  const seed = (firstName + dateKey + wishTopic + chopsticks.join(""))
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  const colors = [
    "Xanh Ngọc Lam",
    "Vàng Hổ Phách",
    "Đỏ Chu Sa",
    "Xanh Lá Trúc",
    "Trắng Ánh Kim",
  ];
  const hours = [
    "09:00 – 11:00",
    "10:00 – 11:45",
    "14:00 – 16:00",
    "15:00 – 17:00",
  ];
  const luckTiers = ["Đại Cát", "Thượng Cát", "Cát Lành"];

  return {
    hexagramNumber: hex.hexagramNumber,
    hexagramName: hex.hexagramName,
    luckTier: luckTiers[seed % luckTiers.length],
    poem: `Sáu đũa gieo xuống chiếu lành,\n${hex.upper.element} trên ${hex.lower.element} dưới kết thành duyên may.\nTâm thành cầu chuyện hôm nay,\nVững lòng tiến bước lộc đầy trong tay.`,
    wishTopic,
    chopsticks,
    castTimeSign,
    wishReading: `Ứng theo điều ${firstName} vừa cầu về "${wishTopic}", tượng ${hex.yangCount} đũa Dương – ${hex.yinCount} đũa Âm cho thấy cơ hội đang mở ra theo chiều thuận. Chỉ cần bạn chủ động chốt bước đầu tiên rõ ràng, kết quả trong ngày sẽ êm xuôi vượt mong đợi.`,
    researchInsight: `Bộ 6 chiếc đũa đổ ra gồm ${hex.yangCount} Dương • ${hex.yinCount} Âm vào ${castTimeSign}, kết thành Thượng quái ${hex.upper.trigramName} (${hex.upper.element}) và Hạ quái ${hex.lower.trigramName} (${hex.lower.element}) — chủ về sự thông suốt và quý nhân đồng hành.`,
    workFortune: `Trong công việc (${jobTitle || "thành viên"}), hôm nay thuận lợi để giải quyết dứt điểm việc quan trọng nhất thay vì ôm đồm nhiều đầu việc lẻ.`,
    connectionFortune:
      "Sự cởi mở, nhẹ nhàng khi trao đổi với đồng nghiệp hôm nay sẽ mang lại sự phối hợp ăn ý, đồng thời nhớ ăn uống đúng bữa để giữ nền sức khỏe bền bỉ.",
    luckyScore: 85 + (seed % 14),
    goldenHour: hours[seed % hours.length],
    luckyColor: colors[seed % colors.length],
    microAction:
      "Uống một ngụm nước ấm, hít sâu 3 nhịp và bắt tay ngay vào việc đầu tiên liên quan đến điều bạn vừa cầu.",
  };
}

async function castChopstickFortune({
  firstName,
  jobTitle,
  wishTopic,
  chopsticks,
  castTimeSign,
  dateKey,
}: {
  firstName: string;
  jobTitle: string;
  wishTopic: string;
  chopsticks: Array<"Dương" | "Âm">;
  castTimeSign: string;
  dateKey: string;
}): Promise<DailyFortune> {
  const hex = resolveHexagramFromChopsticks(chopsticks);
  const fallback = buildFallbackChopstickFortune({
    firstName,
    jobTitle,
    wishTopic,
    chopsticks,
    castTimeSign,
    dateKey,
  });

  const sys = [
    "Bạn là bậc thầy giải quẻ Đổ Đũa Âm Dương cổ truyền kết hợp Kinh Dịch ứng dụng dành cho thành viên An Viet Media.",
    "Người dùng đã thành tâm nhập điều muốn cầu xin hôm nay và xóc đổ 6 chiếc đũa tre âm dương (tương ứng 6 hào từ dưới lên tạo thành Thượng quái & Hạ quái).",
    "Hãy luận giải TRỰC DIỆN, SÁT VỚI MONG CẦU người dùng vừa nhập, văn phong ấm áp, sâu sắc, tích cực, khích lệ hành động và giữ gìn sức khỏe.",
    "TUYỆT ĐỐI không hù dọa xui rủi tiêu cực. Trong câu chữ dùng dấu nháy đơn '...' thay vì dấu ngoặc kép thẳng.",
  ].join("\n");

  const prompt = [
    `Ngày gieo: ${dateKey} | Thời khắc đổ đũa: ${castTimeSign}`,
    `Người gieo: ${firstName} (${jobTitle})`,
    `ĐIỀU MUỐN XIN QUẺ HÔM NAY: "${wishTopic}"`,
    `KẾT QUẢ 6 ĐŨA ÂM DƯƠNG ĐỔ RA: [${chopsticks.join(", ")}] (${hex.yangCount} đũa Dương, ${hex.yinCount} đũa Âm)`,
    `TƯỢNG QUẺ ỨNG HIỆN: Quẻ số #${hex.hexagramNumber} - ${hex.hexagramName} (Thượng quái ${hex.upper.trigramName}/${hex.upper.element} ${hex.upper.symbol}, Hạ quái ${hex.lower.trigramName}/${hex.lower.element} ${hex.lower.symbol})`,
    "Hãy luận giải thật cuốn hút và bám sát mong cầu trên.",
  ].join("\n");

  const parsed = await callConfiguredAiJson(sys, prompt);
  if (parsed && parsed.wishReading && parsed.workFortune) {
    return {
      hexagramNumber: hex.hexagramNumber,
      hexagramName: hex.hexagramName,
      luckTier: String(parsed.luckTier || fallback.luckTier).trim(),
      poem: String(parsed.poem || fallback.poem).trim(),
      wishTopic,
      chopsticks,
      castTimeSign,
      wishReading: String(parsed.wishReading).trim(),
      researchInsight: String(
        parsed.researchInsight || fallback.researchInsight
      ).trim(),
      workFortune: String(parsed.workFortune).trim(),
      connectionFortune: String(
        parsed.connectionFortune || fallback.connectionFortune
      ).trim(),
      luckyScore: Math.max(
        80,
        Math.min(99, Math.round(Number(parsed.luckyScore) || fallback.luckyScore))
      ),
      goldenHour: String(parsed.goldenHour || fallback.goldenHour).trim(),
      luckyColor: String(parsed.luckyColor || fallback.luckyColor).trim(),
      microAction: String(parsed.microAction || fallback.microAction).trim(),
    };
  }

  return fallback;
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const today = getVietnamDateKey();
  const [todaySession, historyRows] = await Promise.all([
    dbGet<Record<string, unknown>>(
      "SELECT * FROM oracle_daily_sessions WHERE user_id = ? AND fortune_date = ?",
      [user.id, today]
    ),
    dbAll<Record<string, unknown>>(
      "SELECT fortune_date, fortune_json FROM oracle_daily_sessions WHERE user_id = ? AND fortune_json IS NOT NULL ORDER BY fortune_date DESC LIMIT 8",
      [user.id]
    ),
  ]);

  let todayFortune: DailyFortune | null = null;
  if (todaySession?.fortune_json) {
    try {
      todayFortune = JSON.parse(String(todaySession.fortune_json));
    } catch {
      todayFortune = null;
    }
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
    const today = getVietnamDateKey();
    const now = new Date().toISOString();

    const existingSession = await dbGet<Record<string, unknown>>(
      "SELECT * FROM oracle_daily_sessions WHERE user_id = ? AND fortune_date = ?",
      [user.id, today]
    );

    if (existingSession?.fortune_json) {
      return NextResponse.json(
        {
          error:
            "Mỗi ngày chỉ gieo 1 quẻ duy nhất! Bạn hãy xem lại lời quẻ hôm nay bên dưới, hẹn sau 00:00 lại đổ đũa gieo quẻ mới nhé.",
          todayFortune: JSON.parse(String(existingSession.fortune_json)),
        },
        { status: 400 }
      );
    }

    const rawWish = String(body.wishTopic || "").trim();
    const wishTopic =
      rawWish.slice(0, 180) ||
      "Vận trình công việc, tài lộc & bình an trong ngày hôm nay";

    // Nhận kết quả 6 chiếc đũa vừa đổ trên giao diện (hoặc tự tung ngẫu nhiên an toàn)
    let chopsticks: Array<"Dương" | "Âm">;
    if (Array.isArray(body.chopsticks) && body.chopsticks.length === 6) {
      chopsticks = body.chopsticks.map((s: unknown) =>
        s === "Âm" ? "Âm" : "Dương"
      );
    } else {
      chopsticks = generateRandomChopsticks();
    }

    const castTimeSign = getVietnamHourSign();
    const displayFirstName =
      user.fullName.trim().split(/\s+/).slice(-1)[0] || user.fullName;

    const fortune = await castChopstickFortune({
      firstName: displayFirstName,
      jobTitle: user.jobTitle,
      wishTopic,
      chopsticks,
      castTimeSign,
      dateKey: today,
    });

    await dbRun(
      `INSERT INTO oracle_daily_sessions (user_id, fortune_date, questions_json, answers_json, fortune_json, created_at, updated_at)
       VALUES (?, ?, '[]', ?, ?, ?, ?)
       ON CONFLICT (user_id, fortune_date) DO UPDATE SET
         answers_json = ?, fortune_json = ?, updated_at = ?`,
      [
        user.id,
        today,
        JSON.stringify([{ wishTopic, chopsticks, castTimeSign }]),
        JSON.stringify(fortune),
        now,
        now,
        JSON.stringify([{ wishTopic, chopsticks, castTimeSign }]),
        JSON.stringify(fortune),
        now,
      ]
    );

    return NextResponse.json({
      ok: true,
      today,
      todayFortune: fortune,
    });
  } catch (err) {
    console.error("[POST /api/oracle]", err);
    return NextResponse.json(
      { error: "Không thể gieo quẻ lúc này, vui lòng thử lại." },
      { status: 500 }
    );
  }
}
