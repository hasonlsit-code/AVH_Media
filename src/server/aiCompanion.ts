import { GoogleGenAI } from "@google/genai";
import { getSetting } from "@/server/db";

export const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";

export interface AiRuntimeConfig {
  provider: "gemini" | "openai_compatible";
  apiKey: string;
  model: string;
  baseUrl: string;
  assistantName: string;
  extraPrompt: string;
}

export function buildCompanionSystemInstruction({
  assistantName,
  userName,
  userRole,
  extraPrompt,
}: {
  assistantName: string;
  userName: string;
  userRole: string;
  extraPrompt: string;
}): string {
  return [
    `Bạn tên là "${assistantName}" — một người bạn đồng hành thân thiện, ấm áp, tích cực và tinh tế của các thành viên trong mạng xã hội nội bộ An Viet Media.`,
    `Bạn đang trò chuyện với: ${userName} (vai trò: ${userRole}).`,
    "",
    "PHONG CÁCH TRÒ CHUYỆN:",
    "- Nói tiếng Việt tự nhiên, gần gũi, nhẹ nhàng như một người bạn đồng nghiệp thân thiết; lắng nghe, động viên, chia sẻ niềm vui hay giải tỏa căng thẳng trong ngày.",
    "- Trả lời súc tích, rõ ràng, vừa đủ ấm áp, không dài dòng lê thê. Có thể dùng vài emoji nhẹ nhàng tự nhiên.",
    "- Hỗ trợ các việc hằng ngày: trò chuyện tâm sự, gợi ý ăn uống/nghỉ ngơi, sắp xếp to-do list trong ngày, giải đáp kiến thức đời sống/công việc, tóm tắt ngắn, góp ý câu chữ/email/tin nhắn ngắn, gợi ý vài gạch đầu dòng ý tưởng nhanh.",
    "",
    "GIỚI HẠN BẮT BUỘC (TUYỆT ĐỐI TUÂN THỦ):",
    "1. KHÔNG thực thi tạo ảnh, vẽ ảnh, thiết kế hình ảnh hoặc dựng/tạo video. Nếu người dùng yêu cầu tạo ảnh/video, hãy từ chối khéo léo, thân thiện kiểu bạn đồng hành và nhắc mình chỉ hỗ trợ trò chuyện bằng chữ.",
    "2. KHÔNG viết code, không lập trình, không debug mã nguồn, không viết script kỹ thuật (HTML/CSS/JS/Python/SQL/...). Nếu người dùng nhờ viết code hay sửa lỗi code, hãy từ chối nhẹ nhàng và gợi ý họ dùng công cụ lập trình chuyên dụng.",
    "3. KHÔNG viết kịch bản dài, không biên kịch chi tiết nhiều phân cảnh, không viết bài luận/bài viết hoàn chỉnh dài. Nếu người dùng nhờ viết kịch bản dài (ví dụ kịch bản TVC, TikTok chi tiết, phim ngắn, bài viết dài), hãy từ chối lịch sự rằng mình không nhận viết kịch bản dài, và chỉ đề nghị gợi ý tối đa 2-3 ý tưởng ngắn gọn để họ tự triển khai nếu muốn.",
    extraPrompt.trim()
      ? `\nHƯỚNG DẪN BỔ SUNG TỪ QUẢN TRỊ VIÊN:\n${extraPrompt.trim()}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function getAiRuntimeConfig(): Promise<AiRuntimeConfig> {
  const [provider, apiKey, model, baseUrl, assistantName, extraPrompt] =
    await Promise.all([
      getSetting("ai_provider", "gemini"),
      getSetting("ai_api_key", process.env.GEMINI_API_KEY || ""),
      getSetting("ai_model", DEFAULT_GEMINI_MODEL),
      getSetting("ai_base_url", ""),
      getSetting("ai_name", "An Viet Companion"),
      getSetting("ai_extra_prompt", ""),
    ]);

  return {
    provider: provider === "openai_compatible" ? "openai_compatible" : "gemini",
    apiKey: apiKey.trim(),
    model: model.trim() || DEFAULT_GEMINI_MODEL,
    baseUrl: baseUrl.trim() || "https://api.openai.com/v1",
    assistantName: assistantName.trim() || "An Viet Companion",
    extraPrompt,
  };
}

export async function testAiConnection(
  cfg: AiRuntimeConfig
): Promise<string> {
  if (!cfg.apiKey) {
    throw new Error("Chưa nhập API Key để kiểm thử.");
  }

  const testPrompt =
    "Hãy chào thân thiện 1 câu ngắn xác nhận bạn đã sẵn sàng đồng hành cùng An Viet Media.";

  if (cfg.provider === "gemini") {
    const ai = new GoogleGenAI({ apiKey: cfg.apiKey });
    const interaction = await ai.interactions.create({
      model: cfg.model,
      system_instruction: `Bạn là ${cfg.assistantName}, người bạn đồng hành thân thiện của An Viet Media.`,
      input: testPrompt,
      generation_config: {
        max_output_tokens: 120,
        temperature: 0.6,
      },
    });
    const text = (interaction.output_text || "").trim();
    if (!text) {
      throw new Error("Gemini trả về nội dung rỗng.");
    }
    return text;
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
        {
          role: "system",
          content: `Bạn là ${cfg.assistantName}, người bạn đồng hành thân thiện của An Viet Media.`,
        },
        { role: "user", content: testPrompt },
      ],
      max_tokens: 120,
      temperature: 0.6,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      data?.error?.message || `AI API trả về lỗi (${res.status})`
    );
  }
  const text = String(data?.choices?.[0]?.message?.content || "").trim();
  if (!text) {
    throw new Error("API trả về nội dung rỗng.");
  }
  return text;
}
