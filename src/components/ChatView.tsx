"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import { formatChatTime } from "@/lib/birthdays";
import { makeDmRoomKey } from "@/types";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  ChevronRight,
  Hash,
  ImagePlus,
  LogOut,
  MessageSquare,
  Plus,
  Send,
  UserPlus,
  Users,
  X,
} from "lucide-react";

export function ChatView() {
  const {
    currentUser,
    users,
    channels,
    groups,
    messages,
    roomReads,
    unreadByRoom,
    totalUnreadMessages,
    markRoomRead,
    markAllRoomsRead,
    activeChatRoom,
    setActiveChatRoom,
    sendMessage,
    createPrivateGroup,
    addGroupMembers,
    leaveOrRemoveGroupMember,
    openUserProfile,
  } = useApp();

  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // Mobile master-detail: false = danh sách cuộc trò chuyện, true = màn hình chat chi tiết
  const [mobileShowDetail, setMobileShowDetail] = useState(
    () =>
      activeChatRoom.startsWith("dm:") || activeChatRoom.startsWith("group:")
  );

  function handleSelectRoom(roomKey: string) {
    setActiveChatRoom(roomKey);
    setMobileShowDetail(true);
    markRoomRead(roomKey);
  }

  // Modal tạo nhóm riêng
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [selectedNewMembers, setSelectedNewMembers] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  // Modal quản lý / thêm thành viên nhóm đang mở
  const [showGroupMembersModal, setShowGroupMembersModal] = useState(false);
  const [selectedAddMembers, setSelectedAddMembers] = useState<string[]>([]);
  const [updatingGroup, setUpdatingGroup] = useState(false);

  const { confirm, toast } = useUi();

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

  // Tự chuyển sang chi tiết phòng chat trên mobile khi được mở từ thông báo / thanh bên
  useEffect(() => {
    if (
      activeChatRoom.startsWith("dm:") ||
      activeChatRoom.startsWith("group:")
    ) {
      setMobileShowDetail(true);
    }
  }, [activeChatRoom]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
    // Đánh dấu đã đọc khi đang xem chi tiết phòng chat
    const isDesktop =
      typeof window !== "undefined" && window.innerWidth >= 768;
    const isVisible =
      typeof document === "undefined" || document.visibilityState !== "hidden";
    if (activeChatRoom && (isDesktop || mobileShowDetail) && isVisible) {
      markRoomRead(activeChatRoom);
    }
  }, [roomMessages.length, activeChatRoom, mobileShowDetail, markRoomRead]);

  const activeGroup = useMemo(() => {
    if (!activeChatRoom.startsWith("group:")) return null;
    const gid = activeChatRoom.replace("group:", "");
    return groups.find((g) => g.id === gid) || null;
  }, [activeChatRoom, groups]);

  const activeRoomMeta = useMemo(() => {
    if (activeChatRoom.startsWith("channel:")) {
      const slug = activeChatRoom.replace("channel:", "");
      const ch = channels.find((c) => c.slug === slug);
      return {
        kind: "channel" as const,
        title: `# ${ch?.name || slug}`,
        subtitle: ch?.description || "Kênh chung An Viet Media",
        avatar: "/logo-mark.png",
        targetUserId: null as string | null,
      };
    }
    if (activeChatRoom.startsWith("group:")) {
      return {
        kind: "group" as const,
        title: activeGroup?.name || "Nhóm riêng",
        subtitle: `${activeGroup?.memberIds.length || 0} thành viên`,
        avatar: "/logo-mark.png",
        targetUserId: null as string | null,
      };
    }
    const ids = activeChatRoom.replace("dm:", "").split(":");
    const otherId = ids.find((id) => id !== currentUser?.id) || ids[0];
    const target = userMap.get(otherId);
    const hideTargetStatus =
      target?.role === "admin" && currentUser?.role !== "admin";
    return {
      kind: "dm" as const,
      title: target?.fullName || "Đồng nghiệp",
      subtitle: target
        ? hideTargetStatus
          ? target.jobTitle
          : `${target.jobTitle} • ${
              target.isOnline ? "Đang trực tuyến" : "Ngoại tuyến"
            }`
        : "Tin nhắn trực tiếp",
      avatar: target?.avatarUrl || "/logo-mark.png",
      targetUserId: target?.id || null,
    };
  }, [activeChatRoom, activeGroup, channels, currentUser, userMap]);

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

  function togglePick(list: string[], id: string, setter: (v: string[]) => void) {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!newGroupName.trim()) {
      toast("Vui lòng nhập tên nhóm chat.", "error");
      return;
    }
    if (selectedNewMembers.length === 0) {
      toast("Vui lòng chọn ít nhất 1 thành viên vào nhóm.", "error");
      return;
    }
    setCreatingGroup(true);
    try {
      const created = await createPrivateGroup(
        newGroupName.trim(),
        selectedNewMembers
      );
      setShowCreateGroup(false);
      setNewGroupName("");
      setSelectedNewMembers([]);
      handleSelectRoom(`group:${created.id}`);
      toast(`Đã tạo nhóm "${created.name}"!`, "success");
    } catch (err) {
      toast(errorMessage(err, "Không thể tạo nhóm chat."), "error");
    } finally {
      setCreatingGroup(false);
    }
  }

  async function handleAddMembersToGroup() {
    if (!activeGroup || selectedAddMembers.length === 0) return;
    setUpdatingGroup(true);
    try {
      await addGroupMembers(activeGroup.id, selectedAddMembers);
      setSelectedAddMembers([]);
      toast("Đã thêm thành viên vào nhóm!", "success");
    } catch (err) {
      toast(errorMessage(err, "Không thể thêm thành viên."), "error");
    } finally {
      setUpdatingGroup(false);
    }
  }

  async function handleLeaveGroup() {
    if (!activeGroup) return;
    const ok = await confirm({
      title: `Rời nhóm "${activeGroup.name}"?`,
      message: "Bạn sẽ không còn nhận tin nhắn trong nhóm chat riêng này.",
      confirmText: "Rời nhóm",
      tone: "danger",
    });
    if (!ok) return;
    setUpdatingGroup(true);
    try {
      await leaveOrRemoveGroupMember(activeGroup.id);
      setShowGroupMembersModal(false);
      setActiveChatRoom("channel:chung");
      setMobileShowDetail(false);
      toast("Đã rời khỏi nhóm chat.", "info");
    } catch (err) {
      toast(errorMessage(err, "Không thể rời nhóm."), "error");
    } finally {
      setUpdatingGroup(false);
    }
  }

  const usersNotInActiveGroup = useMemo(() => {
    if (!activeGroup) return [];
    const set = new Set(activeGroup.memberIds);
    return users.filter((u) => !set.has(u.id));
  }, [activeGroup, users]);

  return (
    <div className="bg-white rounded-2xl border border-[#DFF0F1] shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100dvh-148px)] md:h-[calc(100vh-120px)] min-h-[480px]">
      {/* Danh sách phòng chat (Mobile: chỉ hiện khi chưa vào chi tiết) */}
      <div
        className={`${
          mobileShowDetail ? "hidden md:flex" : "flex"
        } md:col-span-4 h-full min-h-0 md:border-r border-[#DFF0F1] flex-col bg-[#F9FDFD] overflow-y-auto`}
      >
        <div className="p-4 border-b border-[#DFF0F1] flex items-center justify-between gap-2 shrink-0 sticky top-0 bg-[#F9FDFD] z-10">
          <h2 className="font-extrabold text-base text-[#102848] flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#4DC0C4]" />
            <span>Trò chuyện</span>
            {totalUnreadMessages > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold shadow-xs">
                {totalUnreadMessages > 99 ? "99+" : totalUnreadMessages} mới
              </span>
            )}
          </h2>
          <div className="flex items-center gap-1.5">
            {totalUnreadMessages > 0 && (
              <button
                type="button"
                onClick={markAllRoomsRead}
                title="Đánh dấu đã xem toàn bộ tin nhắn"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl bg-white hover:bg-[#E6F7F8] border border-[#DFF0F1] text-[#0E7490] text-[10px] font-extrabold transition cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Đọc hết</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setNewGroupName("");
                setSelectedNewMembers([]);
                setShowCreateGroup(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#E6F7F8] hover:bg-[#4DC0C4] text-[#102848] hover:text-white text-[11px] font-bold transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tạo nhóm
            </button>
          </div>
        </div>

        {/* Kênh chung */}
        <div className="p-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#102848]/45 px-2 mb-1.5">
            Kênh chung
          </div>
          <div className="space-y-1">
            {channels.map((ch) => {
              const roomKey = `channel:${ch.slug}`;
              const active = activeChatRoom === roomKey;
              const unread = unreadByRoom[roomKey] || 0;
              const lastMsg = [...messages]
                .reverse()
                .find((m) => m.roomKey === roomKey);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleSelectRoom(roomKey)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition cursor-pointer ${
                    active
                      ? "bg-[#4DC0C4] text-white shadow-sm"
                      : unread > 0
                      ? "bg-[#E2F6F7] ring-1 ring-[#4DC0C4]/70 text-[#102848] shadow-2xs"
                      : "hover:bg-[#E6F7F8]/70 text-[#102848]"
                  }`}
                >
                  <Hash
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-white" : "text-[#4DC0C4]"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs truncate ${
                        unread > 0 && !active ? "font-extrabold" : "font-bold"
                      }`}
                    >
                      {ch.name}
                    </div>
                    {lastMsg && (
                      <div
                        className={`text-[11px] truncate ${
                          active
                            ? "text-white/85"
                            : unread > 0
                            ? "font-bold text-[#0E7490]"
                            : "text-[#102848]/55"
                        }`}
                      >
                        {lastMsg.content || "📷 Đã gửi một ảnh"}
                      </div>
                    )}
                  </div>
                  {unread > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 shadow-xs">
                      {unread > 99 ? "99+" : unread}
                    </span>
                  )}
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 md:hidden ${
                      active ? "text-white/80" : "text-[#102848]/35"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Nhóm chat riêng do người dùng tạo */}
        <div className="p-3 pt-1">
          <div className="flex items-center justify-between px-2 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#102848]/45">
              Nhóm riêng ({groups.length})
            </span>
          </div>
          {groups.length === 0 ? (
            <button
              type="button"
              onClick={() => setShowCreateGroup(true)}
              className="w-full px-3 py-2.5 rounded-xl border border-dashed border-[#CBE5E7] text-xs font-semibold text-[#102848]/60 hover:border-[#4DC0C4] hover:text-[#102848] transition cursor-pointer"
            >
              + Tạo nhóm chat riêng đầu tiên
            </button>
          ) : (
            <div className="space-y-1">
              {groups.map((grp) => {
                const roomKey = `group:${grp.id}`;
                const active = activeChatRoom === roomKey;
                const unread = unreadByRoom[roomKey] || 0;
                const lastMsg = [...messages]
                  .reverse()
                  .find((m) => m.roomKey === roomKey);
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => handleSelectRoom(roomKey)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left transition cursor-pointer ${
                      active
                        ? "bg-[#102848] text-white shadow-sm"
                        : unread > 0
                        ? "bg-[#E2F6F7] ring-1 ring-[#4DC0C4]/70 text-[#102848] shadow-2xs"
                        : "hover:bg-[#E6F7F8]/70 text-[#102848]"
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        active
                          ? "bg-white/15 text-[#4DC0C4]"
                          : unread > 0
                          ? "bg-[#4DC0C4] text-white"
                          : "bg-[#E6F7F8] text-[#36A6AA]"
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-xs truncate ${
                          unread > 0 && !active ? "font-extrabold" : "font-bold"
                        }`}
                      >
                        {grp.name}
                      </div>
                      <div
                        className={`text-[11px] truncate ${
                          active
                            ? "text-white/75"
                            : unread > 0
                            ? "font-bold text-[#0E7490]"
                            : "text-[#102848]/50"
                        }`}
                      >
                        {lastMsg
                          ? lastMsg.content || "📷 Đã gửi một ảnh"
                          : `${grp.memberIds.length} thành viên`}
                      </div>
                    </div>
                    {unread > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 shadow-xs">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 md:hidden ${
                        active ? "text-white/75" : "text-[#102848]/35"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Tin nhắn trực tiếp */}
        <div className="p-3 pt-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#102848]/45 px-2 mb-1.5">
            Tin nhắn trực tiếp
          </div>
          <div className="space-y-1">
            {otherUsers.map((u) => {
              const roomKey = makeDmRoomKey(currentUser?.id || "", u.id);
              const active = activeChatRoom === roomKey;
              const unread = unreadByRoom[roomKey] || 0;
              const lastMsg = [...messages]
                .reverse()
                .find((m) => m.roomKey === roomKey);
              const showOnlineDot =
                u.isOnline &&
                (u.role !== "admin" || currentUser?.role === "admin");
              const peerReadAt = roomReads[roomKey]?.[u.id] || "";
              const lastIsMine = lastMsg?.senderId === currentUser?.id;
              const lastSeenByPeer = Boolean(
                lastMsg && lastIsMine && peerReadAt && peerReadAt >= lastMsg.createdAt
              );

              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handleSelectRoom(roomKey)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2.5 rounded-xl text-left transition cursor-pointer ${
                    active
                      ? "bg-[#102848] text-white shadow-sm"
                      : unread > 0
                      ? "bg-[#E2F6F7] ring-1 ring-[#4DC0C4]/70 text-[#102848] shadow-2xs"
                      : "hover:bg-[#E6F7F8]/70 text-[#102848]"
                  }`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={u.avatarUrl}
                      alt={u.fullName}
                      className={`w-9 h-9 rounded-full object-cover ${
                        unread > 0 && !active ? "ring-2 ring-[#4DC0C4]" : ""
                      }`}
                    />
                    {showOnlineDot && (
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs truncate ${
                        unread > 0 && !active ? "font-extrabold" : "font-bold"
                      }`}
                    >
                      {u.fullName}
                    </div>
                    <div
                      className={`text-[11px] truncate flex items-center gap-1 ${
                        active
                          ? "text-white/80"
                          : unread > 0
                          ? "font-bold text-[#0E7490]"
                          : "text-[#102848]/55"
                      }`}
                    >
                      <span className="truncate">
                        {lastMsg
                          ? `${lastIsMine ? "Bạn: " : ""}${
                              lastMsg.content || "📷 Đã gửi một ảnh"
                            }`
                          : u.jobTitle}
                      </span>
                    </div>
                  </div>
                  {unread > 0 ? (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0 shadow-xs">
                      {unread > 99 ? "99+" : unread}
                    </span>
                  ) : lastMsg && lastIsMine ? (
                    <span
                      title={
                        lastSeenByPeer
                          ? `${u.fullName} đã xem`
                          : `${u.fullName} chưa xem`
                      }
                      className={`shrink-0 inline-flex items-center gap-0.5 text-[10px] font-bold ${
                        active
                          ? lastSeenByPeer
                            ? "text-[#8AF3F7]"
                            : "text-white/60"
                          : lastSeenByPeer
                          ? "text-[#0E7490]"
                          : "text-[#102848]/40"
                      }`}
                    >
                      {lastSeenByPeer ? (
                        <>
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span className="hidden xl:inline">Đã xem</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3 h-3" />
                          <span className="hidden xl:inline">Chưa xem</span>
                        </>
                      )}
                    </span>
                  ) : null}
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 md:hidden ${
                      active ? "text-white/75" : "text-[#102848]/35"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Khung hội thoại chính (Mobile: chỉ hiện khi bấm vào một cuộc trò chuyện) */}
      <div
        className={`${
          mobileShowDetail ? "flex" : "hidden md:flex"
        } md:col-span-8 flex-col h-full min-h-0`}
      >
        {/* Header phòng chat */}
        <div className="px-3.5 sm:px-5 py-3 border-b border-[#DFF0F1] flex items-center justify-between gap-2.5 bg-white shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileShowDetail(false)}
              className="md:hidden w-9 h-9 -ml-1 rounded-xl hover:bg-[#F0F7F8] active:bg-[#E6F7F8] flex items-center justify-center text-[#102848] shrink-0 cursor-pointer"
              title="Quay lại danh sách"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            {activeRoomMeta.kind === "group" ? (
              <div className="w-10 h-10 rounded-xl bg-[#E6F7F8] text-[#36A6AA] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
            ) : (
              <button
                type="button"
                disabled={!activeRoomMeta.targetUserId}
                onClick={() =>
                  activeRoomMeta.targetUserId &&
                  openUserProfile(activeRoomMeta.targetUserId)
                }
                className={
                  activeRoomMeta.targetUserId ? "cursor-pointer shrink-0" : "shrink-0"
                }
              >
                <img
                  src={activeRoomMeta.avatar}
                  alt={activeRoomMeta.title}
                  className={
                    activeRoomMeta.kind === "channel"
                      ? "w-10 h-10 object-contain"
                      : "w-10 h-10 rounded-full object-cover ring-2 ring-[#E6F7F8]"
                  }
                />
              </button>
            )}
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm text-[#102848] truncate">
                {activeRoomMeta.title}
              </h3>
              <p className="text-xs text-[#102848]/55 truncate">
                {activeRoomMeta.subtitle}
              </p>
            </div>
          </div>

          {activeGroup && (
            <button
              type="button"
              onClick={() => {
                setSelectedAddMembers([]);
                setShowGroupMembersModal(true);
              }}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4FAFA] hover:bg-[#E6F7F8] border border-[#DFF0F1] text-xs font-bold text-[#102848] transition cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#4DC0C4]" />
              Thành viên ({activeGroup.memberIds.length})
            </button>
          )}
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
            </div>
          ) : (
            roomMessages.map((msg, idx) => {
              const isMine = msg.senderId === currentUser?.id;
              const sender = userMap.get(msg.senderId);
              const isLastInRoom = idx === roomMessages.length - 1;

              // Tính danh sách người đã xem tin nhắn này (ngoài người gửi)
              const activeReads = roomReads[activeChatRoom] || {};
              const readerIds = Object.entries(activeReads)
                .filter(
                  ([uid, readAt]) =>
                    uid !== msg.senderId && Boolean(readAt && readAt >= msg.createdAt)
                )
                .map(([uid]) => uid);

              const seenByOthers = readerIds.length > 0;
              const seenByMe =
                !isMine &&
                Boolean(
                  currentUser?.id &&
                    activeReads[currentUser.id] &&
                    activeReads[currentUser.id] >= msg.createdAt
                );
              const readerNames = readerIds
                .map((uid) => userMap.get(uid)?.fullName || "Thành viên")
                .join(", ");

              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2.5 ${
                    isMine ? "flex-row-reverse" : ""
                  }`}
                >
                  {!isMine && (
                    <button
                      type="button"
                      onClick={() => openUserProfile(msg.senderId)}
                      className="shrink-0 cursor-pointer"
                    >
                      <img
                        src={sender?.avatarUrl || "/logo-mark.png"}
                        alt={sender?.fullName || "User"}
                        className="w-8 h-8 rounded-full object-cover"
                      />
                    </button>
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
                    <div className="flex items-center gap-1.5 mt-1 px-1 text-[10px]">
                      <span className="text-[#102848]/45">
                        {formatChatTime(msg.createdAt)}
                      </span>

                      {isMine ? (
                        seenByOthers ? (
                          <span
                            title={`Đã xem bởi: ${readerNames}`}
                            className="inline-flex items-center gap-1 font-bold text-[#0E7490]"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            <span>
                              {activeRoomMeta.kind === "dm"
                                ? "Đã xem"
                                : `Đã xem (${readerIds.length})`}
                            </span>
                            {isLastInRoom && (
                              <span className="inline-flex -space-x-1 ml-0.5">
                                {readerIds.slice(0, 3).map((uid) => {
                                  const ru = userMap.get(uid);
                                  if (!ru) return null;
                                  return (
                                    <img
                                      key={uid}
                                      src={ru.avatarUrl}
                                      alt={ru.fullName}
                                      className="w-3.5 h-3.5 rounded-full object-cover ring-1 ring-white"
                                    />
                                  );
                                })}
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-[#102848]/45">
                            <Check className="w-3 h-3" />
                            <span>Chưa xem</span>
                          </span>
                        )
                      ) : seenByMe ? (
                        <span className="inline-flex items-center gap-0.5 font-semibold text-[#0E7490]/75">
                          <CheckCheck className="w-3 h-3" />
                          <span>Đã xem</span>
                        </span>
                      ) : null}
                    </div>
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

      {/* Modal Tạo nhóm chat riêng */}
      {showCreateGroup && (
        <div
          className="fixed inset-0 z-50 bg-[#102848]/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowCreateGroup(false)}
        >
          <form
            onSubmit={handleCreateGroup}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#DFF0F1] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#102848]">
                Tạo nhóm chat riêng
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateGroup(false)}
                className="p-1.5 rounded-xl hover:bg-[#F4FAFA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Tên nhóm *
              </label>
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Nhập tên nhóm..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFF0F1] text-sm focus:outline-none focus:border-[#4DC0C4]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Thêm thành viên ({selectedNewMembers.length} đã chọn)
              </label>
              <div className="max-h-56 overflow-y-auto space-y-1.5 border border-[#DFF0F1] rounded-2xl p-2 bg-[#F9FDFD]">
                {otherUsers.length === 0 ? (
                  <p className="text-xs text-[#102848]/55 text-center py-4">
                    Chưa có thành viên khác.
                  </p>
                ) : (
                  otherUsers.map((u) => {
                    const checked = selectedNewMembers.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() =>
                          togglePick(
                            selectedNewMembers,
                            u.id,
                            setSelectedNewMembers
                          )
                        }
                        className={`w-full flex items-center gap-2.5 p-2 rounded-xl text-left transition cursor-pointer ${
                          checked
                            ? "bg-[#E6F7F8] ring-1 ring-[#4DC0C4]"
                            : "hover:bg-white"
                        }`}
                      >
                        <img
                          src={u.avatarUrl}
                          alt={u.fullName}
                          className="w-8 h-8 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[#102848] truncate">
                            {u.fullName}
                          </div>
                          <div className="text-[11px] text-[#102848]/55 truncate">
                            {u.jobTitle}
                          </div>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                            checked
                              ? "bg-[#4DC0C4] border-[#4DC0C4] text-white"
                              : "border-[#CBE5E7] bg-white"
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCreateGroup(false)}
                className="px-4 py-2 rounded-xl border border-[#DFF0F1] text-xs font-semibold text-[#102848] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={creatingGroup}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Users className="w-3.5 h-3.5" />
                {creatingGroup ? "Đang tạo..." : "Tạo nhóm"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Xem & Thêm thành viên nhóm đang mở */}
      {showGroupMembersModal && activeGroup && (
        <div
          className="fixed inset-0 z-50 bg-[#102848]/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowGroupMembersModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#DFF0F1] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#102848] truncate">
                {activeGroup.name}
              </h3>
              <button
                type="button"
                onClick={() => setShowGroupMembersModal(false)}
                className="p-1.5 rounded-xl hover:bg-[#F4FAFA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thành viên hiện tại */}
            <div>
              <div className="text-xs font-bold text-[#102848]/60 mb-2">
                Thành viên trong nhóm ({activeGroup.memberIds.length})
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1.5">
                {activeGroup.memberIds.map((uid) => {
                  const member = userMap.get(uid);
                  if (!member) return null;
                  return (
                    <div
                      key={uid}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#F4FAFA]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={member.avatarUrl}
                          alt={member.fullName}
                          className="w-8 h-8 rounded-full object-cover"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#102848] truncate">
                            {member.fullName}
                          </div>
                          <div className="text-[10px] text-[#102848]/55 truncate">
                            {member.jobTitle}
                          </div>
                        </div>
                      </div>
                      {activeGroup.createdBy === currentUser?.id &&
                        uid !== currentUser.id && (
                          <button
                            type="button"
                            onClick={() =>
                              leaveOrRemoveGroupMember(activeGroup.id, uid)
                            }
                            className="text-[11px] font-semibold text-red-500 hover:underline cursor-pointer"
                          >
                            Xóa
                          </button>
                        )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Thêm thành viên mới */}
            {usersNotInActiveGroup.length > 0 && (
              <div className="pt-3 border-t border-[#EFF8F8] space-y-2">
                <div className="text-xs font-bold text-[#102848]/70">
                  Thêm thành viên vào nhóm
                </div>
                <div className="max-h-36 overflow-y-auto space-y-1 border border-[#DFF0F1] rounded-xl p-2 bg-[#F9FDFD]">
                  {usersNotInActiveGroup.map((u) => {
                    const checked = selectedAddMembers.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() =>
                          togglePick(
                            selectedAddMembers,
                            u.id,
                            setSelectedAddMembers
                          )
                        }
                        className={`w-full flex items-center gap-2.5 p-1.5 rounded-lg text-left cursor-pointer ${
                          checked ? "bg-[#E6F7F8]" : "hover:bg-white"
                        }`}
                      >
                        <img
                          src={u.avatarUrl}
                          alt={u.fullName}
                          className="w-7 h-7 rounded-full object-cover"
                        />
                        <span className="text-xs font-bold text-[#102848] flex-1 truncate">
                          {u.fullName}
                        </span>
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border ${
                            checked
                              ? "bg-[#4DC0C4] border-[#4DC0C4] text-white"
                              : "border-[#CBE5E7] bg-white"
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={updatingGroup || selectedAddMembers.length === 0}
                  onClick={handleAddMembersToGroup}
                  className="w-full py-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  Thêm ({selectedAddMembers.length}) thành viên
                </button>
              </div>
            )}

            <div className="pt-3 border-t border-[#EFF8F8] flex justify-between items-center">
              <button
                type="button"
                disabled={updatingGroup}
                onClick={handleLeaveGroup}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600 hover:underline cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Rời khỏi nhóm
              </button>
              <button
                type="button"
                onClick={() => setShowGroupMembersModal(false)}
                className="px-4 py-1.5 rounded-xl bg-[#F4FAFA] text-xs font-bold text-[#102848] cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
