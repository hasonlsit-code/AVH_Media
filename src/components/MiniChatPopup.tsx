"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { formatChatTime } from "@/lib/birthdays";
import { Check, CheckCheck, Maximize2, Send, X } from "lucide-react";

export function MiniChatPopup() {
  const {
    currentUser,
    users,
    messages,
    roomReads,
    miniChatRoom,
    setMiniChatRoom,
    setActiveChatRoom,
    setActiveTab,
    sendMessage,
    markRoomRead,
  } = useApp();

  const [text, setText] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const roomMessages = useMemo(
    () =>
      miniChatRoom
        ? messages.filter((m) => m.roomKey === miniChatRoom)
        : [],
    [messages, miniChatRoom]
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
    if (miniChatRoom) {
      markRoomRead(miniChatRoom);
    }
  }, [roomMessages.length, miniChatRoom, markRoomRead]);

  if (!miniChatRoom || !currentUser) return null;

  const targetUser = (() => {
    if (!miniChatRoom.startsWith("dm:")) return null;
    const ids = miniChatRoom.replace("dm:", "").split(":");
    const otherId = ids.find((id) => id !== currentUser.id);
    return otherId ? userMap.get(otherId) || null : null;
  })();

  const title = targetUser
    ? targetUser.fullName
    : `# ${miniChatRoom.replace("channel:", "")}`;

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || !miniChatRoom) return;
    try {
      await sendMessage(miniChatRoom, text);
      setText("");
    } catch {
      // Giữ nguyên nội dung để người dùng gửi lại
    }
  }

  return (
    <div className="fixed bottom-20 lg:bottom-4 right-4 lg:right-22 z-40 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-[#4DC0C4]/40 overflow-hidden flex flex-col">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#102848] to-[#235D74] text-white px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={targetUser?.avatarUrl || "/logo-mark.png"}
            alt={title}
            className={
              targetUser
                ? "w-8 h-8 rounded-full object-cover ring-2 ring-white/30 shrink-0"
                : "w-8 h-8 object-contain shrink-0"
            }
          />
          <div className="min-w-0">
            <div className="text-xs font-bold truncate">{title}</div>
            <div className="text-[10px] text-[#A8EAED]">
              {targetUser
                ? targetUser.role === "admin" && currentUser.role !== "admin"
                  ? targetUser.jobTitle
                  : targetUser.isOnline
                  ? "● Đang trực tuyến"
                  : targetUser.jobTitle
                : "Chat nhanh"}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Mở toàn màn hình"
            onClick={() => {
              setActiveChatRoom(miniChatRoom);
              setActiveTab("chat");
              setMiniChatRoom(null);
            }}
            className="p-1.5 rounded-lg hover:bg-white/15 transition cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Đóng"
            onClick={() => setMiniChatRoom(null)}
            className="p-1.5 rounded-lg hover:bg-white/15 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tin nhắn */}
      <div className="h-72 overflow-y-auto p-3 space-y-2 bg-[#F6FBFB]">
        {roomMessages.length === 0 ? (
          <p className="text-center text-xs text-[#102848]/50 mt-10">
            Gửi lời chào đến {title} nào! 👋
          </p>
        ) : (
          roomMessages.map((m) => {
            const isMine = m.senderId === currentUser.id;
            const activeReads = roomReads[miniChatRoom] || {};
            const seenByOthers = Object.entries(activeReads).some(
              ([uid, readAt]) =>
                uid !== m.senderId && Boolean(readAt && readAt >= m.createdAt)
            );
            const seenByMe =
              !isMine &&
              Boolean(
                activeReads[currentUser.id] &&
                  activeReads[currentUser.id] >= m.createdAt
              );
            return (
              <div
                key={m.id}
                className={`flex flex-col ${
                  isMine ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[82%] px-3 py-2 rounded-2xl text-xs leading-relaxed ${
                    isMine
                      ? "bg-[#4DC0C4] text-white rounded-br-sm"
                      : "bg-white text-[#102848] border border-[#DFF0F1] rounded-bl-sm"
                  }`}
                >
                  {m.content}
                </div>
                <div className="flex items-center gap-1 text-[9.5px] mt-0.5 px-1">
                  <span className="text-[#102848]/40">
                    {formatChatTime(m.createdAt)}
                  </span>
                  {isMine ? (
                    seenByOthers ? (
                      <span className="inline-flex items-center gap-0.5 font-bold text-[#0E7490]">
                        <CheckCheck className="w-3 h-3" />
                        <span>Đã xem</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 font-semibold text-[#102848]/40">
                        <Check className="w-2.5 h-2.5" />
                        <span>Chưa xem</span>
                      </span>
                    )
                  ) : seenByMe ? (
                    <span className="inline-flex items-center gap-0.5 font-semibold text-[#0E7490]/75">
                      <CheckCheck className="w-2.5 h-2.5" />
                      <span>Đã xem</span>
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Ô nhập */}
      <form
        onSubmit={handleSend}
        className="p-2.5 border-t border-[#DFF0F1] bg-white flex items-center gap-2"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Nhập tin nhắn..."
          className="flex-1 bg-[#F8FDFD] border border-[#DFF0F1] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#4DC0C4]"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="p-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white disabled:opacity-40 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
