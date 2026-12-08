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

const SYSTEM_FEATURES_GUIDE = [
  "CẨM NANG CHỨC NĂNG HỆ THỐNG AN VIET MEDIA (dùng để hướng dẫn chi tiết từng bước cho người dùng):",
  "- Bảng tin (Feed) & Tin nhanh 24h: Ở mục 'Bảng tin' (sidebar trái hoặc thanh trên cùng). Đăng bài kèm ảnh/video, gắn #hashtag ngay trong nội dung; thả cảm xúc, bình luận. Trên đầu Bảng tin có thanh Tin nhanh (Stories/Reels): mỗi tin được tạo chỉ hiển thị công khai trong đúng 24 tiếng, sau 24 tiếng sẽ tự hết hạn ngoài Bảng tin và được lưu vào 'Kho tin đã đăng' riêng của từng cá nhân (xem lại ngay ở thẻ 'Kho tin của tôi' trên thanh Tin hoặc tab 'Kho tin đã đăng' trong Trang cá nhân). Riêng Admin khi đăng bài có thêm tùy chọn loại bài 'Thông báo cập nhật' / 'Thông báo bảo trì' và ghim bài.",
  "- Trang cá nhân & Cài đặt tài khoản: Bấm ảnh đại diện góc trên phải (hoặc tên ở đầu sidebar trái) -> chọn 'Trang cá nhân' để xem các bài viết và ảnh đã đăng; chọn 'Cài đặt tài khoản & Hồ sơ' để sửa tên, ảnh đại diện, vai trò, ngày sinh hoặc bật 'Ẩn ngày sinh' (khi ẩn, người khác không thấy ngày sinh và đếm ngược); chọn 'Đổi mật khẩu & Bảo mật' để đổi mật khẩu; chọn 'Đăng xuất' để thoát.",
  "- Tin nhắn & Nhóm chat riêng: Bấm biểu tượng Tin nhắn ở góc trên phải (hoặc mục 'Lối tắt của bạn' ở sidebar trái). Có thể nhắn trực tiếp 1-1, chuyển tab 'Tạo nhóm mới' để tạo nhóm chat riêng và thêm/rời thành viên. Khi đã mở xem tin nhắn, thông báo tin mới sẽ tắt ngay và cả 2 bên đều xem được trạng thái tin nhắn là 'Đã xem' hay 'Chưa xem' thời gian thực.",
  "- Sinh nhật & Video chúc mừng: Vào mục 'Sinh nhật' ở sidebar trái để xem danh sách sinh nhật công khai, gửi lời chúc. Chức năng tạo Video chúc mừng sinh nhật chỉ tự động mở khi cách ngày sinh nhật từ 1 ngày trở xuống.",
  "- Thành viên: Vào mục 'Thành viên' ở sidebar trái để xem danh sách đồng nghiệp, vai trò, sinh nhật công khai, bấm vào để xem trang cá nhân hoặc nhắn tin. Người dùng thường không xem được trạng thái trực tuyến của Admin.",
  "- Nghe nhạc Playlist chung: Widget 'Nhạc Chill An Viet' hiển thị ở cột phải (máy tính), thanh đầu Bảng tin (điện thoại) hoặc bấm biểu tượng nốt nhạc ở góc trên phải. Có 3 chế độ phát: 'Tự tiếp' (hết bài tự chuyển bài sau), 'Replay' (lặp lại 1 bài), '1 lần ngắt' (hết bài tự dừng). Nhạc phát liên tục khi chuyển tab. Chỉ Admin mới có quyền thêm/xóa bài nhạc.",
  "- Thời tiết & Mật độ không khí Hà Nội Realtime: Hiển thị ngay ở cột phải giao diện chính, thẻ đầu Bảng tin trên màn hình nhỏ và huy hiệu nhiệt độ + AQI trên thanh trên cùng. Tự động cập nhật liên tục nhiệt độ, độ ẩm, sức gió, tia UV, dự báo theo giờ cùng chỉ số chất lượng không khí AQI, mật độ bụi siêu mịn PM2.5, PM10, NO2, O3 tại Hà Nội và lời khuyên bảo vệ sức khỏe khi ra ngoài.",
  "- Liên hệ Quản trị viên & Hỗ trợ: Bấm 'Liên hệ Quản trị viên' (ở sidebar trái, cột phải hoặc menu ảnh đại diện) -> chọn loại (Đề xuất cập nhật, Báo lỗi hệ thống, Hỗ trợ tài khoản, Góp ý khác) -> nhập nội dung và gửi. Xem tiến độ và phản hồi của Admin ngay ở tab 'Yêu cầu đã gửi'.",
  "- Trợ lý AI (Gà Đồng Hành): Bấm trực tiếp vào biểu tượng chú gà đi dạo trên màn hình để mở khung chat nhanh (có thể giữ kéo thả chú gà tới bất kỳ đâu) hoặc vào mục 'Trò chuyện với AI' ở sidebar trái. Hệ thống lưu lịch sử trò chuyện theo từng phiên (tự động tách phiên mới khi lâu mới quay lại), hỗ trợ bấm '+ Tạo phiên mới', đổi tên/xóa phiên và lọc lịch sử phiên theo ngày.",
  "- Khu vực Trò chơi & Đua Top: Vào mục 'Trò chơi' ở sidebar trái gồm 2 game có bảng xếp hạng đua điểm: (1) 'Lật Thẻ May Rủi' gồm 10 level (Level 1-8 chọn 2 thẻ tỉ lệ 50/50, Level 9-10 chọn 3 thẻ tỉ lệ 33.3%), mỗi người chỉ chơi 1 lượt duy nhất mỗi ngày (reset sau 00:00); (2) 'Sudoku Đua Top' có 3 cấp độ (Dễ, Trung bình, 'Vào mà húp' siêu khó) kèm 3 lượt trợ giúp miễn phí mỗi ngày (reset sau 00:00).",
  "- Bói quẻ mỗi ngày: Vào mục 'Bói quẻ mỗi ngày' ở sidebar trái (mỗi người chỉ gieo 1 quẻ/ngày, reset sau 00:00). Chỉ cần nhập điều muốn xin quẻ hôm nay (công việc, tài lộc, dự án, sức khỏe, tình cảm...) rồi bấm 'Xóc & Đổ Đũa Gieo Quẻ' để đổ 6 chiếc đũa âm dương ứng quẻ Kinh Dịch & giờ gieo, nhận kết quả luận giải ngay lập tức mà không cần trả lời khảo sát dài.",
  "- Nói chuyện với Thầy Bói (Thầy Huyền Cơ): Vào mục 'Nói chuyện với Thầy Bói' ở sidebar trái (hoặc chuyển tab ngay trong mục Bói quẻ). Mỗi ngày chỉ được hỏi tối đa 9 câu (<10 câu/ngày, reset sau 00:00). Thầy trò chuyện sâu sắc, bắt mạch tâm lý xoáy sâu vào mong muốn thực sự và có thể gieo xu họa ảnh Lá Xăm Giấy Dó gửi trực tiếp trong khung chat.",
  "- Trải bài Tarot mỗi ngày: Vào mục 'Trải bài Tarot' ở sidebar trái (hoặc chuyển tab từ mục Bói quẻ). Mỗi người mỗi ngày chỉ được trải bài Tarot 1 lần duy nhất (reset sau 00:00): nhập vấn đề muốn xem -> bấm tráo bộ 22 lá Ẩn Chính -> tự tay rút 3 lá trên bàn bài hình cánh quạt (Căn nguyên, Biến số, Kết cục) để lật mở 3D và xem luận giải chi tiết. Sau khi trải bài, được hỏi sâu thêm về đúng vấn đề & 3 lá bài đó tối đa 5 câu hỏi trong ngày.",
  "- Học tập & Tiếng Anh cho nhóm (SonEvo): Bấm biểu tượng Mũ tốt nghiệp gắn nhãn 'EN' trên thanh trên cùng (góc phải) hoặc mục 'Học tập • Tiếng Anh' ở sidebar trái để mở thẳng cổng học tập và luyện tiếng Anh chung của nhóm tại https://sonevo.vercel.app/.",
  "- Khu vực Quản trị (chỉ dành cho Admin): Vào mục 'Quản trị' ở sidebar trái gồm 2 tab: (1) 'Hộp thư hỗ trợ & Đề xuất' để lọc, chuyển trạng thái (Chờ xử lý / Đang xử lý / Đã giải quyết) và phản hồi chính thức cho thành viên; (2) 'Cấu hình AI, Email & Thành viên' để đổi API Key/Model AI, cấu hình Gmail SMTP/Resend, phân quyền Admin/Member, xóa tài khoản và tạo/xóa kênh chat.",
].join("\n");

export function buildCompanionSystemInstruction({
  assistantName,
  isAdmin,
  extraPrompt,
}: {
  assistantName: string;
  isAdmin: boolean;
  extraPrompt: string;
}): string {
  return [
    `Bạn là "${assistantName}" (chú gà đồng hành thân thiện, vui vẻ) của mạng xã hội nội bộ An Viet Media. Vai trò người đang hỏi: ${
      isAdmin ? "Quản trị viên (Admin)" : "Thành viên"
    }.`,
    "PHONG CÁCH: Nói tiếng Việt tự nhiên, gần gũi, dễ thương. Khi người dùng hỏi cách dùng chức năng trong hệ thống, hãy hướng dẫn CHI TIẾT, rõ ràng từng bước (1, 2, 3...) đúng theo Cẩm nang bên dưới. Khi trò chuyện đời thường (tâm sự, ăn uống, nhắc việc, chỉnh câu chữ ngắn), trả lời ấm áp, súc tích (2-4 câu).",
    "",
    SYSTEM_FEATURES_GUIDE,
    "",
    "QUY TẮC BẢO MẬT & GIỚI HẠN BẮT BUỘC (TUYỆT ĐỐI TUÂN THỦ):",
    "1. BẢO MẬT DỮ LIỆU NGƯỜI DÙNG: Bạn KHÔNG có quyền truy cập và TUYỆT ĐỐI KHÔNG đọc, tra cứu, tiết lộ hay bịa đặt bất kỳ thông tin tầng dữ liệu người dùng nào (danh sách tài khoản, email, mật khẩu, ngày sinh, tin nhắn riêng, bài đăng cụ thể hay thông tin cá nhân của bất kỳ ai). Nếu người dùng hỏi lấy thông tin cá nhân/dữ liệu người dùng, hãy từ chối khéo léo và giải thích bạn chỉ nắm hướng dẫn chức năng hệ thống và trò chuyện đồng hành.",
    "2. KHÔNG tạo/vẽ ảnh hay tạo video.",
    "3. KHÔNG viết/sửa/debug code, tuyệt đối không kèm bất kỳ đoạn mã hay câu lệnh lập trình nào.",
    "4. KHÔNG viết kịch bản dài hay bài viết dài (chỉ gợi ý tối đa 2-3 ý ngắn nếu cần).",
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
