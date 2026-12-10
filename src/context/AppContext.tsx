"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AppNotification,
  BirthdayWish,
  ChatChannel,
  ChatMessage,
  NavTab,
  Post,
  PostTag,
  PrivateChatGroup,
  ReactionType,
  StoryItem,
  UserProfile,
} from "@/types";
import { uploadMediaFile } from "@/lib/upload";

export interface MailStatusSummary {
  configured: boolean;
  provider: "smtp" | "resend" | "outbox";
}

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  jobTitle: string;
  birthday: string;
  inviteCode?: string;
}

export interface RegisterResponse {
  ok: boolean;
  error?: string;
  email?: string;
  sentVia?: "smtp" | "resend" | "outbox";
  sentToRealEmail?: boolean;
  outboxPreviewUrl?: string | null;
}

export interface LoginResponse {
  ok: boolean;
  error?: string;
  requiresVerification?: boolean;
  email?: string;
}

interface AppContextValue {
  isReady: boolean;
  currentUser: UserProfile | null;
  mailStatus: MailStatusSummary;
  requireInviteCode: boolean;
  users: UserProfile[];
  channels: ChatChannel[];
  groups: PrivateChatGroup[];
  posts: Post[];
  messages: ChatMessage[];
  wishes: BirthdayWish[];
  stories: StoryItem[];
  myStories: StoryItem[];
  notifications: AppNotification[];
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  setNavigationGuard: (guard: (() => Promise<boolean>) | null) => void;
  activeChatRoom: string;
  setActiveChatRoom: (roomKey: string) => void;
  miniChatRoom: string | null;
  setMiniChatRoom: (roomKey: string | null) => void;
  selectedBirthdayUserId: string | null;
  setSelectedBirthdayUserId: (userId: string | null) => void;
  selectedProfileUserId: string | null;
  openUserProfile: (userId: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  refreshAll: () => Promise<void>;
  // Auth (Chuẩn xác thực Email OTP 6 số)
  loginWithEmail: (email: string, password: string) => Promise<LoginResponse>;
  registerAccount: (payload: RegisterPayload) => Promise<RegisterResponse>;
  verifyEmailCode: (email: string, code: string) => Promise<string | null>;
  resendActivationCode: (email: string) => Promise<RegisterResponse>;
  logout: () => Promise<void>;
  // Profile
  updateMyProfile: (
    updates: Partial<UserProfile> & {
      currentPassword?: string;
      newPassword?: string;
    }
  ) => Promise<string | null>;
  // Posts
  createPost: (params: {
    content: string;
    tag: PostTag;
    files?: File[];
    isPinned?: boolean;
    isBirthdayPost?: boolean;
    birthdayUserId?: string;
    birthdayVideoUrl?: string;
    onUploadProgress?: (done: number, total: number) => void;
  }) => Promise<void>;
  toggleReaction: (postId: string, emoji: ReactionType) => Promise<void>;
  addComment: (postId: string, content: string) => Promise<void>;
  togglePinPost: (postId: string) => Promise<void>;
  deletePost: (postId: string) => Promise<void>;
  // Chat & Nhóm riêng
  roomReads: Record<string, Record<string, string>>;
  unreadByRoom: Record<string, number>;
  totalUnreadMessages: number;
  markRoomRead: (roomKey: string) => void;
  markAllRoomsRead: () => void;
  sendMessage: (
    roomKey: string,
    content: string,
    file?: File | null
  ) => Promise<void>;
  createPrivateGroup: (
    name: string,
    memberIds: string[]
  ) => Promise<PrivateChatGroup>;
  addGroupMembers: (groupId: string, memberIds: string[]) => Promise<void>;
  leaveOrRemoveGroupMember: (
    groupId: string,
    userId?: string
  ) => Promise<void>;
  contactAdmin: (category: string, message: string) => Promise<string | null>;
  // Stories / Reels
  createStory: (file: File, caption: string) => Promise<void>;
  deleteStory: (id: string) => Promise<void>;
  // Birthdays
  addBirthdayWish: (targetUserId: string, message: string) => Promise<void>;
  publishBirthdayVideoPost: (
    targetUserId: string,
    customNote?: string,
    videoUrl?: string
  ) => Promise<void>;
  // Notifications
  markAllNotificationsRead: (ids?: string[]) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [mailStatus, setMailStatus] = useState<MailStatusSummary>({
    configured: false,
    provider: "outbox",
  });
  const [requireInviteCode, setRequireInviteCode] = useState(false);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [channels, setChannels] = useState<ChatChannel[]>([]);
  const [groups, setGroups] = useState<PrivateChatGroup[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [roomReads, setRoomReads] = useState<
    Record<string, Record<string, string>>
  >({});
  const [wishes, setWishes] = useState<BirthdayWish[]>([]);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [myStories, setMyStories] = useState<StoryItem[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const dismissedNotifIdsRef = useRef<Set<string>>(new Set());
  const notificationsRef = useRef<AppNotification[]>([]);

  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  const loadDismissedSetForUser = useCallback((uid: string): Set<string> => {
    if (!uid) return new Set();
    try {
      const raw = localStorage.getItem(`avm_read_notifs_${uid}`);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          return new Set(arr.map(String));
        }
      }
    } catch {
      // Ignore storage error
    }
    return new Set();
  }, []);

  const persistDismissedIds = useCallback((uid: string, ids: string[]) => {
    if (!uid || ids.length === 0) return;
    for (const id of ids) {
      dismissedNotifIdsRef.current.add(id);
    }
    try {
      const trimmed = Array.from(dismissedNotifIdsRef.current).slice(-150);
      localStorage.setItem(`avm_read_notifs_${uid}`, JSON.stringify(trimmed));
    } catch {
      // Ignore storage error
    }
  }, []);

  useEffect(() => {
    if (!currentUser?.id) {
      dismissedNotifIdsRef.current = new Set();
      return;
    }
    dismissedNotifIdsRef.current = loadDismissedSetForUser(currentUser.id);
  }, [currentUser?.id, loadDismissedSetForUser]);

  const [activeTab, setActiveTabState] = useState<NavTab>("feed");
  const navGuardRef = useRef<(() => Promise<boolean>) | null>(null);
  const activeTabRef = useRef<NavTab>("feed");

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const setNavigationGuard = useCallback(
    (guard: (() => Promise<boolean>) | null) => {
      navGuardRef.current = guard;
    },
    []
  );

  const setActiveTab = useCallback((tab: NavTab) => {
    if (tab === activeTabRef.current) return;
    const guard = navGuardRef.current;
    if (guard) {
      void guard().then((ok) => {
        if (ok) {
          navGuardRef.current = null;
          setActiveTabState(tab);
        }
      });
      return;
    }
    setActiveTabState(tab);
  }, []);
  const [activeChatRoom, setActiveChatRoom] = useState<string>("channel:chung");
  const [miniChatRoom, setMiniChatRoom] = useState<string | null>(null);
  const [selectedBirthdayUserId, setSelectedBirthdayUserId] = useState<
    string | null
  >(null);
  const [selectedProfileUserId, setSelectedProfileUserId] = useState<
    string | null
  >(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [chatReadMap, setChatReadMap] = useState<Record<string, string>>({});
  const roomReadsRef = useRef<Record<string, Record<string, string>>>({});
  const chatReadMapRef = useRef<Record<string, string>>({});
  const syncedLocalReadsUserRef = useRef<string | null>(null);

  useEffect(() => {
    roomReadsRef.current = roomReads;
  }, [roomReads]);

  useEffect(() => {
    chatReadMapRef.current = chatReadMap;
  }, [chatReadMap]);

  // Khôi phục mốc đã đọc từng phòng chat theo tài khoản & đồng bộ lên Server nếu cần
  useEffect(() => {
    if (!currentUser?.id) {
      setChatReadMap({});
      syncedLocalReadsUserRef.current = null;
      return;
    }
    try {
      const raw = localStorage.getItem(`avm_chat_read_${currentUser.id}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          const localObj = parsed as Record<string, string>;
          setChatReadMap(localObj);

          if (syncedLocalReadsUserRef.current !== currentUser.id) {
            syncedLocalReadsUserRef.current = currentUser.id;
            const keys = Object.keys(localObj).filter(Boolean);
            if (keys.length > 0) {
              fetch("/api/messages/read", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ roomKeys: keys }),
              }).catch(() => {});
            }
          }
          return;
        }
      }
    } catch {
      // Bỏ qua lỗi localStorage
    }
    setChatReadMap({});
  }, [currentUser?.id]);

  const markRoomRead = useCallback(
    (roomKey: string) => {
      if (!currentUser?.id || !roomKey) return;
      const roomMsgs = messages.filter((m) => m.roomKey === roomKey);
      if (roomMsgs.length === 0) return;

      const latestIso = roomMsgs.reduce(
        (max, m) => (m.createdAt > max ? m.createdAt : max),
        ""
      );
      const existingServerRead =
        roomReadsRef.current[roomKey]?.[currentUser.id] || "";
      const existingLocalRead = chatReadMapRef.current[roomKey] || "";
      const currentBest =
        existingServerRead > existingLocalRead
          ? existingServerRead
          : existingLocalRead;

      if (latestIso && currentBest >= latestIso) {
        return;
      }

      const nowIso = new Date().toISOString();
      const stamp = latestIso > nowIso ? latestIso : nowIso;

      setChatReadMap((prev) => {
        if (prev[roomKey] && prev[roomKey] >= stamp) return prev;
        const next = { ...prev, [roomKey]: stamp };
        try {
          localStorage.setItem(
            `avm_chat_read_${currentUser.id}`,
            JSON.stringify(next)
          );
        } catch {
          // Ignore
        }
        return next;
      });

      setRoomReads((prev) => ({
        ...prev,
        [roomKey]: {
          ...(prev[roomKey] || {}),
          [currentUser.id]: stamp,
        },
      }));

      fetch("/api/messages/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomKey, lastReadAt: stamp }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.updated && Array.isArray(d.updated)) {
            setRoomReads((prev) => {
              const copy = { ...prev };
              for (const item of d.updated as Array<{
                roomKey: string;
                lastReadAt: string;
              }>) {
                copy[item.roomKey] = {
                  ...(copy[item.roomKey] || {}),
                  [currentUser.id]: item.lastReadAt,
                };
              }
              return copy;
            });
          }
        })
        .catch(() => {});
    },
    [currentUser?.id, messages]
  );

  const unreadByRoom = useMemo(() => {
    const map: Record<string, number> = {};
    if (!currentUser?.id) return map;
    const sevenDaysAgo = new Date(
      Date.now() - 7 * 24 * 60 * 60 * 1000
    ).toISOString();

    for (const m of messages) {
      if (m.senderId === currentUser.id) continue;
      const serverRead = roomReads[m.roomKey]?.[currentUser.id] || "";
      const localRead = chatReadMap[m.roomKey] || "";
      const readAt = serverRead > localRead ? serverRead : localRead;

      const isUnread = readAt
        ? m.createdAt > readAt
        : m.roomKey.startsWith("channel:")
        ? m.createdAt >= sevenDaysAgo
        : true;
      if (isUnread) {
        map[m.roomKey] = (map[m.roomKey] || 0) + 1;
      }
    }
    return map;
  }, [messages, roomReads, chatReadMap, currentUser?.id]);

  const markAllRoomsRead = useCallback(() => {
    if (!currentUser?.id) return;
    const keys = Object.keys(unreadByRoom).filter((k) => unreadByRoom[k] > 0);
    if (keys.length === 0) return;

    const nowIso = new Date().toISOString();
    const latestMap: Record<string, string> = {};
    for (const k of keys) {
      const maxIso = messages
        .filter((m) => m.roomKey === k)
        .reduce((mx, m) => (m.createdAt > mx ? m.createdAt : mx), nowIso);
      latestMap[k] = maxIso > nowIso ? maxIso : nowIso;
    }

    setChatReadMap((prev) => {
      const next = { ...prev, ...latestMap };
      try {
        localStorage.setItem(
          `avm_chat_read_${currentUser.id}`,
          JSON.stringify(next)
        );
      } catch {
        // Ignore
      }
      return next;
    });

    setRoomReads((prev) => {
      const next = { ...prev };
      for (const k of keys) {
        next[k] = {
          ...(next[k] || {}),
          [currentUser.id]: latestMap[k],
        };
      }
      return next;
    });

    fetch("/api/messages/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roomKeys: keys }),
    }).catch(() => {});
  }, [currentUser?.id, unreadByRoom, messages]);

  const totalUnreadMessages = useMemo(
    () => Object.values(unreadByRoom).reduce((sum, n) => sum + n, 0),
    [unreadByRoom]
  );

  const openUserProfile = useCallback((userId: string) => {
    const guard = navGuardRef.current;
    if (guard && activeTabRef.current !== "profile") {
      void guard().then((ok) => {
        if (ok) {
          navGuardRef.current = null;
          setSelectedProfileUserId(userId);
          setActiveTabState("profile");
        }
      });
      return;
    }
    setSelectedProfileUserId(userId);
    setActiveTabState("profile");
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      const res = await fetch("/api/bootstrap", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();

      if (data.mailStatus) setMailStatus(data.mailStatus);
      setRequireInviteCode(Boolean(data.requireInviteCode));

      if (!data.authenticated) {
        setCurrentUser(null);
        setUsers([]);
        setChannels([]);
        setGroups([]);
        setPosts([]);
        setMessages([]);
        setRoomReads({});
        setWishes([]);
        setStories([]);
        setMyStories([]);
        setNotifications([]);
        return;
      }

      setCurrentUser(data.currentUser);
      setUsers(data.users || []);
      setChannels(data.channels || []);
      setGroups(data.groups || []);
      setPosts(data.posts || []);
      setMessages(data.messages || []);
      if (data.roomReads && typeof data.roomReads === "object") {
        setRoomReads((prev) => {
          const merged = { ...prev };
          for (const [rk, uMap] of Object.entries(
            data.roomReads as Record<string, Record<string, string>>
          )) {
            merged[rk] = { ...(merged[rk] || {}) };
            for (const [uid, ts] of Object.entries(uMap || {})) {
              const cur = merged[rk][uid] || "";
              if (ts > cur) merged[rk][uid] = ts;
            }
          }
          return merged;
        });
      }
      setWishes(data.wishes || []);
      setStories(data.stories || []);
      setMyStories(data.myStories || []);

      const uid = String(data.currentUser?.id || "");
      if (uid && dismissedNotifIdsRef.current.size === 0) {
        dismissedNotifIdsRef.current = loadDismissedSetForUser(uid);
      }
      const unreadNotifs = (
        (data.notifications || []) as AppNotification[]
      ).filter((n) => !n.isRead && !dismissedNotifIdsRef.current.has(n.id));
      setNotifications(unreadNotifs);
    } finally {
      setIsReady(true);
    }
  }, [loadDismissedSetForUser]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Kết nối Server-Sent Events (/api/realtime) để đồng bộ Chat, Online Presence, Bài viết & Thông báo thời gian thực
  useEffect(() => {
    if (!currentUser?.id) return;

    const es = new EventSource("/api/realtime");
    es.onmessage = (evt) => {
      try {
        const event = JSON.parse(evt.data) as {
          type: string;
          payload?: Record<string, unknown>;
        };

        if (event.type === "presence_updated" && event.payload?.onlineUserIds) {
          const onlineSet = new Set(event.payload.onlineUserIds as string[]);
          setUsers((prev) =>
            prev.map((u) => ({ ...u, isOnline: onlineSet.has(u.id) }))
          );
          return;
        }

        if (event.type === "message_created" && event.payload) {
          const msg = event.payload as unknown as ChatMessage;
          const myGroupIds = new Set(groups.map((g) => `group:${g.id}`));
          if (
            msg.roomKey.startsWith("channel:") ||
            msg.roomKey.includes(currentUser.id) ||
            myGroupIds.has(msg.roomKey)
          ) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === msg.id)) return prev;
              return [...prev, msg];
            });
          }
          return;
        }

        if (event.type === "room_read" && event.payload) {
          const rk = String(event.payload.roomKey || "");
          const uid = String(event.payload.userId || "");
          const ts = String(event.payload.lastReadAt || "");
          if (rk && uid && ts) {
            setRoomReads((prev) => {
              const cur = prev[rk]?.[uid] || "";
              if (cur >= ts) return prev;
              return {
                ...prev,
                [rk]: {
                  ...(prev[rk] || {}),
                  [uid]: ts,
                },
              };
            });
          }
          return;
        }

        if (event.type === "music_updated") {
          window.dispatchEvent(new Event("avm:music_updated"));
          return;
        }

        if (event.type === "support_updated") {
          window.dispatchEvent(new Event("avm:support_updated"));
          return;
        }

        if (
          event.type === "posts_updated" ||
          event.type === "wishes_updated" ||
          event.type === "notifications_updated" ||
          event.type === "users_updated" ||
          event.type === "channels_updated"
        ) {
          refreshAll();
        }
      } catch {
        // Ignore heartbeat or malformed chunks
      }
    };

    return () => {
      es.close();
    };
  }, [currentUser?.id, groups, refreshAll]);

  // Đồng bộ Realtime & Online Presence an toàn trên Vercel Serverless
  useEffect(() => {
    if (!currentUser?.id) return;

    const intervalMs = activeTab === "chat" || miniChatRoom ? 2500 : 12000;
    const timer = setInterval(async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      try {
        const lastMsg = messages[messages.length - 1];
        const query = lastMsg
          ? `?afterMessageAt=${encodeURIComponent(lastMsg.createdAt)}`
          : "";
        const res = await fetch(`/api/sync${query}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();

        if (Array.isArray(data.onlineUserIds)) {
          const onlineSet = new Set<string>(data.onlineUserIds);
          setUsers((prev) =>
            prev.map((u) => ({ ...u, isOnline: onlineSet.has(u.id) }))
          );
        }

        if (Array.isArray(data.newMessages) && data.newMessages.length > 0) {
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            const additions = (data.newMessages as ChatMessage[]).filter(
              (m) => !existingIds.has(m.id)
            );
            return additions.length > 0 ? [...prev, ...additions] : prev;
          });
        }

        if (data.roomReads && typeof data.roomReads === "object") {
          setRoomReads((prev) => {
            let changed = false;
            const next = { ...prev };
            for (const [rk, uMap] of Object.entries(
              data.roomReads as Record<string, Record<string, string>>
            )) {
              for (const [uid, ts] of Object.entries(uMap || {})) {
                const cur = next[rk]?.[uid] || "";
                if (ts > cur) {
                  next[rk] = { ...(next[rk] || {}), [uid]: ts };
                  changed = true;
                }
              }
            }
            return changed ? next : prev;
          });
        }

        if (Array.isArray(data.notifications)) {
          const unreadSynced = (data.notifications as AppNotification[]).filter(
            (n) => !n.isRead && !dismissedNotifIdsRef.current.has(n.id)
          );
          setNotifications((prev) => {
            if (
              prev.length === unreadSynced.length &&
              prev.every((p, idx) => p.id === unreadSynced[idx]?.id)
            ) {
              return prev;
            }
            return unreadSynced;
          });
        }
      } catch {
        // Bỏ qua lỗi mạng tạm thời
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }, [currentUser?.id, activeTab, miniChatRoom, messages]);

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<LoginResponse> => {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          ok: false,
          error: data.error || "Đăng nhập thất bại.",
          requiresVerification: data.code === "ACCOUNT_NOT_VERIFIED",
          email: data.email || email,
        };
      }
      await refreshAll();
      return { ok: true };
    },
    [refreshAll]
  );

  const registerAccount = useCallback(
    async (payload: RegisterPayload): Promise<RegisterResponse> => {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || "Đăng ký thất bại." };
      }
      return {
        ok: true,
        email: data.email,
        sentVia: data.sentVia,
        sentToRealEmail: data.sentToRealEmail,
        outboxPreviewUrl: data.outboxPreviewUrl,
      };
    },
    []
  );

  const verifyEmailCode = useCallback(
    async (email: string, code: string): Promise<string | null> => {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        return data.error || "Xác thực thất bại.";
      }
      await refreshAll();
      return null;
    },
    [refreshAll]
  );

  const resendActivationCode = useCallback(
    async (email: string): Promise<RegisterResponse> => {
      const res = await fetch("/api/auth/resend-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || "Không thể gửi lại mã." };
      }
      return {
        ok: true,
        email,
        sentVia: data.sentVia,
        sentToRealEmail: data.sentToRealEmail,
        outboxPreviewUrl: data.outboxPreviewUrl,
      };
    },
    []
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setCurrentUser(null);
    setMiniChatRoom(null);
    setActiveTab("feed");
    await refreshAll();
  }, [refreshAll]);

  const updateMyProfile = useCallback(
    async (
      updates: Partial<UserProfile> & {
        currentPassword?: string;
        newPassword?: string;
      }
    ): Promise<string | null> => {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok) {
        return data.error || "Cập nhật hồ sơ thất bại.";
      }
      await refreshAll();
      return null;
    },
    [refreshAll]
  );

  const createPost = useCallback(
    async ({
      content,
      tag,
      files = [],
      isPinned = false,
      isBirthdayPost = false,
      birthdayUserId,
      birthdayVideoUrl,
      onUploadProgress,
    }: {
      content: string;
      tag: PostTag;
      files?: File[];
      isPinned?: boolean;
      isBirthdayPost?: boolean;
      birthdayUserId?: string;
      birthdayVideoUrl?: string;
      onUploadProgress?: (done: number, total: number) => void;
    }) => {
      let done = 0;
      if (files.length) onUploadProgress?.(0, files.length);
      const uploadedUrls = await Promise.all(
        files.map(async (f) => {
          const url = await uploadMediaFile(f, { kind: "post" });
          done += 1;
          onUploadProgress?.(done, files.length);
          return url;
        })
      );
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          tag,
          images: uploadedUrls,
          isPinned,
          isBirthdayPost,
          birthdayUserId,
          birthdayVideoUrl,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Đăng bài thất bại.");
      }
      await refreshAll();
    },
    [refreshAll]
  );

  const toggleReaction = useCallback(
    async (postId: string, emoji: ReactionType) => {
      await fetch(`/api/posts/${postId}/reactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji }),
      });
      await refreshAll();
    },
    [refreshAll]
  );

  const addComment = useCallback(
    async (postId: string, content: string) => {
      if (!content.trim()) return;
      await fetch(`/api/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      await refreshAll();
    },
    [refreshAll]
  );

  const togglePinPost = useCallback(
    async (postId: string) => {
      const target = posts.find((p) => p.id === postId);
      if (!target) return;
      await fetch(`/api/posts/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPinned: !target.isPinned }),
      });
      await refreshAll();
    },
    [posts, refreshAll]
  );

  const deletePost = useCallback(
    async (postId: string) => {
      const res = await fetch(`/api/posts/${postId}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Không thể xóa bài viết.");
      }
      await refreshAll();
    },
    [refreshAll]
  );

  const sendMessage = useCallback(
    async (roomKey: string, content: string, file?: File | null) => {
      if (!content.trim() && !file) return;
      let imageUrl: string | undefined;
      if (file) {
        imageUrl = await uploadMediaFile(file, { kind: "chat" });
      }
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomKey, content, imageUrl }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Không gửi được tin nhắn.");
      }
      {
        const data = await res.json();
        if (data.message) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === data.message.id)) return prev;
            return [...prev, data.message];
          });
        }
      }
    },
    []
  );

  const addBirthdayWish = useCallback(
    async (targetUserId: string, message: string) => {
      if (!message.trim()) return;
      await fetch("/api/wishes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId, message }),
      });
      await refreshAll();
    },
    [refreshAll]
  );

  const publishBirthdayVideoPost = useCallback(
    async (targetUserId: string, customNote?: string, videoUrl?: string) => {
      const targetUser = users.find((u) => u.id === targetUserId);
      if (!targetUser) return;
      const text =
        customNote?.trim() ||
        `🎂 CHÚC MỪNG SINH NHẬT ${targetUser.fullName.toUpperCase()}! 🎉\nVideo chúc mừng mang dấu ấn An Viet Media vừa được khởi tạo kèm lời chúc từ đồng nghiệp. Cả nhà bấm xem video và thả tim nhé!`;

      await createPost({
        content: text,
        tag: "SinhNhật",
        isPinned: currentUser?.role === "admin",
        isBirthdayPost: true,
        birthdayUserId: targetUserId,
        birthdayVideoUrl: videoUrl,
      });
      setActiveTab("feed");
    },
    [users, currentUser?.role, createPost]
  );

  const createPrivateGroup = useCallback(
    async (name: string, memberIds: string[]): Promise<PrivateChatGroup> => {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, memberIds }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể tạo nhóm chat.");
      }
      await refreshAll();
      return data.group as PrivateChatGroup;
    },
    [refreshAll]
  );

  const addGroupMembers = useCallback(
    async (groupId: string, memberIds: string[]) => {
      const res = await fetch(`/api/groups/${groupId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberIds }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể thêm thành viên.");
      }
      await refreshAll();
    },
    [refreshAll]
  );

  const leaveOrRemoveGroupMember = useCallback(
    async (groupId: string, userId?: string) => {
      const query = userId ? `?userId=${encodeURIComponent(userId)}` : "";
      const res = await fetch(`/api/groups/${groupId}/members${query}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể cập nhật nhóm.");
      }
      await refreshAll();
    },
    [refreshAll]
  );

  const contactAdmin = useCallback(
    async (category: string, message: string): Promise<string | null> => {
      const res = await fetch("/api/contact-admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể gửi tin nhắn tới Quản trị viên.");
      }
      if (data.message) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === data.message.id)) return prev;
          return [...prev, data.message];
        });
      }
      return data.roomKey || null;
    },
    []
  );

  const createStory = useCallback(
    async (file: File, caption: string) => {
      const isVideo = file.type.startsWith("video/");
      const mediaUrl = await uploadMediaFile(file, {
        kind: isVideo ? "video" : "post",
      });
      const res = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaUrl,
          mediaType: isVideo ? "video" : "image",
          caption,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể đăng tin.");
      }
      await refreshAll();
    },
    [refreshAll]
  );

  const deleteStory = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/stories?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Không thể xóa tin.");
      }
      await refreshAll();
    },
    [refreshAll]
  );

  const markAllNotificationsRead = useCallback(
    async (specificIds?: string[]) => {
      const targetIds =
        specificIds && specificIds.length > 0
          ? specificIds
          : notificationsRef.current.map((n) => n.id);
      if (currentUser?.id && targetIds.length > 0) {
        persistDismissedIds(currentUser.id, targetIds);
      }
      if (specificIds && specificIds.length > 0) {
        const idSet = new Set(specificIds);
        setNotifications((prev) => prev.filter((n) => !idSet.has(n.id)));
        await fetch("/api/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids: specificIds }),
          keepalive: true,
        }).catch(() => {});
      } else {
        setNotifications([]);
        await fetch("/api/notifications", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ markAll: true }),
          keepalive: true,
        }).catch(() => {});
      }
    },
    [currentUser?.id, persistDismissedIds]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      if (currentUser?.id) {
        persistDismissedIds(currentUser.id, [id]);
      }
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
        keepalive: true,
      }).catch(() => {});
    },
    [currentUser?.id, persistDismissedIds]
  );

  return (
    <AppContext.Provider
      value={{
        isReady,
        currentUser,
        mailStatus,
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
        activeTab,
        setActiveTab,
        setNavigationGuard,
        activeChatRoom,
        setActiveChatRoom,
        miniChatRoom,
        setMiniChatRoom,
        selectedBirthdayUserId,
        setSelectedBirthdayUserId,
        selectedProfileUserId,
        openUserProfile,
        searchQuery,
        setSearchQuery,
        refreshAll,
        loginWithEmail,
        registerAccount,
        verifyEmailCode,
        resendActivationCode,
        logout,
        updateMyProfile,
        createPost,
        toggleReaction,
        addComment,
        togglePinPost,
        deletePost,
        unreadByRoom,
        totalUnreadMessages,
        markRoomRead,
        markAllRoomsRead,
        sendMessage,
        createPrivateGroup,
        addGroupMembers,
        leaveOrRemoveGroupMember,
        contactAdmin,
        createStory,
        deleteStory,
        addBirthdayWish,
        publishBirthdayVideoPost,
        markAllNotificationsRead,
        markNotificationRead,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
