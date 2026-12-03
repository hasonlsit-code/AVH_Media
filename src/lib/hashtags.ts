import { Post } from "@/types";

export const ADMIN_POST_TYPES = {
  UPDATE: "ThôngBáoCậpNhật",
  MAINTENANCE: "ThôngBáoBảoTrì",
} as const;

export function isUpdateAnnouncement(post: Pick<Post, "tag">): boolean {
  return post.tag === ADMIN_POST_TYPES.UPDATE;
}

export function isMaintenanceAnnouncement(post: Pick<Post, "tag">): boolean {
  return post.tag === ADMIN_POST_TYPES.MAINTENANCE;
}

/**
 * Trích xuất các #hashtag do người dùng viết trực tiếp trong nội dung bài đăng.
 * Hỗ trợ đầy đủ tiếng Việt có dấu, tự động bỏ qua mã màu hex (#4DC0C4) hoặc anchor URL.
 */
export function extractHashtags(text: string): string[] {
  if (!text) return [];
  const regex = /(?:^|[\s\n])#([\p{L}][\p{L}\p{N}_-]*)/gu;
  const seen = new Map<string, string>();
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[1];
    const key = raw.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, raw);
    }
  }
  return Array.from(seen.values());
}

export function postHasHashtag(content: string, hashtagLower: string): boolean {
  return extractHashtags(content).some(
    (h) => h.toLowerCase() === hashtagLower.toLowerCase()
  );
}

/**
 * Thu thập danh sách #hashtag duy nhất thực sự xuất hiện trong tập bài viết,
 * sắp xếp theo số lần xuất hiện giảm dần.
 */
export function collectDynamicHashtags(
  posts: Array<Pick<Post, "content">>
): Array<{ tag: string; key: string; count: number }> {
  const counts = new Map<string, { tag: string; key: string; count: number }>();
  for (const post of posts) {
    const tags = extractHashtags(post.content);
    for (const tag of tags) {
      const key = tag.toLowerCase();
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { tag, key, count: 1 });
      }
    }
  }
  return Array.from(counts.values()).sort((a, b) => b.count - a.count);
}
