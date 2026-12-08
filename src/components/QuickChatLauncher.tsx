"use client";

import React, { useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import { makeDmRoomKey } from "@/types";
import {
  Check,
  CheckCheck,
  Headphones,
  MessageSquare,
  Search,
  Users,
  X,
} from "lucide-react";

interface QuickChatLauncherProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onOpenContactAdmin: () => void;
}

export function QuickChatLauncher({
  open,
  onClose,
  onOpenContactAdmin,
}: QuickChatLauncherProps) {
  const {
    currentUser,
    users,
    groups,
    messages,
    roomReads,
    unreadByRoom,
    totalUnreadMessages,
    markRoomRead,
    markAllRoomsRead,
    setMiniChatRoom,
    setActiveChatRoom,
    setActiveTab,
    createPrivateGroup,
  } = useApp();
  const { toast } = useUi();

  const [tab, setTab] = useState<"dm" | "group">("dm");
  const [query, setQuery] = useState("");
  const [groupName, setGroupName] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  const otherUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users
      .filter((u) => u.id !== currentUser?.id)
      .filter(
        (u) =>
          !q ||
          u.fullName.toLowerCase().includes(q) ||
          u.jobTitle.toLowerCase().includes(q)
      );
  }, [users, currentUser, query]);

  if (!currentUser) return null;

  function togglePick(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function handleOpenDm(targetId: string) {
    if (!currentUser) return;
    const roomKey = makeDmRoomKey(currentUser.id, targetId);
    markRoomRead(roomKey);
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setActiveChatRoom(roomKey);
      setActiveTab("chat");
    } else {
      setMiniChatRoom(roomKey);
    }
    onClose();
  }

  function handleOpenFullChat() {
    setActiveChatRoom("channel:chung");
    setActiveTab("chat");
    onClose();
  }

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!groupName.trim()) {
      toast("Vui lòng nhập tên nhóm chat.", "error");
      return;
    }
    if (selectedIds.length === 0) {
      toast("Vui lòng chọn ít nhất 1 thành viên.", "error");
      return;
    }
    setCreating(true);
    try {
      const grp = await createPrivateGroup(groupName.trim(), selectedIds);
      setGroupName("");
      setSelectedIds([]);
      setTab("dm");
      onClose();
      setActiveChatRoom(`group:${grp.id}`);
      setActiveTab("chat");
      toast(`Đã tạo nhóm "${grp.name}"!`, "success");
    } catch (err) {
      toast(errorMessage(err, "Không thể tạo nhóm chat."), "error");
    } finally {
      setCreating(false);
    }
  }

  return (
    <>
      {/* Popover Danh sách thành viên để chọn Chat riêng hoặc Tạo nhóm (mở từ nút Messenger trên Header) */}
      {open && (
        <div className="fixed top-16 right-4 sm:right-5 z-40 w-[calc(100vw-2rem)] sm:w-96 bg-white rounded-3xl shadow-2xl border border-[#DFF0F1] overflow-hidden flex flex-col">
          {/* Header */}
          <div className="px-4 py-3.5 bg-gradient-to-r from-[#102848] to-[#1E5670] text-white flex items-center justify-between gap-2">
            <div className="font-extrabold text-sm flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#4DC0C4]" />
              <span>Tin nhắn & Nhóm chat</span>
            </div>
            <div className="flex items-center gap-1">
              {totalUnreadMessages > 0 && (
                <button
                  type="button"
                  onClick={markAllRoomsRead}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[10px] font-bold cursor-pointer"
                  title="Đánh dấu tất cả tin nhắn là đã xem"
                >
                  <CheckCheck className="w-3.5 h-3.5 text-[#8AF3F7]" />
                  <span>Đọc hết</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 2 Tab chuyển nhanh: Chat riêng | Tạo nhóm */}
          <div className="p-3 pb-2 border-b border-[#EFF8F8] space-y-2.5">
            <div className="grid grid-cols-2 gap-1.5 bg-[#F4FAFA] p-1 rounded-xl border border-[#DFF0F1]">
              <button
                type="button"
                onClick={() => setTab("dm")}
                className={`py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  tab === "dm"
                    ? "bg-[#4DC0C4] text-white shadow-xs"
                    : "text-[#102848]/70 hover:text-[#102848]"
                }`}
              >
                Chat riêng
              </button>
              <button
                type="button"
                onClick={() => setTab("group")}
                className={`py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  tab === "group"
                    ? "bg-[#4DC0C4] text-white shadow-xs"
                    : "text-[#102848]/70 hover:text-[#102848]"
                }`}
              >
                Tạo nhóm mới
              </button>
            </div>

            {tab === "group" && (
              <input
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Đặt tên nhóm chat..."
                className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] bg-[#F9FDFD] text-xs focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
              />
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#4DC0C4] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm thành viên..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#F4FAFA] border border-[#DFF0F1] text-xs focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
              />
            </div>
          </div>

          {/* Danh sách thành viên / nhóm */}
          <div className="max-h-72 overflow-y-auto p-2.5 space-y-1">
            {tab === "dm" && groups.length > 0 && !query.trim() && (
              <div className="mb-2 pb-2 border-b border-[#EFF8F8]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#102848]/45 px-2 mb-1">
                  Nhóm riêng của bạn
                </div>
                {groups.map((grp) => {
                  const unread = unreadByRoom[`group:${grp.id}`] || 0;
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      onClick={() => {
                        const gk = `group:${grp.id}`;
                        markRoomRead(gk);
                        setActiveChatRoom(gk);
                        setActiveTab("chat");
                        onClose();
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left cursor-pointer transition ${
                        unread > 0
                          ? "bg-[#E6F7F8]/90 ring-1 ring-[#4DC0C4]/60"
                          : "hover:bg-[#F4FAFA]"
                      }`}
                    >
                      <span className="w-8 h-8 rounded-full bg-[#E6F7F8] text-[#36A6AA] flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-[#102848] truncate">
                          {grp.name}
                        </div>
                        <div className="text-[10px] text-[#102848]/55">
                          {grp.memberIds.length} thành viên
                        </div>
                      </div>
                      {unread > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                          {unread > 99 ? "99+" : unread}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {otherUsers.length === 0 ? (
              <p className="text-xs text-[#102848]/55 text-center py-6">
                Không tìm thấy thành viên nào.
              </p>
            ) : (
              otherUsers.map((u) => {
                const checked = selectedIds.includes(u.id);
                const dmKey = makeDmRoomKey(currentUser.id, u.id);
                const dmUnread = unreadByRoom[dmKey] || 0;
                const lastDm = [...messages]
                  .reverse()
                  .find((m) => m.roomKey === dmKey);
                const lastIsMine = lastDm?.senderId === currentUser.id;
                const peerReadAt = roomReads[dmKey]?.[u.id] || "";
                const seenByPeer = Boolean(
                  lastDm && lastIsMine && peerReadAt && peerReadAt >= lastDm.createdAt
                );
                const showOnlineDot =
                  u.isOnline &&
                  (u.role !== "admin" || currentUser.role === "admin");
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() =>
                      tab === "dm" ? handleOpenDm(u.id) : togglePick(u.id)
                    }
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                      tab === "group" && checked
                        ? "bg-[#E6F7F8] ring-1 ring-[#4DC0C4]"
                        : tab === "dm" && dmUnread > 0
                        ? "bg-[#E6F7F8]/90 ring-1 ring-[#4DC0C4]/60"
                        : "hover:bg-[#F4FAFA]"
                    }`}
                  >
                    <div className="relative shrink-0">
                      <img
                        src={u.avatarUrl}
                        alt={u.fullName}
                        className="w-9 h-9 rounded-full object-cover"
                      />
                      {showOnlineDot && (
                        <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-xs truncate ${
                          dmUnread > 0
                            ? "font-extrabold text-[#102848]"
                            : "font-bold text-[#102848]"
                        }`}
                      >
                        {u.fullName}
                      </div>
                      <div
                        className={`text-[11px] truncate ${
                          dmUnread > 0
                            ? "font-bold text-[#0E7490]"
                            : "text-[#102848]/55"
                        }`}
                      >
                        {dmUnread > 0
                          ? `${dmUnread} tin nhắn mới`
                          : lastDm
                          ? `${lastIsMine ? "Bạn: " : ""}${
                              lastDm.content || "📷 Đã gửi ảnh"
                            }`
                          : u.jobTitle}
                      </div>
                    </div>
                    {tab === "group" ? (
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                          checked
                            ? "bg-[#4DC0C4] border-[#4DC0C4] text-white"
                            : "border-[#CBE5E7] bg-white"
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" />}
                      </span>
                    ) : dmUnread > 0 ? (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 shadow-xs">
                        {dmUnread > 99 ? "99+" : dmUnread}
                      </span>
                    ) : lastDm && lastIsMine ? (
                      <span
                        className={`inline-flex items-center gap-0.5 text-[10px] font-bold shrink-0 ${
                          seenByPeer ? "text-[#0E7490]" : "text-[#102848]/40"
                        }`}
                      >
                        {seenByPeer ? (
                          <>
                            <CheckCheck className="w-3.5 h-3.5" />
                            <span>Đã xem</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Chưa xem</span>
                          </>
                        )}
                      </span>
                    ) : (
                      <MessageSquare className="w-4 h-4 text-[#4DC0C4]" />
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Footer: nút Tạo nhóm hoặc Liên hệ Quản trị viên */}
          {tab === "group" ? (
            <form
              onSubmit={handleCreateGroup}
              className="p-3 border-t border-[#EFF8F8] bg-[#F9FDFD]"
            >
              <button
                type="submit"
                disabled={creating || selectedIds.length === 0 || !groupName.trim()}
                className="w-full py-2.5 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold disabled:opacity-45 cursor-pointer"
              >
                {creating
                  ? "Đang tạo nhóm..."
                  : `Tạo nhóm (${selectedIds.length} thành viên)`}
              </button>
            </form>
          ) : (
            <div className="p-2.5 border-t border-[#EFF8F8] bg-[#F9FDFD] space-y-1.5">
              <button
                type="button"
                onClick={handleOpenFullChat}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-white hover:bg-[#E6F7F8] border border-[#DFF0F1] text-[#102848] text-xs font-bold transition cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-[#4DC0C4]" />
                <span>Mở toàn bộ danh sách tin nhắn</span>
                {totalUnreadMessages > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center">
                    {totalUnreadMessages > 99 ? "99+" : totalUnreadMessages}
                  </span>
                )}
              </button>
              {currentUser.role !== "admin" && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenContactAdmin();
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-[#E6F7F8] hover:bg-[#4DC0C4] text-[#102848] hover:text-white text-xs font-bold transition cursor-pointer"
                >
                  <Headphones className="w-4 h-4" />
                  Liên hệ Quản trị viên
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
