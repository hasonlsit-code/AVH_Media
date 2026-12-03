"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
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
  ReactionType,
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
  posts: Post[];
  messages: ChatMessage[];
  wishes: BirthdayWish[];
  notifications: AppNotification[];
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  activeChatRoom: string;
  setActiveChatRoom: (roomKey: string) => void;
  miniChatRoom: string | null;
  setMiniChatRoom: (roomKey: string | null) => void;
  selectedBirthdayUserId: string | null;
  setSelectedBirthdayUserId: (userId: string | null) => void;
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
  // Chat
  sendMessage: (
    roomKey: string,
    content: string,
    file?: File | null
  ) => Promise<void>;
  // Birthdays
  addBirthdayWish: (targetUserId: string, message: string) => Promise<void>;
  publishBirthdayVideoPost: (
    targetUserId: string,
    customNote?: string,
    videoUrl?: string
  ) => Promise<void>;
  // Notifications
  markAllNotificationsRead: () => Promise<void>;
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
  const [posts, setPosts] = useState<Post[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [wishes, setWishes] = useState<BirthdayWish[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [activeTab, setActiveTab] = useState<NavTab>("feed");
  const [activeChatRoom, setActiveChatRoom] = useState<string>("channel:chung");
  const [miniChatRoom, setMiniChatRoom] = useState<string | null>(null);
  const [selectedBirthdayUserId, setSelectedBirthdayUserId] = useState<
    string | null
  >(null);
  const [searchQuery, setSearchQuery] = useState("");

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
        setPosts([]);
        setMessages([]);
        setWishes([]);
        setNotifications([]);
        return;
      }

      setCurrentUser(data.currentUser);
      setUsers(data.users || []);
      setChannels(data.channels || []);
      setPosts(data.posts || []);
      setMessages(data.messages || []);
      setWishes(data.wishes || []);
      setNotifications(data.notifications || []);
    } finally {
      setIsReady(true);
    }
  }, []);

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
          // Chỉ nhận tin thuộc kênh nhóm hoặc DM của chính mình
          if (
            msg.roomKey.startsWith("channel:") ||
            msg.roomKey.includes(currentUser.id)
          ) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === msg.id)) return prev;
              return [...prev, msg];
            });
          }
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
  }, [currentUser?.id, refreshAll]);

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

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
  }, []);

  return (
    <AppContext.Provider
      value={{
        isReady,
        currentUser,
        mailStatus,
        requireInviteCode,
        users,
        channels,
        posts,
        messages,
        wishes,
        notifications,
        activeTab,
        setActiveTab,
        activeChatRoom,
        setActiveChatRoom,
        miniChatRoom,
        setMiniChatRoom,
        selectedBirthdayUserId,
        setSelectedBirthdayUserId,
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
        sendMessage,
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
