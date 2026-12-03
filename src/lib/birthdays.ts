import { UserProfile } from "@/types";

export interface BirthdayInfo {
  user: UserProfile;
  daysUntil: number;
  isToday: boolean;
  turningAge: number | null;
  day: number;
  month: number;
  formattedDate: string;
}

/**
 * Parse chuỗi YYYY-MM-DD an toàn theo giờ địa phương (tránh lệch múi giờ UTC).
 */
export function parseBirthday(birthdayStr: string): {
  year: number;
  month: number;
  day: number;
} | null {
  if (!birthdayStr) return null;
  const parts = birthdayStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return { year: parts[0], month: parts[1], day: parts[2] };
}

export function getBirthdayInfo(
  user: UserProfile,
  referenceDate: Date = new Date()
): BirthdayInfo | null {
  const parsed = parseBirthday(user.birthday);
  if (!parsed) return null;

  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  let nextBirthday = new Date(
    today.getFullYear(),
    parsed.month - 1,
    parsed.day
  );

  if (nextBirthday.getTime() < today.getTime()) {
    nextBirthday = new Date(
      today.getFullYear() + 1,
      parsed.month - 1,
      parsed.day
    );
  }

  const diffMs = nextBirthday.getTime() - today.getTime();
  const daysUntil = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const isToday = daysUntil === 0;
  const turningAge = user.hideBirthYear
    ? null
    : nextBirthday.getFullYear() - parsed.year;

  const formattedDate = `${String(parsed.day).padStart(2, "0")}/${String(
    parsed.month
  ).padStart(2, "0")}`;

  return {
    user,
    daysUntil,
    isToday,
    turningAge,
    day: parsed.day,
    month: parsed.month,
    formattedDate,
  };
}

export function getSortedBirthdays(
  users: UserProfile[],
  referenceDate: Date = new Date()
): BirthdayInfo[] {
  return users
    .map((u) => getBirthdayInfo(u, referenceDate))
    .filter((info): info is BirthdayInfo => info !== null)
    .sort((a, b) => a.daysUntil - b.daysUntil);
}

export function formatRelativeTime(isoDate: string): string {
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000)
  );
  if (diffSec < 45) return "Vừa xong";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} phút trước`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} giờ trước`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)} ngày trước`;
  const d = new Date(isoDate);
  return `${String(d.getDate()).padStart(2, "0")}/${String(
    d.getMonth() + 1
  ).padStart(2, "0")}/${d.getFullYear()}`;
}

export function formatChatTime(isoDate: string): string {
  const d = new Date(isoDate);
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}
