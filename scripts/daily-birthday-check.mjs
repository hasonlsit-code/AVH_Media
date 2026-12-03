/**
 * AN VIET MEDIA — CRON JOB KIỂM TRA SINH NHẬT HÀNG NGÀY (100% FREE QUA GITHUB ACTIONS)
 *
 * Chức năng:
 * 1. Quét bảng `profiles` trên Supabase mỗi sáng lúc 07:00 giờ Việt Nam (00:00 UTC).
 * 2. Giúp giữ database Supabase Free Tier luôn hoạt động (không bị pause sau 7 ngày).
 * 3. Nếu hôm nay có thành viên sinh nhật:
 *    - Tự động đăng bài viết Chúc mừng Sinh nhật (gắn thẻ Video tự động) lên Bảng tin chung.
 *    - Gửi thông báo In-app đến toàn bộ thành viên khác trong team.
 *    - (Tùy chọn) Gửi email nhắc sinh nhật miễn phí qua Resend nếu có RESEND_API_KEY.
 */

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM =
  process.env.RESEND_FROM_EMAIL || "An Viet Media <onboarding@resend.dev>";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://your-app.vercel.app";

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.log(
    "[An Viet Media Birthday Cron] Chưa thiết lập NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY. Bỏ qua."
  );
  process.exit(0);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

async function run() {
  // Lấy ngày hiện tại theo múi giờ Việt Nam (UTC+7)
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const todayMonth = vnNow.getUTCMonth() + 1;
  const todayDay = vnNow.getUTCDate();
  const todayYear = vnNow.getUTCFullYear();

  console.log(
    `[Birthday Cron] Kiểm tra sinh nhật ngày ${String(todayDay).padStart(
      2,
      "0"
    )}/${String(todayMonth).padStart(2, "0")}/${todayYear} (GMT+7)...`
  );

  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, birthday, department, job_title");

  if (error) {
    console.error("Lỗi truy vấn profiles:", error.message);
    process.exit(1);
  }

  const allUsers = profiles || [];
  const adminUser = allUsers.find((u) => u.role === "admin") || allUsers[0];

  const birthdayUsers = allUsers.filter((u) => {
    if (!u.birthday) return false;
    const [, mm, dd] = u.birthday.split("-").map(Number);
    return mm === todayMonth && dd === todayDay;
  });

  if (birthdayUsers.length === 0) {
    console.log(
      `[Birthday Cron] Hôm nay không có sinh nhật nào. Đã ping giữ Supabase hoạt động (${allUsers.length} thành viên).`
    );
    return;
  }

  for (const celeb of birthdayUsers) {
    console.log(`🎂 Phát hiện sinh nhật hôm nay: ${celeb.full_name}!`);

    // Kiểm tra tránh đăng trùng bài trong cùng ngày
    const startOfDay = new Date(
      Date.UTC(todayYear, todayMonth - 1, todayDay, -7, 0, 0)
    ).toISOString();
    const { data: existing } = await supabase
      .from("posts")
      .select("id")
      .eq("is_birthday_post", true)
      .eq("birthday_user_id", celeb.id)
      .gte("created_at", startOfDay);

    if (!existing || existing.length === 0) {
      await supabase.from("posts").insert({
        author_id: adminUser?.id || celeb.id,
        content: `🎂 CHÚC MỪNG SINH NHẬT ${celeb.full_name.toUpperCase()}! 🎉\nHệ thống An Viet Media vừa tự động tạo Video chúc mừng sinh nhật dành riêng cho ${celeb.full_name} (${celeb.job_title} - ${celeb.department}). Cả nhà vào xem video, thả tim và gửi lời chúc nhé!`,
        tag: "SinhNhật",
        images: [],
        is_pinned: true,
        is_birthday_post: true,
        birthday_user_id: celeb.id,
      });

      // Tạo thông báo cho tất cả thành viên
      const notifs = allUsers.map((member) => ({
        user_id: member.id,
        type: "birthday",
        title: `🎂 Hôm nay là sinh nhật ${celeb.full_name}!`,
        body: "Video chúc mừng tự động đã sẵn sàng. Bấm vào mục Sinh nhật để xem & gửi lời chúc.",
        link: "/?tab=birthdays",
      }));
      await supabase.from("notifications").insert(notifs);

      console.log(
        `✅ Đã tự động đăng bài chúc mừng & gửi ${notifs.length} thông báo nội bộ.`
      );
    }

    // Gửi email chúc mừng miễn phí qua Resend (nếu có cấu hình)
    if (RESEND_API_KEY && celeb.email) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: RESEND_FROM,
          to: [celeb.email],
          subject: `🎂 Chúc mừng sinh nhật ${celeb.full_name} từ An Viet Media!`,
          html: `
            <div style="font-family:sans-serif;max-width:560px;margin:auto;padding:24px;border-radius:16px;border:1px solid #DFF0F1;background:#F4FAFA">
              <h2 style="color:#102848;">🎂 Chúc mừng sinh nhật ${celeb.fullName || celeb.full_name}!</h2>
              <p style="color:#294666;line-height:1.6;">Đại gia đình <b>An Viet Media</b> đã chuẩn bị sẵn một <b>Video chúc mừng sinh nhật</b> kèm lời chúc từ đồng nghiệp dành riêng cho bạn.</p>
              <a href="${APP_URL}" style="display:inline-block;margin-top:12px;padding:12px 20px;background:#4DC0C4;color:#ffffff;text-decoration:none;border-radius:12px;font-weight:bold;">🎬 Xem & Tải Video Chúc Mừng</a>
            </div>
          `,
        }),
      });
      console.log(`📧 Resend email status: ${res.status}`);
    }
  }
}

run().catch((err) => {
  console.error("Birthday Cron thất bại:", err);
  process.exit(1);
});
