"use client";

import React, { useMemo, useState } from "react";
import { useApp } from "@/context/AppContext";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import { makeDmRoomKey } from "@/types";
import {
  Check,
  Headphones,
  MessageSquare,
  MessageSquarePlus,
  Search,
  Users,
  X,
} from "lucide-react";

interface QuickChatLauncherProps {
  open: boolean;
  hideFabOnMobile?: boolean;
  onToggle: () => void;
  onClose: () => void;
  onOpenContactAdmin: () => void;
}

export function QuickChatLauncher({
  open,
  hideFabOnMobile = false,
  onToggle,
  onClose,
  onOpenContactAdmin,
}: QuickChatLauncherProps) {
  const {
    currentUser,
    users,
    groups,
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
      {/* Nút tròn cố định góc dưới phải (giống nút soạn tin nhắn Facebook) */}
      <button
        type="button"
        onClick={onToggle}
        title="Nhắn riêng hoặc tạo nhóm chat"
        className={`${
          hideFabOnMobile ? "hidden lg:flex" : "flex"
        } fixed bottom-20 lg:bottom-5 right-5 z-40 w-13 h-13 rounded-full bg-[#102848] hover:bg-[#4DC0C4] text-white shadow-xl shadow-[#102848]/25 items-center justify-center transition transform hover:scale-105 cursor-pointer`}
      >
        {open ? (
          <X className="w-5 h-5" />
        ) : (
          <MessageSquarePlus className="w-5 h-5" />
        )}
      </button>

      {/* Popover Danh sách thành viên để chọn Chat riêng hoặc Tạo nhóm */}
      {open && (
        <div className="fixed bottom-36 lg:bottom-20 right-4 sm:right-5 z-40 w-[calc(100vw-2rem)] sm:w-96 bg-white rounded-3xl shadow-2xl border border-[#DFF0F1] overflow-hidden flex flex-col">
          {/* Header */}
          <div className="px-4 py-3.5 bg-gradient-to-r from-[#102848] to-[#1E5670] text-white flex items-center justify-between">
            <div className="font-extrabold text-sm flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#4DC0C4]" />
              Tin nhắn & Nhóm chat
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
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
                {groups.map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => {
                      setActiveChatRoom(`group:${grp.id}`);
                      setActiveTab("chat");
                      onClose();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-[#F4FAFA] text-left cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-full bg-[#E6F7F8] text-[#36A6AA] flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#102848] truncate">
                        {grp.name}
                      </div>
                      <div className="text-[10px] text-[#102848]/50">
                        {grp.memberIds.length} thành viên
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {otherUsers.length === 0 ? (
              <p className="text-xs text-[#102848]/55 text-center py-6">
                Không tìm thấy thành viên nào.
              </p>
            ) : (
              otherUsers.map((u) => {
                const checked = selectedIds.includes(u.id);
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
                      <div className="text-xs font-bold text-[#102848] truncate">
                        {u.fullName}
                      </div>
                      <div className="text-[11px] text-[#102848]/55 truncate">
                        {u.jobTitle}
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
                Mở toàn bộ danh sách tin nhắn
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
