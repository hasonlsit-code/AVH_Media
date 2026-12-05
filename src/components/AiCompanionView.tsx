"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { useUi } from "@/components/ui/Dialogs";
import { formatChatTime } from "@/lib/birthdays";
import { AiChatMessageItem, AiChatSession } from "@/types";
import {
  Bot,
  CalendarDays,
  Check,
  Clock,
  History,
  MessageSquarePlus,
  Pencil,
  Search,
  Send,
  Settings,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

type DateFilterMode = "all" | "today" | "yesterday" | "week" | "custom";

const QUICK_STARTERS = [
  "Hôm nay mình hơi mệt, tâm sự chút nhé",
  "Gợi ý giúp mình trưa nay ăn gì ngon",
  "Giúp mình sắp xếp việc cần làm hôm nay",
  "Chỉnh giúp mình câu tin nhắn này cho lịch sự hơn",
];

function getVnOffsetDateKey(daysDelta: number): string {
  const now = new Date();
  const vnTime = new Date(
    now.getTime() + 7 * 60 * 60 * 1000 + daysDelta * 86400000
  );
  const y = vnTime.getUTCFullYear();
  const m = String(vnTime.getUTCMonth() + 1).padStart(2, "0");
  const d = String(vnTime.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateKeyVi(dateKey: string, todayKey: string, yesterdayKey: string): string {
  if (!dateKey) return "Khác";
  const [y, m, d] = dateKey.split("-");
  const formatted = d && m && y ? `${d}/${m}/${y}` : dateKey;
  if (dateKey === todayKey) return `Hôm nay • ${formatted}`;
  if (dateKey === yesterdayKey) return `Hôm qua • ${formatted}`;
  return `Ngày ${formatted}`;
}

function formatShortTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AiCompanionView() {
  const { currentUser, setActiveTab } = useApp();
  const { confirm, toast } = useUi();

  const [loading, setLoading] = useState(true);
  const [loadingSession, setLoadingSession] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [assistantName, setAssistantName] = useState("An Viet Companion");

  const [sessions, setSessions] = useState<AiChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [explicitContinue, setExplicitContinue] = useState(false);
  const [previousSession, setPreviousSession] = useState<AiChatSession | null>(
    null
  );
  const [showAutoNewNotice, setShowAutoNewNotice] = useState(false);

  const [messages, setMessages] = useState<AiChatMessageItem[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  // Bộ lọc ngày & tìm kiếm phiên
  const [dateMode, setDateMode] = useState<DateFilterMode>("all");
  const [customDate, setCustomDate] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // Mobile drawer lịch sử phiên & đổi tên phiên inline
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const todayKey = useMemo(() => getVnOffsetDateKey(0), []);
  const yesterdayKey = useMemo(() => getVnOffsetDateKey(-1), []);
  const sevenDaysAgoKey = useMemo(() => getVnOffsetDateKey(-6), []);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/chat", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setConfigured(Boolean(data.configured));
      if (data.assistantName) setAssistantName(data.assistantName);
      setSessions(data.sessions || []);
      setActiveSessionId(data.activeSessionId || null);
      setMessages(data.messages || []);
      setExplicitContinue(false);

      if (data.autoStartedNewSession && data.previousSession) {
        setPreviousSession(data.previousSession);
        setShowAutoNewNotice(true);
      } else {
        setPreviousSession(null);
        setShowAutoNewNotice(false);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  async function selectSession(session: AiChatSession) {
    if (sending) return;
    setMobileDrawerOpen(false);
    setShowAutoNewNotice(false);
    setActiveSessionId(session.id);
    setExplicitContinue(true);
    setLoadingSession(true);

    try {
      const res = await fetch(
        `/api/ai/chat?sessionId=${encodeURIComponent(session.id)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = await res.json();
      setMessages(data.messages || []);
      if (Array.isArray(data.sessions)) {
        setSessions(data.sessions);
      }
    } finally {
      setLoadingSession(false);
    }
  }

  async function handleCreateSession() {
    if (sending) return;
    setMobileDrawerOpen(false);
    setShowAutoNewNotice(false);

    // Nếu đang ở sẵn một phiên rỗng vừa tạo thì chỉ cần focus vào ô nhập
    const currentObj = sessions.find((s) => s.id === activeSessionId);
    if (currentObj && currentObj.messageCount === 0 && messages.length === 0) {
      inputRef.current?.focus();
      toast("Bạn đang ở sẵn phiên mới trống, hãy nhập nội dung bên dưới!", "info");
      return;
    }

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_session" }),
      });
      const data = await res.json();
      if (res.ok && data.session) {
        setSessions((prev) => [
          data.session,
          ...prev.filter((s) => s.id !== data.session.id),
        ]);
        setActiveSessionId(data.session.id);
        setExplicitContinue(true);
        setMessages([]);
        if (dateMode !== "all" && dateMode !== "today") {
          setDateMode("all");
          setCustomDate("");
        }
        setTimeout(() => inputRef.current?.focus(), 60);
        toast("Đã tạo phiên trò chuyện mới!", "success");
      }
    } catch {
      toast("Không thể tạo phiên mới lúc này.", "error");
    }
  }

  async function handleSaveRename(sessionId: string) {
    const clean = editingTitle.trim();
    if (!clean) {
      setEditingSessionId(null);
      return;
    }
    const res = await fetch("/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "rename_session",
        sessionId,
        title: clean,
      }),
    });
    if (res.ok) {
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, title: clean } : s))
      );
      toast("Đã cập nhật tên phiên!", "success");
    }
    setEditingSessionId(null);
  }

  async function handleDeleteSession(
    e: React.MouseEvent,
    session: AiChatSession
  ) {
    e.stopPropagation();
    const ok = await confirm({
      title: "Xóa phiên trò chuyện này?",
      message: `Phiên "${session.title}" và các tin nhắn bên trong sẽ bị xóa vĩnh viễn.`,
      confirmText: "Xóa phiên",
      tone: "danger",
    });
    if (!ok) return;

    const res = await fetch(
      `/api/ai/chat?sessionId=${encodeURIComponent(session.id)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      const remaining = sessions.filter((s) => s.id !== session.id);
      setSessions(remaining);
      if (activeSessionId === session.id) {
        setActiveSessionId(null);
        setExplicitContinue(false);
        setMessages([]);
      }
      toast("Đã xóa phiên trò chuyện.", "success");
    }
  }

  async function sendPrompt(rawText: string) {
    const content = rawText.trim();
    if (!content || sending || !configured) return;

    const tempId = `tmp-${Date.now()}`;
    const optimistic: AiChatMessageItem = {
      id: tempId,
      sessionId: activeSessionId || "pending",
      role: "user",
      content,
      createdAt: new Date().toISOString(),
    };

    setShowAutoNewNotice(false);
    setMessages((prev) => [...prev, optimistic]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: content,
          sessionId: activeSessionId,
          newSession: !activeSessionId,
          forceContinueSession: explicitContinue,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setInput(content);
        toast(data.error || "Trợ lý AI không phản hồi.", "error");
        return;
      }

      const returnedSession: AiChatSession | undefined = data.session;

      if (data.autoSplitFromIdle && returnedSession) {
        // Tab để lâu quá 30 phút -> hệ thống tự lưu phiên cũ và chuyển qua phiên mới
        setActiveSessionId(returnedSession.id);
        setExplicitContinue(false);
        setMessages([data.userMessage, data.assistantMessage]);
        setSessions((prev) => [
          returnedSession,
          ...prev.filter((s) => s.id !== returnedSession.id),
        ]);
        toast(
          "Phiên trước đã được lưu vào lịch sử — tự động mở phiên mới cho bạn!",
          "info"
        );
      } else {
        if (returnedSession) {
          setActiveSessionId(returnedSession.id);
          setSessions((prev) => [
            returnedSession,
            ...prev.filter((s) => s.id !== returnedSession.id),
          ]);
        }
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempId),
          data.userMessage,
          data.assistantMessage,
        ]);
      }
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setInput(content);
      toast("Không thể kết nối tới Trợ lý AI.", "error");
    } finally {
      setSending(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await sendPrompt(input);
  }

  // Lọc danh sách phiên theo ngày & từ khóa
  const filteredSessions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sessions.filter((s) => {
      if (dateMode === "today" && s.sessionDate !== todayKey) return false;
      if (dateMode === "yesterday" && s.sessionDate !== yesterdayKey)
        return false;
      if (dateMode === "week" && s.sessionDate < sevenDaysAgoKey) return false;
      if (dateMode === "custom" && customDate && s.sessionDate !== customDate)
        return false;

      if (q) {
        const matchTitle = s.title.toLowerCase().includes(q);
        const matchPreview = s.preview.toLowerCase().includes(q);
        if (!matchTitle && !matchPreview) return false;
      }
      return true;
    });
  }, [
    sessions,
    dateMode,
    customDate,
    searchTerm,
    todayKey,
    yesterdayKey,
    sevenDaysAgoKey,
  ]);

  // Gom nhóm các phiên theo từng ngày (YYYY-MM-DD giảm dần)
  const groupedSessions = useMemo(() => {
    const groups: Array<{ dateKey: string; items: AiChatSession[] }> = [];
    const map = new Map<string, AiChatSession[]>();

    for (const s of filteredSessions) {
      const key = s.sessionDate || todayKey;
      const list = map.get(key);
      if (list) {
        list.push(s);
      } else {
        const arr = [s];
        map.set(key, arr);
        groups.push({ dateKey: key, items: arr });
      }
    }
    return groups;
  }, [filteredSessions, todayKey]);

  const activeSessionObj = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) || null,
    [sessions, activeSessionId]
  );

  const renderSessionSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#F8FCFC]">
      {/* Nút Tạo phiên mới */}
      <div className="p-3 border-b border-[#DFF0F1] space-y-2.5 bg-white">
        <button
          type="button"
          onClick={handleCreateSession}
          disabled={!configured || sending}
          className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#102848] to-[#216377] hover:opacity-95 text-white text-xs font-extrabold shadow-xs transition cursor-pointer disabled:opacity-50"
        >
          <MessageSquarePlus className="w-4 h-4 text-[#F4D03F]" />
          <span>+ Tạo phiên trò chuyện mới</span>
        </button>

        {/* Ô tìm nhanh phiên */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#36A6AA] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo chủ đề phiên..."
            className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-[#F4FAFA] border border-[#DFF0F1] focus:border-[#4DC0C4] focus:bg-white text-xs text-[#102848] focus:outline-none"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#102848]/45 hover:text-[#102848] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Bộ lọc theo ngày */}
        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-[#102848]/65">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5 text-[#36A6AA]" />
              Lọc theo ngày
            </span>
            <span className="text-[10px] font-bold text-[#36A6AA]">
              {filteredSessions.length}/{sessions.length} phiên
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { id: "all", label: "Tất cả" },
                { id: "today", label: "Hôm nay" },
                { id: "yesterday", label: "Hôm qua" },
                { id: "week", label: "7 ngày" },
              ] as Array<{ id: DateFilterMode; label: string }>
            ).map((tab) => {
              const active = dateMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setDateMode(tab.id);
                    if (tab.id !== "custom") setCustomDate("");
                  }}
                  className={`px-1.5 py-1.5 rounded-lg text-[10px] font-extrabold transition cursor-pointer ${
                    active
                      ? "bg-[#4DC0C4] text-white shadow-2xs"
                      : "bg-[#EFF8F8] text-[#102848]/70 hover:bg-[#E1F3F4]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Chọn ngày cụ thể từ lịch */}
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={customDate}
              max={todayKey}
              onChange={(e) => {
                const val = e.target.value;
                setCustomDate(val);
                setDateMode(val ? "custom" : "all");
              }}
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#F4FAFA] border border-[#DFF0F1] focus:border-[#4DC0C4] text-[11px] font-semibold text-[#102848] focus:outline-none cursor-pointer"
              title="Chọn ngày cụ thể để lọc phiên chat"
            />
            {dateMode === "custom" && customDate && (
              <button
                type="button"
                onClick={() => {
                  setCustomDate("");
                  setDateMode("all");
                }}
                className="px-2 py-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-[10px] font-extrabold cursor-pointer shrink-0"
                title="Bỏ lọc ngày"
              >
                Bỏ lọc
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Danh sách các phiên gom theo ngày */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
        {groupedSessions.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-1.5">
            <History className="w-7 h-7 text-[#4DC0C4]/55 mx-auto" />
            <p className="text-xs font-bold text-[#102848]/65">
              {sessions.length === 0
                ? "Chưa có lịch sử phiên nào"
                : "Không có phiên nào khớp ngày đã chọn"}
            </p>
            <p className="text-[11px] text-[#102848]/45 leading-relaxed">
              {sessions.length === 0
                ? "Mỗi lần trò chuyện sẽ được lưu thành từng phiên riêng để bạn xem lại bất kỳ lúc nào."
                : "Hãy thử chọn ngày khác hoặc bấm 'Tất cả' để xem toàn bộ lịch sử."}
            </p>
          </div>
        ) : (
          groupedSessions.map((group) => (
            <div key={group.dateKey} className="space-y-1.5">
              <div className="px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#102848]/50 flex items-center justify-between">
                <span>
                  {formatDateKeyVi(group.dateKey, todayKey, yesterdayKey)}
                </span>
                <span>{group.items.length}</span>
              </div>

              {group.items.map((s) => {
                const isSelected = activeSessionId === s.id;
                const isEditing = editingSessionId === s.id;

                return (
                  <div
                    key={s.id}
                    onClick={() => {
                      if (!isEditing) selectSession(s);
                    }}
                    className={`group rounded-xl p-2.5 border transition cursor-pointer ${
                      isSelected
                        ? "bg-[#E6F7F8] border-[#4DC0C4] shadow-2xs"
                        : "bg-white hover:bg-[#F2FAFA] border-[#E4F2F3]"
                    }`}
                  >
                    {isEditing ? (
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleSaveRename(s.id);
                            if (e.key === "Escape") setEditingSessionId(null);
                          }}
                          autoFocus
                          className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white border border-[#4DC0C4] text-xs font-bold text-[#102848] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveRename(s.id)}
                          className="p-1 rounded-lg bg-[#4DC0C4] text-white cursor-pointer"
                          title="Lưu tên"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSessionId(null)}
                          className="p-1 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
                          title="Hủy"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="text-xs font-extrabold text-[#102848] line-clamp-1">
                          {s.title}
                        </div>
                        <div className="flex items-center gap-0.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingSessionId(s.id);
                              setEditingTitle(s.title);
                            }}
                            title="Đổi tên phiên"
                            className="p-1 rounded-md hover:bg-white text-[#102848]/60 hover:text-[#0E7490] cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleDeleteSession(e, s)}
                            title="Xóa phiên này"
                            className="p-1 rounded-md hover:bg-rose-50 text-[#102848]/55 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )}

                    <p className="text-[11px] text-[#102848]/60 line-clamp-1 mt-0.5">
                      {s.preview}
                    </p>

                    <div className="mt-1.5 flex items-center justify-between text-[10px] font-semibold text-[#102848]/45">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5" />
                        {formatShortTime(s.updatedAt)}
                      </span>
                      <span>{s.messageCount} tin nhắn</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto bg-white rounded-2xl border border-[#DFF0F1] shadow-sm overflow-hidden flex h-[calc(100dvh-148px)] lg:h-[calc(100vh-116px)] min-h-[510px] relative">
      {/* Cột trái trên Desktop: Danh sách phiên & Lọc theo ngày */}
      <aside className="hidden md:flex flex-col w-72 shrink-0 border-r border-[#DFF0F1]">
        {renderSessionSidebarContent()}
      </aside>

      {/* Drawer Lịch sử phiên trên Mobile */}
      {mobileDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-[#102848]/40 backdrop-blur-[1px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 w-[84%] max-w-[320px] h-full bg-white shadow-2xl flex flex-col">
            <div className="px-4 py-3 bg-[#102848] text-white flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-extrabold">
                <History className="w-4 h-4 text-[#F4D03F]" />
                <span>Lịch sử các phiên chat</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1 rounded-lg bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{renderSessionSidebarContent()}</div>
          </div>
        </div>
      )}

      {/* Khung hội thoại chính bên phải */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="px-3.5 sm:px-5 py-3.5 border-b border-[#DFF0F1] bg-gradient-to-r from-[#102848] to-[#1D5B6D] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="md:hidden inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold shrink-0 cursor-pointer"
              title="Mở lịch sử các phiên trò chuyện"
            >
              <History className="w-4 h-4 text-[#F4D03F]" />
              <span>Phiên ({sessions.length})</span>
            </button>

            <div className="hidden sm:flex w-10 h-10 rounded-xl bg-white/15 border border-white/20 items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-[#F4D03F]" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-extrabold text-sm sm:text-base truncate">
                  {assistantName}
                </h2>
                <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#4DC0C4]/30 text-[#E6F7F8] shrink-0">
                  Theo từng phiên
                </span>
              </div>
              <p className="text-[11px] text-white/75 truncate">
                {activeSessionObj
                  ? `Phiên đang mở: ${activeSessionObj.title}`
                  : "Phiên mới • Tự động lưu lịch sử khi bạn vắng mặt"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCreateSession}
              disabled={!configured || sending}
              title="Tạo phiên trò chuyện mới"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-extrabold shadow-2xs transition cursor-pointer disabled:opacity-50"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Phiên mới</span>
            </button>

            {currentUser?.role === "admin" && (
              <button
                type="button"
                onClick={() => setActiveTab("admin")}
                title="Cấu hình API Key AI"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Cấu hình</span>
              </button>
            )}
          </div>
        </div>

        {/* Khu vực nội dung hội thoại */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-[#F6FBFB] space-y-3.5">
          {loading || loadingSession ? (
            <div className="h-full flex items-center justify-center text-xs font-semibold text-[#102848]/55">
              {loadingSession
                ? "Đang tải nội dung phiên trò chuyện..."
                : `Đang kết nối ${assistantName}...`}
            </div>
          ) : !configured ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 max-w-md mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-[#E6F7F8] text-[#36A6AA] flex items-center justify-center mb-3">
                <Bot className="w-8 h-8" />
              </div>
              <h3 className="text-base font-extrabold text-[#102848]">
                Trợ lý AI chưa được kích hoạt
              </h3>
              <p className="text-xs text-[#102848]/65 mt-1.5 leading-relaxed">
                Quản trị viên cần nhập API Key (Gemini hoặc OpenAI API) trong
                mục Quản trị để bắt đầu trò chuyện.
              </p>
              {currentUser?.role === "admin" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("admin")}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold shadow-sm transition cursor-pointer"
                >
                  <Settings className="w-4 h-4" />
                  Đi tới Cấu hình AI
                </button>
              )}
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 py-4 max-w-lg mx-auto">
              {/* Thông báo tự tách phiên khi lâu mới quay lại */}
              {showAutoNewNotice && previousSession && (
                <div className="w-full mb-5 p-3.5 rounded-2xl bg-[#E6F7F8] border border-[#BCE5E7] text-left flex flex-wrap items-center justify-between gap-2 shadow-2xs">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold text-[#0E7490] flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 shrink-0" />
                      <span>Đã lưu phiên trước vào lịch sử</span>
                    </div>
                    <p className="text-[11px] text-[#102848]/75 mt-0.5 leading-relaxed">
                      Do bạn quay lại sau một khoảng nghỉ, hệ thống đã mở sẵn{" "}
                      <b>phiên mới</b> để mạch trò chuyện gọn gàng.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectSession(previousSession)}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#102848] text-[#102848] hover:text-white border border-[#CBE8EA] text-[11px] font-extrabold transition cursor-pointer shrink-0"
                  >
                    Mở lại phiên trước
                  </button>
                </div>
              )}

              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#4DC0C4] to-[#102848] text-white flex items-center justify-center shadow-md mb-4">
                <Sparkles className="w-8 h-8 text-[#F4D03F]" />
              </div>
              <h3 className="text-lg font-extrabold text-[#102848]">
                Chào {currentUser?.fullName?.split(" ").slice(-1)[0] || "bạn"}!{" "}
                👋
              </h3>
              <p className="text-xs sm:text-sm text-[#102848]/70 mt-1.5 leading-relaxed">
                Mình là <b>{assistantName}</b>. Mỗi cuộc trò chuyện được lưu gọn
                theo <b>từng phiên & ngày</b> ở cột bên trái — bạn muốn bắt đầu
                chủ đề gì cho phiên này?
              </p>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
                {QUICK_STARTERS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendPrompt(prompt)}
                    className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#E6F7F8] border border-[#DFF0F1] text-left text-xs font-semibold text-[#102848] transition cursor-pointer shadow-2xs"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex items-end gap-2.5 ${
                      isUser ? "flex-row-reverse" : ""
                    }`}
                  >
                    {!isUser && (
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#4DC0C4] to-[#102848] text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Sparkles className="w-4 h-4 text-[#F4D03F]" />
                      </div>
                    )}
                    <div
                      className={`max-w-[84%] sm:max-w-[76%] flex flex-col ${
                        isUser ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words shadow-2xs ${
                          isUser
                            ? "bg-[#4DC0C4] text-white rounded-br-sm"
                            : "bg-white text-[#102848] border border-[#DFF0F1] rounded-bl-sm"
                        }`}
                      >
                        {msg.content}
                      </div>
                      <span className="text-[10px] text-[#102848]/45 mt-1 px-1">
                        {formatChatTime(msg.createdAt)}
                      </span>
                    </div>
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-end gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#4DC0C4] to-[#102848] text-white flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-[#F4D03F]" />
                  </div>
                  <div className="px-4 py-3 rounded-2xl rounded-bl-sm bg-white border border-[#DFF0F1] flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#4DC0C4] animate-bounce [animation-delay:-0.2s]" />
                    <span className="w-2 h-2 rounded-full bg-[#4DC0C4] animate-bounce [animation-delay:-0.1s]" />
                    <span className="w-2 h-2 rounded-full bg-[#4DC0C4] animate-bounce" />
                  </div>
                </div>
              )}
            </>
          )}
          <div ref={endRef} />
        </div>

        {/* Form nhập tin nhắn */}
        <form
          onSubmit={handleSubmit}
          className="p-3 sm:p-4 bg-white border-t border-[#DFF0F1] flex items-center gap-2 shrink-0"
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={!configured || sending}
            placeholder={
              configured
                ? activeSessionObj
                  ? `Nhắn tiếp trong phiên "${activeSessionObj.title}"...`
                  : `Nhắn cho ${assistantName} để mở phiên mới...`
                : "Chờ Quản trị viên cấu hình API Key..."
            }
            className="flex-1 px-4 py-2.5 rounded-full bg-[#F4FAFA] border border-[#DFF0F1] focus:border-[#4DC0C4] focus:bg-white text-sm focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!configured || sending || !input.trim()}
            className="w-10 h-10 rounded-full bg-[#4DC0C4] hover:bg-[#36A6AA] text-white flex items-center justify-center shadow-sm transition cursor-pointer disabled:opacity-45 shrink-0"
            title="Gửi tin nhắn"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
