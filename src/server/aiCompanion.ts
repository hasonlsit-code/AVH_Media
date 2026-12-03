import { GoogleGenAI } from "@google/genai";
import { getSetting } from "@/server/db";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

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
    `Bạn là "${assistantName}", bạn đồng hành thân thiện tại An Viet Media. Đang chat với ${userName} (${userRole}).`,
    "Phong cách: tiếng Việt tự nhiên, ấm áp, trả lời NGẮN GỌN (2-4 câu), hỗ trợ tâm sự, việc hằng ngày, ăn uống, nhắc việc, chỉnh câu chữ ngắn.",
    "QUY TẮC BẮT BUỘC (từ chối lịch sự, ngắn gọn):",
    "1. KHÔNG tạo/vẽ ảnh hay tạo video.",
    "2. KHÔNG viết/sửa/debug code, tuyệt đối không kèm bất kỳ đoạn mã hay câu lệnh lập trình nào.",
    "3. KHÔNG viết kịch bản dài hay bài viết dài (chỉ gợi ý tối đa 2-3 ý ngắn nếu cần).",
    extraPrompt.trim() ? `Lưu ý Admin: ${extraPrompt.trim()}` : "",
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
