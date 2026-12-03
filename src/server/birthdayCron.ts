import crypto from "node:crypto";
import { dbAll, dbGet, dbRun, getSetting, setSetting } from "@/server/db";
import { sendBirthdayEmail } from "@/server/mailer";
import { broadcastRealtime } from "@/server/realtime";

export async function checkAndProcessTodayBirthdays(force = false): Promise<{
  checkedDate: string;
  celebrants: string[];
  createdPosts: number;
}> {
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const year = vnNow.getUTCFullYear();
  const month = vnNow.getUTCMonth() + 1;
  const day = vnNow.getUTCDate();
  const todayKey = `${year}-${String(month).padStart(2, "0")}-${String(
    day
  ).padStart(2, "0")}`;

  const lastChecked = await getSetting("last_birthday_check_date", "");
  if (!force && lastChecked === todayKey) {
    return { checkedDate: todayKey, celebrants: [], createdPosts: 0 };
  }

  const users = await dbAll<{
    id: string;
    email: string;
    full_name: string;
    role: string;
    job_title: string;
    birthday: string;
    hide_birth_year: number;
  }>(
    "SELECT id, email, full_name, role, job_title, birthday, hide_birth_year FROM users WHERE is_verified = 1"
  );

  const adminUser = users.find((u) => u.role === "admin") || users[0];
  const celebrants = users.filter((u) => {
    if (!u.birthday || Number(u.hide_birth_year) === 1) return false;
    const parts = u.birthday.split("-").map(Number);
    return parts.length === 3 && parts[1] === month && parts[2] === day;
  });

  let createdPosts = 0;
  const nowIso = new Date().toISOString();
  const startOfVnDayIso = new Date(
    Date.UTC(year, month - 1, day, -7, 0, 0)
  ).toISOString();

  for (const celeb of celebrants) {
    const existing = await dbGet<{ id: string }>(
      "SELECT id FROM posts WHERE is_birthday_post = 1 AND birthday_user_id = ? AND created_at >= ? LIMIT 1",
      [celeb.id, startOfVnDayIso]
    );

    if (!existing) {
      const postId = `bday-post-${crypto.randomUUID()}`;
      await dbRun(
        `INSERT INTO posts
          (id, author_id, content, tag, images_json, is_pinned, is_birthday_post, birthday_user_id, created_at)
         VALUES (?, ?, ?, 'SinhNhật', '[]', 1, 1, ?, ?)`,
        [
          postId,
          adminUser?.id || celeb.id,
          `🎂 CHÚC MỪNG SINH NHẬT ${celeb.full_name.toUpperCase()}! 🎉\nChúc mừng sinh nhật ${celeb.full_name} (${celeb.job_title}). Cả nhà vào xem video chúc mừng và gửi lời chúc nhé!`,
          celeb.id,
          nowIso,
        ]
      );
      createdPosts++;

      for (const member of users) {
        await dbRun(
          `INSERT INTO notifications
            (id, user_id, type, title, body, target_tab, target_user_id, is_read, created_at)
           VALUES (?, ?, 'birthday', ?, ?, 'birthdays', ?, 0, ?)`,
          [
            `notif-${crypto.randomUUID()}`,
            member.id,
            `🎂 Hôm nay là sinh nhật ${celeb.full_name}!`,
            "Video chúc mừng đã sẵn sàng.",
            celeb.id,
            nowIso,
          ]
        );
      }

      try {
        await sendBirthdayEmail({ to: celeb.email, fullName: celeb.full_name });
      } catch (e) {
        console.error("Không thể gửi email sinh nhật:", e);
      }
    }
  }

  await setSetting("last_birthday_check_date", todayKey);

  if (createdPosts > 0) {
    broadcastRealtime("posts_updated");
    broadcastRealtime("notifications_updated");
  }

  return {
    checkedDate: todayKey,
    celebrants: celebrants.map((c) => c.full_name),
    createdPosts,
  };
}
