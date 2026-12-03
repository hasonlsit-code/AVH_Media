"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import { formatChatTime } from "@/lib/birthdays";
import { makeDmRoomKey } from "@/types";
import { Hash, ImagePlus, MessageSquare, Send, X } from "lucide-react";

export function ChatView() {
  const {
    currentUser,
    users,
    channels,
    messages,
    activeChatRoom,
    setActiveChatRoom,
    sendMessage,
  } = useApp();

  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const { toast } = useUi();

  const fileRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);
  const otherUsers = useMemo(
    () => users.filter((u) => u.id !== currentUser?.id),
    [users, currentUser]
  );

  const roomMessages = useMemo(
    () => messages.filter((m) => m.roomKey === activeChatRoom),
    [messages, activeChatRoom]
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [roomMessages.length, activeChatRoom]);

  const activeRoomMeta = useMemo(() => {
    if (activeChatRoom.startsWith("channel:")) {
      const slug = activeChatRoom.replace("channel:", "");
      const ch = channels.find((c) => c.slug === slug);
      return {
        isChannel: true,
        title: `# ${ch?.name || slug}`,
        subtitle: ch?.description || "Kênh trò chuyện nội bộ An Viet Media",
        avatar: "/logo-mark.png",
      };
    }
    const ids = activeChatRoom.replace("dm:", "").split(":");
    const otherId = ids.find((id) => id !== currentUser?.id) || ids[0];
    const target = userMap.get(otherId);
    return {
      isChannel: false,
      title: target?.fullName || "Đồng nghiệp",
      subtitle: target
        ? `${target.jobTitle} • ${target.isOnline ? "Đang trực tuyến" : "Ngoại tuyến"}`
        : "Trò chuyện 1-1",
      avatar: target?.avatarUrl || "/logo-mark.png",
    };
  }, [activeChatRoom, channels, currentUser, userMap]);

  function handleSelectImage(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  function clearFile() {
    setFile(null);
    setPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() && !file) return;
    setSending(true);
    try {
      await sendMessage(activeChatRoom, text, file);
      setText("");
      clearFile();
    } catch (err) {
      toast(errorMessage(err, "Không gửi được tin nhắn."), "error");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-[#DFF0F1] shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-140px)] min-h-[540px]">
      {/* Sidebar phòng chat */}
      <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#DFF0F1] flex flex-col bg-[#F9FDFD] overflow-y-auto">
        <div className="p-4 border-b border-[#DFF0F1]">
          <h2 className="font-extrabold text-base text-[#102848] flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#4DC0C4]" />
            Trò chuyện
          </h2>
        </div>

        {/* Kênh nhóm */}
        <div className="p-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#102848]/45 px-2 mb-1.5">
            Kênh nhóm
          </div>
          <div className="space-y-1">
            {channels.map((ch) => {
              const roomKey = `channel:${ch.slug}`;
              const active = activeChatRoom === roomKey;
              const lastMsg = [...messages]
                .reverse()
                .find((m) => m.roomKey === roomKey);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setActiveChatRoom(roomKey)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition cursor-pointer ${
                    active
                      ? "bg-[#4DC0C4] text-white shadow-sm"
                      : "hover:bg-[#E6F7F8]/70 text-[#102848]"
                  }`}
                >
                  <Hash
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-white" : "text-[#4DC0C4]"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate">{ch.name}</div>
                    {lastMsg && (
                      <div
                        className={`text-[11px] truncate ${
                          active ? "text-white/85" : "text-[#102848]/55"
                        }`}
                      >
                        {lastMsg.content || "📷 Đã gửi một ảnh"}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Nhắn riêng */}
        <div className="p-3 pt-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#102848]/45 px-2 mb-1.5">
            Tin nhắn trực tiếp
          </div>
          <div className="space-y-1">
            {otherUsers.map((u) => {
              const roomKey = makeDmRoomKey(currentUser?.id || "", u.id);
              const active = activeChatRoom === roomKey;
              const lastMsg = [...messages]
                .reverse()
                .find((m) => m.roomKey === roomKey);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setActiveChatRoom(roomKey)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                    active
                      ? "bg-[#102848] text-white shadow-sm"
                      : "hover:bg-[#E6F7F8]/70 text-[#102848]"
                  }`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={u.avatarUrl}
                      alt={u.fullName}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                    {u.isOnline && (
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate">
                      {u.fullName}
                    </div>
                    <div
                      className={`text-[11px] truncate ${
                        active ? "text-white/75" : "text-[#102848]/50"
                      }`}
                    >
                      {lastMsg
                        ? lastMsg.content || "📷 Đã gửi một ảnh"
                        : u.jobTitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Khung hội thoại chính */}
      <div className="md:col-span-8 flex flex-col h-full min-h-0">
        {/* Header phòng chat */}
        <div className="px-5 py-3.5 border-b border-[#DFF0F1] flex items-center gap-3 bg-white shrink-0">
          <img
            src={activeRoomMeta.avatar}
            alt={activeRoomMeta.title}
            className={
              activeRoomMeta.isChannel
                ? "w-10 h-10 object-contain shrink-0"
                : "w-10 h-10 rounded-full object-cover ring-2 ring-[#E6F7F8] shrink-0"
            }
          />
          <div className="min-w-0">
            <h3 className="font-extrabold text-sm text-[#102848] truncate">
              {activeRoomMeta.title}
            </h3>
            <p className="text-xs text-[#102848]/55 truncate">
              {activeRoomMeta.subtitle}
            </p>
          </div>
        </div>

        {/* Danh sách tin nhắn */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[#F6FBFB]">
          {roomMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6">
              <div className="w-14 h-14 rounded-2xl bg-[#E6F7F8] flex items-center justify-center mb-3">
                <MessageSquare className="w-7 h-7 text-[#4DC0C4]" />
              </div>
              <p className="text-sm font-bold text-[#102848]">
                Bắt đầu cuộc trò chuyện ngay!
              </p>
              <p className="text-xs text-[#102848]/55 mt-1">
                Tin nhắn sẽ đồng bộ thời gian thực tới các thành viên khác.
              </p>
            </div>
          ) : (
            roomMessages.map((msg) => {
              const isMine = msg.senderId === currentUser?.id;
              const sender = userMap.get(msg.senderId);
              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2.5 ${
                    isMine ? "flex-row-reverse" : ""
                  }`}
                >
                  {!isMine && (
                    <img
                      src={sender?.avatarUrl || "/logo-mark.png"}
                      alt={sender?.fullName || "User"}
                      className="w-8 h-8 rounded-full object-cover shrink-0"
                    />
                  )}
                  <div
                    className={`max-w-[78%] flex flex-col ${
                      isMine ? "items-end" : "items-start"
                    }`}
                  >
                    {!isMine && (
                      <span className="text-[11px] font-bold text-[#102848]/65 mb-1 px-1">
                        {sender?.fullName || "Thành viên"}
                      </span>
                    )}
                    <div
                      className={`rounded-2xl px-3.5 py-2.5 text-sm shadow-xs ${
                        isMine
                          ? "bg-[#4DC0C4] text-white rounded-br-sm"
                          : "bg-white text-[#102848] border border-[#DFF0F1] rounded-bl-sm"
                      }`}
                    >
                      {msg.imageUrl && (
                        <img
                          src={msg.imageUrl}
                          alt="Chat attachment"
                          className="max-w-xs w-full rounded-xl mb-2 object-cover"
                        />
                      )}
                      {msg.content && (
                        <p className="whitespace-pre-wrap break-words leading-relaxed">
                          {msg.content}
                        </p>
                      )}
                    </div>
                    <span className="text-[10px] text-[#102848]/45 mt-1 px-1">
                      {formatChatTime(msg.createdAt)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Form gửi tin nhắn */}
        <form
          onSubmit={handleSend}
          className="p-3 sm:p-4 border-t border-[#DFF0F1] bg-white shrink-0"
        >
          {preview && (
            <div className="mb-2 inline-flex relative">
              <img
                src={preview}
                alt="Preview"
                className="h-16 w-16 rounded-xl object-cover border border-[#DFF0F1]"
              />
              <button
                type="button"
                onClick={clearFile}
                className="absolute -top-1.5 -right-1.5 bg-[#102848] text-white rounded-full p-0.5 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleSelectImage}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              title="Gửi ảnh"
              className="p-2.5 rounded-xl bg-[#F4FAFA] text-[#102848] hover:bg-[#E6F7F8] transition cursor-pointer"
            >
              <ImagePlus className="w-5 h-5 text-[#4DC0C4]" />
            </button>

            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`Nhắn vào ${activeRoomMeta.title}...`}
              className="flex-1 bg-[#F8FDFD] border border-[#DFF0F1] rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
            />

            <button
              type="submit"
              disabled={sending || (!text.trim() && !file)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#102848] hover:bg-[#1B3F6B] text-white text-sm font-bold disabled:opacity-45 transition cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Gửi</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
