"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { formatRelativeTime, getSortedBirthdays } from "@/lib/birthdays";
import { makeDmRoomKey, NavTab } from "@/types";
import { AuthScreen } from "@/components/AuthScreen";
import { FeedView } from "@/components/FeedView";
import { GalleryView } from "@/components/GalleryView";
import { ChatView } from "@/components/ChatView";
import { BirthdaysView } from "@/components/BirthdaysView";
import { MembersView } from "@/components/MembersView";
import { ProfileView } from "@/components/ProfileView";
import { AdminView } from "@/components/AdminView";
import { MiniChatPopup } from "@/components/MiniChatPopup";
import { ProfileSettingsModal } from "@/components/ProfileSettingsModal";
import {
  Bell,
  Cake,
  ChevronDown,
  Hash,
  Home,
  Images,
  KeyRound,
  LogOut,
  MessageCircle,
  Pin,
  Search,
  Shield,
  User,
  UserCog,
  Users,
} from "lucide-react";

const BASE_NAV_ITEMS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "feed", label: "Bảng tin", icon: Home },
  { id: "gallery", label: "Thư viện ảnh", icon: Images },
  { id: "chat", label: "Trò chuyện", icon: MessageCircle },
  { id: "birthdays", label: "Sinh nhật", icon: Cake },
  { id: "members", label: "Thành viên", icon: Users },
];

export function AppShell() {
  const {
    isReady,
    currentUser,
    users,
    channels,
    posts,
    notifications,
    activeTab,
    setActiveTab,
    setActiveChatRoom,
    setMiniChatRoom,
    setSelectedBirthdayUserId,
    openUserProfile,
    searchQuery,
    setSearchQuery,
    markAllNotificationsRead,
    markNotificationRead,
    logout,
  } = useApp();

  const navItems = useMemo(() => {
    if (currentUser?.role === "admin") {
      return [
        ...BASE_NAV_ITEMS,
        { id: "admin" as NavTab, label: "Quản trị Admin", icon: Shield },
      ];
    }
    return BASE_NAV_ITEMS;
  }, [currentUser?.role]);

  const [showNotifs, setShowNotifs] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [settingsModal, setSettingsModal] = useState<{
    open: boolean;
    section: "profile" | "password";
  }>({ open: false, section: "profile" });
  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const hoverCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(e.target as Node)
      ) {
        setShowAccountMenu(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowAccountMenu(false);
        setShowNotifs(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEsc);
      if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current);
    };
  }, []);

  function openAccountMenuHover() {
    if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current);
    setShowNotifs(false);
    setShowAccountMenu(true);
  }

  function scheduleCloseAccountMenu() {
    if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current);
    hoverCloseTimer.current = setTimeout(() => {
      setShowAccountMenu(false);
    }, 180);
  }

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const upcomingBirthdays = useMemo(
    () =>
      getSortedBirthdays(
        users.filter((u) => !u.hideBirthYear && Boolean(u.birthday))
      ).slice(0, 4),
    [users]
  );

  const myBirthdaySoon = useMemo(() => {
    if (!currentUser) return false;
    const list = getSortedBirthdays([currentUser]);
    return Boolean(list[0] && list[0].daysUntil <= 1);
  }, [currentUser]);

  const pinnedPosts = useMemo(
    () => posts.filter((p) => p.isPinned).slice(0, 3),
    [posts]
  );

  // Người dùng thường không xem được trạng thái hoạt động của Admin
  const onlineTeammates = useMemo(
    () =>
      users.filter(
        (u) =>
          u.id !== currentUser?.id &&
          u.isOnline &&
          (u.role !== "admin" || currentUser?.role === "admin")
      ),
    [users, currentUser]
  );

  if (!isReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F4FAFA] gap-3">
        <img
          src="/logo-mark.png"
          alt="An Viet Media"
          className="w-16 h-16 object-contain animate-float-slow"
        />
        <p className="text-sm font-bold text-[#102848]">
          Đang tải An Viet Media Hub...
        </p>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthScreen />;
  }

  const showRightSidebar = activeTab === "feed" || activeTab === "members";

  return (
    <div className="min-h-screen flex flex-col bg-[#F4FAFA] text-[#102848]">
      {/* ================= TOP BAR CỐ ĐỊNH ================= */}
      <header className="sticky top-0 z-30 h-16 bg-white/92 backdrop-blur-md border-b border-[#DFF0F1]">
        <div className="max-w-[1440px] mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-3">
          {/* Logo thương hiệu */}
          <button
            type="button"
            onClick={() => setActiveTab("feed")}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer group"
          >
            <img
              src="/logo-mark.png"
              alt="An Viet Media"
              className="w-10 h-10 object-contain group-hover:scale-105 transition"
            />
            <div className="text-left hidden sm:block">
              <div className="text-sm font-extrabold tracking-tight text-[#102848] leading-none">
                AN VIET <span className="text-[#4DC0C4]">MEDIA</span>
              </div>
              <div className="text-[10px] font-semibold text-[#102848]/50 mt-0.5">
                Mạng xã hội nội bộ
              </div>
            </div>
          </button>

          {/* Thanh tìm kiếm nhanh */}
          <div className="flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-[#4DC0C4] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm bài viết, ảnh hậu trường, thành viên..."
              className="w-full pl-10 pr-4 py-2 rounded-full bg-[#F4FAFA] border border-[#DFF0F1] text-xs sm:text-sm focus:outline-none focus:border-[#4DC0C4] focus:bg-white transition"
            />
          </div>

          {/* Tiện ích bên phải: Thông báo + Tài khoản */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Chuông thông báo */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotifs((v) => !v)}
                className="relative p-2.5 rounded-xl bg-[#F4FAFA] hover:bg-[#E6F7F8] text-[#102848] transition cursor-pointer"
                title="Thông báo"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shadow">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-[#DFF0F1] overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-[#DFF0F1] flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#102848]">
                      Thông báo nội bộ
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-semibold text-[#4DC0C4] hover:underline cursor-pointer"
                    >
                      Đánh dấu đã đọc
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#EFF8F8]">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-[#102848]/55">
                        Chưa có thông báo mới.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            if (n.targetUserId) {
                              setSelectedBirthdayUserId(n.targetUserId);
                            }
                            if (n.targetTab) {
                              setActiveTab(n.targetTab);
                            }
                            setShowNotifs(false);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-[#F4FAFA] transition cursor-pointer ${
                            !n.isRead ? "bg-[#E6F7F8]/45" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-[#102848]">
                              {n.title}
                            </span>
                            {!n.isRead && (
                              <span className="w-2 h-2 rounded-full bg-[#4DC0C4] shrink-0 mt-1" />
                            )}
                          </div>
                          <p className="text-[11px] text-[#102848]/70 mt-0.5 line-clamp-2">
                            {n.body}
                          </p>
                          <span className="text-[10px] text-[#102848]/45 mt-1 block">
                            {formatRelativeTime(n.createdAt)}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Avatar Dropdown kiểu Facebook (Hover & Click cho mọi role) */}
            <div
              ref={accountMenuRef}
              className="relative pl-1"
              onMouseEnter={openAccountMenuHover}
              onMouseLeave={scheduleCloseAccountMenu}
            >
              <button
                type="button"
                onClick={() => {
                  setShowNotifs(false);
                  setShowAccountMenu((v) => !v);
                }}
                aria-expanded={showAccountMenu}
                className="flex items-center gap-2 hover:bg-[#F4FAFA] rounded-full sm:rounded-2xl p-1 sm:pr-2.5 transition cursor-pointer"
              >
                <div className="relative shrink-0">
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.fullName}
                    className="w-9 h-9 rounded-full object-cover ring-2 ring-[#4DC0C4]/55"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#E6F7F8] border border-white flex items-center justify-center text-[#102848] shadow-xs">
                    <ChevronDown
                      className={`w-2.5 h-2.5 transition-transform ${
                        showAccountMenu ? "rotate-180" : ""
                      }`}
                    />
                  </span>
                </div>
                <div className="hidden md:block text-left">
                  <div className="text-xs font-bold text-[#102848] leading-tight">
                    {currentUser.fullName}
                  </div>
                  <div className="text-[10px] text-[#102848]/55">
                    {currentUser.jobTitle}
                  </div>
                </div>
              </button>

              {showAccountMenu && (
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-2xl border border-[#DFF0F1] p-2 z-50">
                  {/* Thẻ thông tin cá nhân đầu dropdown -> mở Trang cá nhân */}
                  <button
                    type="button"
                    onClick={() => {
                      setShowAccountMenu(false);
                      openUserProfile(currentUser.id);
                    }}
                    className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-[#F4FAFA] hover:bg-[#E6F7F8] transition text-left cursor-pointer"
                  >
                    <img
                      src={currentUser.avatarUrl}
                      alt={currentUser.fullName}
                      className="w-11 h-11 rounded-full object-cover ring-2 ring-white shadow-xs shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-extrabold text-[#102848] truncate">
                          {currentUser.fullName}
                        </span>
                        {currentUser.role === "admin" && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#102848] text-white shrink-0">
                            Admin
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-semibold text-[#36A6AA] truncate">
                        {currentUser.jobTitle}
                      </div>
                      <div className="text-[10px] text-[#102848]/50 truncate">
                        Xem trang cá nhân
                      </div>
                    </div>
                  </button>

                  {/* Các mục hành động theo role */}
                  <div className="mt-2 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAccountMenu(false);
                        openUserProfile(currentUser.id);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-[#102848] hover:bg-[#F4FAFA] transition cursor-pointer"
                    >
                      <span className="w-8 h-8 rounded-full bg-[#E6F7F8] text-[#102848] flex items-center justify-center shrink-0">
                        <User className="w-4 h-4 text-[#36A6AA]" />
                      </span>
                      <span>Trang cá nhân</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowAccountMenu(false);
                        setSettingsModal({ open: true, section: "profile" });
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-[#102848] hover:bg-[#F4FAFA] transition cursor-pointer"
                    >
                      <span className="w-8 h-8 rounded-full bg-[#E6F7F8] text-[#102848] flex items-center justify-center shrink-0">
                        <UserCog className="w-4 h-4 text-[#36A6AA]" />
                      </span>
                      <span>Cài đặt tài khoản & Hồ sơ</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowAccountMenu(false);
                        setSettingsModal({ open: true, section: "password" });
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-[#102848] hover:bg-[#F4FAFA] transition cursor-pointer"
                    >
                      <span className="w-8 h-8 rounded-full bg-[#E6F7F8] text-[#102848] flex items-center justify-center shrink-0">
                        <KeyRound className="w-4 h-4 text-[#36A6AA]" />
                      </span>
                      <span>Đổi mật khẩu & Bảo mật</span>
                    </button>

                    {myBirthdaySoon && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountMenu(false);
                          setSelectedBirthdayUserId(currentUser.id);
                          setActiveTab("birthdays");
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-[#102848] hover:bg-[#F4FAFA] transition cursor-pointer"
                      >
                        <span className="w-8 h-8 rounded-full bg-[#FFF8DB] text-[#9A7400] flex items-center justify-center shrink-0">
                          <Cake className="w-4 h-4" />
                        </span>
                        <span>Sinh nhật & Video của tôi</span>
                      </button>
                    )}

                    {currentUser.role === "admin" && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountMenu(false);
                          setActiveTab("admin");
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-[#102848] hover:bg-[#F4FAFA] transition cursor-pointer"
                      >
                        <span className="w-8 h-8 rounded-full bg-[#102848] text-white flex items-center justify-center shrink-0">
                          <Shield className="w-4 h-4 text-[#4DC0C4]" />
                        </span>
                        <span>Quản trị hệ thống</span>
                      </button>
                    )}
                  </div>

                  <div className="my-2 border-t border-[#EFF8F8]" />

                  <button
                    type="button"
                    onClick={() => {
                      setShowAccountMenu(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition cursor-pointer"
                  >
                    <span className="w-8 h-8 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                      <LogOut className="w-4 h-4" />
                    </span>
                    <span>Đăng xuất</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ================= BỐ CỤC 3 CỘT HIỆN ĐẠI ================= */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-5 pb-24 lg:pb-8 flex gap-6 items-start">
        {/* Cột Trái: Điều hướng & Kênh Chat nhanh (Desktop) */}
        <aside className="hidden lg:flex flex-col gap-4 w-60 shrink-0 sticky top-20">
          <nav className="bg-white rounded-2xl border border-[#DFF0F1] p-2.5 shadow-sm space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                    active
                      ? "bg-[#4DC0C4] text-white shadow-sm shadow-[#4DC0C4]/25"
                      : "text-[#102848]/80 hover:bg-[#F4FAFA] hover:text-[#102848]"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${
                      active ? "text-white" : "text-[#4DC0C4]"
                    }`}
                  />
                  <span>{item.label}</span>
                  {item.id === "birthdays" &&
                    upcomingBirthdays.some((b) => b.isToday) && (
                      <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-[#F4D03F] text-[#102848] font-extrabold">
                        Hôm nay
                      </span>
                    )}
                </button>
              );
            })}
          </nav>

          {/* Kênh chat nhanh */}
          <div className="bg-white rounded-2xl border border-[#DFF0F1] p-3.5 shadow-sm">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#102848]/50 px-1 mb-2">
              Kênh chat
            </div>
            <div className="space-y-1">
              {channels.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setActiveChatRoom(`channel:${ch.slug}`);
                    setActiveTab("chat");
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#102848]/80 hover:bg-[#E6F7F8] hover:text-[#102848] transition cursor-pointer"
                >
                  <Hash className="w-3.5 h-3.5 text-[#4DC0C4]" />
                  <span className="truncate">{ch.name}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Cột Giữa: Nội dung chính */}
        <main className="flex-1 min-w-0">
          {activeTab === "feed" && <FeedView />}
          {activeTab === "gallery" && <GalleryView />}
          {activeTab === "chat" && <ChatView />}
          {activeTab === "birthdays" && <BirthdaysView />}
          {activeTab === "members" && <MembersView />}
          {activeTab === "profile" && <ProfileView />}
          {activeTab === "admin" && <AdminView />}
        </main>

        {/* Cột Phải: Tiện ích nhanh (Sinh nhật sắp tới, Bài ghim, Online chat nhanh) */}
        {showRightSidebar && (
          <aside className="hidden xl:flex flex-col gap-4 w-76 shrink-0 sticky top-20">
            {/* Widget Sinh nhật sắp tới */}
            <div className="bg-white rounded-2xl border border-[#DFF0F1] p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#102848] flex items-center gap-1.5">
                  <Cake className="w-4 h-4 text-[#4DC0C4]" />
                  Sinh nhật sắp tới
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab("birthdays")}
                  className="text-[11px] font-bold text-[#4DC0C4] hover:underline cursor-pointer"
                >
                  Xem tất cả
                </button>
              </div>
              <div className="space-y-2.5">
                {upcomingBirthdays.map((b) => (
                  <button
                    key={b.user.id}
                    type="button"
                    onClick={() => {
                      setSelectedBirthdayUserId(b.user.id);
                      setActiveTab("birthdays");
                    }}
                    className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#F4FAFA] transition text-left cursor-pointer"
                  >
                    <img
                      src={b.user.avatarUrl}
                      alt={b.user.fullName}
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#102848] truncate">
                        {b.user.fullName}
                      </div>
                      <div className="text-[10px] text-[#102848]/55 truncate">
                        {b.user.jobTitle} • {b.formattedDate}
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${
                        b.isToday
                          ? "bg-[#F4D03F] text-[#102848]"
                          : "bg-[#E6F7F8] text-[#102848]"
                      }`}
                    >
                      {b.isToday ? "Hôm nay 🎉" : `${b.daysUntil} ngày`}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Widget Đang online */}
            <div className="bg-white rounded-2xl border border-[#DFF0F1] p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#102848]">
                  🟢 Đang online ({onlineTeammates.length})
                </h3>
              </div>
              <div className="space-y-2">
                {onlineTeammates.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() =>
                      setMiniChatRoom(makeDmRoomKey(currentUser.id, u.id))
                    }
                    className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#E6F7F8]/60 transition text-left cursor-pointer group"
                  >
                    <div className="relative shrink-0">
                      <img
                        src={u.avatarUrl}
                        alt={u.fullName}
                        className="w-8 h-8 rounded-full object-cover"
                      />
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#102848] truncate group-hover:text-[#36A6AA]">
                        {u.fullName}
                      </div>
                      <div className="text-[10px] text-[#102848]/55 truncate">
                        {u.jobTitle}
                      </div>
                    </div>
                    <MessageCircle className="w-4 h-4 text-[#4DC0C4] opacity-70 group-hover:opacity-100" />
                  </button>
                ))}
              </div>
            </div>

            {/* Widget Bài viết đã ghim */}
            {pinnedPosts.length > 0 && (
              <div className="bg-white rounded-2xl border border-[#DFF0F1] p-4 shadow-sm">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#102848] flex items-center gap-1.5 mb-3">
                  <Pin className="w-3.5 h-3.5 text-[#D4A000]" />
                  Thông báo đã ghim
                </h3>
                <div className="space-y-2.5">
                  {pinnedPosts.map((p) => (
                    <div
                      key={p.id}
                      className="p-2.5 rounded-xl bg-[#F8FDFD] border border-[#E6F3F4]"
                    >
                      {p.tag === "ThôngBáoCậpNhật" && (
                        <span className="text-[10px] font-bold text-[#0E7490] block">
                          📢 Thông báo cập nhật
                        </span>
                      )}
                      {p.tag === "ThôngBáoBảoTrì" && (
                        <span className="text-[10px] font-bold text-amber-600 block">
                          🛠️ Thông báo bảo trì
                        </span>
                      )}
                      <p className="text-xs text-[#102848]/85 line-clamp-2 mt-0.5 leading-relaxed">
                        {p.content}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* ================= MOBILE BOTTOM TAB BAR ================= */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-[#DFF0F1] px-2 py-1.5 flex items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-bold transition cursor-pointer ${
                active ? "text-[#4DC0C4]" : "text-[#102848]/60"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Khung Chat Mini Nổi góc dưới phải */}
      <MiniChatPopup />

      {/* Modal Cài đặt tài khoản toàn cục */}
      <ProfileSettingsModal
        open={settingsModal.open}
        initialSection={settingsModal.section}
        onClose={() => setSettingsModal((s) => ({ ...s, open: false }))}
      />
    </div>
  );
}
