import { NextResponse } from "next/server";
import { dbAll, getSetting, mapUserRow } from "@/server/db";
import { getSessionUser, touchUserPresence } from "@/server/auth";
import { getMailConfigStatus } from "@/server/mailer";
import { getOnlineUserIds } from "@/server/realtime";
import { checkAndProcessTodayBirthdays } from "@/server/birthdayCron";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [mailStatus, requireInviteRaw] = await Promise.all([
      getMailConfigStatus(),
      getSetting("require_invite_code", "false"),
    ]);
    const requireInviteCode = requireInviteRaw === "true";

    const currentUser = await getSessionUser();
    if (!currentUser) {
      return NextResponse.json({
        authenticated: false,
        mailStatus: {
          configured: mailStatus.configured,
          provider: mailStatus.provider,
        },
        requireInviteCode,
      });
    }

    await touchUserPresence(currentUser.id);
    await checkAndProcessTodayBirthdays(false);

    const onlineSet = getOnlineUserIds();
    onlineSet.add(currentUser.id);

    const nowIso = new Date().toISOString();
    const cutoff24hIso = new Date(
      Date.now() - 24 * 60 * 60 * 1000
    ).toISOString();

    const [
      userRows,
      channels,
      myGroupRows,
      allGroupMembers,
      postRows,
      reactionRows,
      commentRows,
      allMessageRows,
      roomReadRows,
      wishRows,
      storyRows,
      myStoryRows,
      notifRows,
    ] = await Promise.all([
      dbAll<Record<string, unknown>>(
        "SELECT * FROM users WHERE is_verified = 1 ORDER BY role DESC, full_name ASC"
      ),
      dbAll(
        "SELECT id, slug, name, description FROM channels ORDER BY created_at ASC"
      ),
      dbAll<Record<string, unknown>>(
        `SELECT g.id, g.name, g.created_by, g.created_at
         FROM chat_groups g
         JOIN chat_group_members m ON m.group_id = g.id
         WHERE m.user_id = ?
         ORDER BY g.created_at DESC`,
        [currentUser.id]
      ),
      dbAll<{ group_id: string; user_id: string }>(
        `SELECT m2.group_id, m2.user_id
         FROM chat_group_members m2
         WHERE m2.group_id IN (
           SELECT group_id FROM chat_group_members WHERE user_id = ?
         )`,
        [currentUser.id]
      ),
      dbAll<Record<string, unknown>>(
        "SELECT * FROM posts ORDER BY is_pinned DESC, created_at DESC"
      ),
      dbAll<{ post_id: string; user_id: string; emoji: string }>(
        "SELECT post_id, user_id, emoji FROM post_reactions"
      ),
      dbAll<{
        id: string;
        post_id: string;
        author_id: string;
        content: string;
        created_at: string;
      }>(
        "SELECT id, post_id, author_id, content, created_at FROM post_comments ORDER BY created_at ASC"
      ),
      dbAll<Record<string, unknown>>(
        `SELECT id, room_key, sender_id, content, image_url, created_at
         FROM messages
         WHERE room_key LIKE 'channel:%'
            OR room_key LIKE ?
            OR room_key LIKE 'group:%'
         ORDER BY created_at ASC`,
        [`%${currentUser.id}%`]
      ),
      dbAll<{ room_key: string; user_id: string; last_read_at: string }>(
        `SELECT room_key, user_id, last_read_at
         FROM chat_room_reads
         WHERE room_key LIKE 'channel:%'
            OR room_key LIKE ?
            OR room_key LIKE 'group:%'`,
        [`%${currentUser.id}%`]
      ),
      dbAll<Record<string, unknown>>(
        "SELECT id, target_user_id, author_id, year, message, created_at FROM birthday_wishes ORDER BY created_at DESC"
      ),
      dbAll<Record<string, unknown>>(
        "SELECT id, author_id, media_url, media_type, caption, created_at, expires_at FROM stories WHERE created_at > ? AND expires_at > ? ORDER BY created_at DESC LIMIT 40",
        [cutoff24hIso, nowIso]
      ),
      dbAll<Record<string, unknown>>(
        "SELECT id, author_id, media_url, media_type, caption, created_at, expires_at FROM stories WHERE author_id = ? ORDER BY created_at DESC LIMIT 120",
        [currentUser.id]
      ),
      dbAll<Record<string, unknown>>(
        "SELECT * FROM notifications WHERE user_id = ? AND is_read = 0 ORDER BY created_at DESC LIMIT 40",
        [currentUser.id]
      ),
    ]);

    const viewer = { id: currentUser.id, role: currentUser.role };
    const users = userRows.map((r) => mapUserRow(r, onlineSet, viewer));

    const membersByGroup = new Map<string, string[]>();
    for (const gm of allGroupMembers) {
      const list = membersByGroup.get(gm.group_id) || [];
      list.push(gm.user_id);
      membersByGroup.set(gm.group_id, list);
    }

    const groups = myGroupRows.map((g) => ({
      id: String(g.id),
      name: String(g.name),
      createdBy: String(g.created_by),
      memberIds: membersByGroup.get(String(g.id)) || [],
      createdAt: String(g.created_at),
    }));

    const myGroupRoomKeys = new Set(groups.map((g) => `group:${g.id}`));

    const reactionsMap = new Map<
      string,
      Array<{ userId: string; emoji: string }>
    >();
    for (const r of reactionRows) {
      const list = reactionsMap.get(r.post_id) || [];
      list.push({ userId: r.user_id, emoji: r.emoji });
      reactionsMap.set(r.post_id, list);
    }

    const commentsMap = new Map<
      string,
      Array<{
        id: string;
        postId: string;
        authorId: string;
        content: string;
        createdAt: string;
      }>
    >();
    for (const c of commentRows) {
      const list = commentsMap.get(c.post_id) || [];
      list.push({
        id: c.id,
        postId: c.post_id,
        authorId: c.author_id,
        content: c.content,
        createdAt: c.created_at,
      });
      commentsMap.set(c.post_id, list);
    }

    const posts = postRows.map((p) => ({
      id: String(p.id),
      authorId: String(p.author_id),
      content: String(p.content),
      tag: String(p.tag),
      images: JSON.parse(String(p.images_json || "[]")),
      isPinned: Boolean(p.is_pinned),
      isBirthdayPost: Boolean(p.is_birthday_post),
      birthdayUserId: p.birthday_user_id
        ? String(p.birthday_user_id)
        : undefined,
      birthdayVideoUrl: p.birthday_video_url
        ? String(p.birthday_video_url)
        : undefined,
      reactions: reactionsMap.get(String(p.id)) || [],
      comments: commentsMap.get(String(p.id)) || [],
      createdAt: String(p.created_at),
    }));

    const messages = allMessageRows
      .filter((m) => {
        const rk = String(m.room_key);
        if (rk.startsWith("group:")) return myGroupRoomKeys.has(rk);
        return true;
      })
      .map((m) => ({
        id: String(m.id),
        roomKey: String(m.room_key),
        senderId: String(m.sender_id),
        content: String(m.content || ""),
        imageUrl: m.image_url ? String(m.image_url) : undefined,
        createdAt: String(m.created_at),
      }));

    const wishes = wishRows.map((w) => ({
      id: String(w.id),
      targetUserId: String(w.target_user_id),
      authorId: String(w.author_id),
      year: Number(w.year),
      message: String(w.message),
      createdAt: String(w.created_at),
    }));

    const stories = storyRows.map((s) => {
      const createdAt = String(s.created_at);
      const createdMs = Date.parse(createdAt);
      const effectiveExpiresAt = Number.isFinite(createdMs)
        ? new Date(
            Math.min(
              createdMs + 24 * 60 * 60 * 1000,
              Date.parse(String(s.expires_at)) || createdMs + 24 * 60 * 60 * 1000
            )
          ).toISOString()
        : String(s.expires_at);
      return {
        id: String(s.id),
        authorId: String(s.author_id),
        mediaUrl: String(s.media_url),
        mediaType: s.media_type === "video" ? "video" : "image",
        caption: String(s.caption || ""),
        createdAt,
        expiresAt: effectiveExpiresAt,
      };
    });

    const myStories = myStoryRows.map((s) => {
      const createdAt = String(s.created_at);
      const createdMs = Date.parse(createdAt);
      const effectiveExpiresAt = Number.isFinite(createdMs)
        ? new Date(
            Math.min(
              createdMs + 24 * 60 * 60 * 1000,
              Date.parse(String(s.expires_at)) || createdMs + 24 * 60 * 60 * 1000
            )
          ).toISOString()
        : String(s.expires_at);
      return {
        id: String(s.id),
        authorId: String(s.author_id),
        mediaUrl: String(s.media_url),
        mediaType: s.media_type === "video" ? "video" : "image",
        caption: String(s.caption || ""),
        createdAt,
        expiresAt: effectiveExpiresAt,
      };
    });

    const roomReads: Record<string, Record<string, string>> = {};
    for (const rr of roomReadRows) {
      if (rr.room_key.startsWith("group:") && !myGroupRoomKeys.has(rr.room_key)) {
        continue;
      }
      if (!roomReads[rr.room_key]) roomReads[rr.room_key] = {};
      roomReads[rr.room_key][rr.user_id] = rr.last_read_at;
    }

    const notifications = notifRows.map((n) => ({
      id: String(n.id),
      type: String(n.type),
      title: String(n.title),
      body: String(n.body),
      targetTab: n.target_tab ? String(n.target_tab) : undefined,
      targetUserId: n.target_user_id ? String(n.target_user_id) : undefined,
      isRead: Boolean(n.is_read),
      createdAt: String(n.created_at),
    }));

    return NextResponse.json({
      authenticated: true,
      currentUser: { ...currentUser, isOnline: true },
      mailStatus: {
        configured: mailStatus.configured,
        provider: mailStatus.provider,
      },
      requireInviteCode,
      users,
      channels,
      groups,
      posts,
      messages,
      roomReads,
      wishes,
      stories,
      myStories,
      notifications,
    });
  } catch (err) {
    console.error("[GET /api/bootstrap]", err);
    return NextResponse.json(
      { error: "Lỗi tải dữ liệu hệ thống." },
      { status: 500 }
    );
  }
}
