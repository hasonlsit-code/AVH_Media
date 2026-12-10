"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { useMusic } from "@/context/MusicContext";
import { formatRelativeTime, getSortedBirthdays } from "@/lib/birthdays";
import { AppNotification, makeDmRoomKey, NavTab } from "@/types";
import { AuthScreen } from "@/components/AuthScreen";
import { FeedView } from "@/components/FeedView";
import { GalleryView } from "@/components/GalleryView";
import { ChatView } from "@/components/ChatView";
import { AiCompanionView } from "@/components/AiCompanionView";
import { DailyOracleView } from "@/components/DailyOracleView";
import { TarotView } from "@/components/TarotView";
import { FortuneTellerChatView } from "@/components/FortuneTellerChatView";
import { GamesView } from "@/components/GamesView";
import { BirthdaysView } from "@/components/BirthdaysView";
import { MembersView } from "@/components/MembersView";
import { ProfileView } from "@/components/ProfileView";
import { AdminView } from "@/components/AdminView";
import { MiniChatPopup } from "@/components/MiniChatPopup";
import { ProfileSettingsModal } from "@/components/ProfileSettingsModal";
import { QuickChatLauncher } from "@/components/QuickChatLauncher";
import { ContactAdminModal } from "@/components/ContactAdminModal";
import { MusicPlaylistWidget } from "@/components/MusicPlaylistWidget";
import { ChickenBotMascot } from "@/components/ChickenBotMascot";
import { MorningGreetingModal } from "@/components/MorningGreetingModal";
import {
  NoelFairyLightsGarland,
  NoelSantaHatBadge,
  NoelSnowCap,
  NoelSnowfallOverlay,
} from "@/components/NoelDecorations";
import {
  HanoiHeaderLivePill,
  HanoiHorizontalWeatherBar,
  HanoiWeatherWidget,
} from "@/components/HanoiWeatherWidget";
import {
  Bell,
  Cake,
  CheckCheck,
  ChevronDown,
  Compass,
  ExternalLink,
  Gamepad2,
  Gift,
  GraduationCap,
  Hash,
  Headphones,
  Heart,
  Home,
  KeyRound,
  LogOut,
  MessageCircle,
  Music2,
  Pause,
  Pin,
  Play,
  ScrollText,
  Search,
  Shield,
  SkipForward,
  Snowflake,
  Sparkles,
  User,
  UserCog,
  Users,
  WandSparkles,
  X,
} from "lucide-react";

interface NavItem {
  id: NavTab;
  label: string;
  mobileLabel?: string;
  hideOnMobileBar?: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

const BASE_NAV_ITEMS: NavItem[] = [
  { id: "feed", label: "Bảng tin", icon: Home },
  {
    id: "ai",
    label: "Trò chuyện với AI",
    mobileLabel: "Trợ lý AI",
    icon: Sparkles,
  },
  {
    id: "oracle",
    label: "Bói quẻ mỗi ngày",
    mobileLabel: "Bói quẻ",
    icon: Compass,
  },
  {
    id: "tarot",
    label: "Trải bài Tarot",
    mobileLabel: "Tarot",
    hideOnMobileBar: true,
    icon: WandSparkles,
  },
  {
    id: "seer",
    label: "Nói chuyện với Thầy Bói",
    mobileLabel: "Thầy Bói",
    hideOnMobileBar: true,
    icon: ScrollText,
  },
  { id: "games", label: "Trò chơi", mobileLabel: "Game", icon: Gamepad2 },
  { id: "birthdays", label: "Sinh nhật", icon: Cake },
  { id: "members", label: "Thành viên", icon: Users },
];

export function AppShell() {
  const {
    isReady,
    currentUser,
    users,
    channels,
    groups,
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
    unreadByRoom,
    totalUnreadMessages,
    markAllNotificationsRead,
    markNotificationRead,
    logout,
  } = useApp();

  const navItems = useMemo<NavItem[]>(() => {
    if (currentUser?.role === "admin") {
      return [
        ...BASE_NAV_ITEMS,
        { id: "admin" as NavTab, label: "Quản trị", icon: Shield },
      ];
    }
    return BASE_NAV_ITEMS;
  }, [currentUser?.role]);

  const {
    currentTrack,
    isPlaying: musicIsPlaying,
    togglePlay: toggleMusicPlay,
    nextTrack: nextMusicTrack,
  } = useMusic();

  const [showNotifs, setShowNotifs] = useState(false);
  const [openPanelNotifs, setOpenPanelNotifs] = useState<AppNotification[]>([]);
  const [contactAdminTab, setContactAdminTab] = useState<"new" | "history">(
    "new"
  );
  const [showMusicPopover, setShowMusicPopover] = useState(false);
  const [showWeatherPopover, setShowWeatherPopover] = useState(false);
  const [showMorningModal, setShowMorningModal] = useState(false);
  const [snowEnabled, setSnowEnabled] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("avm_noel_snow");
      if (saved === "0") setSnowEnabled(false);
    } catch {
      // Ignore
    }
  }, []);

  function toggleNoelSnow() {
    setSnowEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("avm_noel_snow", next ? "1" : "0");
      } catch {
        // Ignore
      }
      return next;
    });
  }
  const [showQuickChat, setShowQuickChat] = useState(false);
  const [showContactAdmin, setShowContactAdmin] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [settingsModal, setSettingsModal] = useState<{
    open: boolean;
    section: "profile" | "password";
  }>({ open: false, section: "profile" });

  const accountMenuRef = useRef<HTMLDivElement | null>(null);
  const musicPopoverRef = useRef<HTMLDivElement | null>(null);
  const weatherPopoverRef = useRef<HTMLDivElement | null>(null);
  const notifPopoverRef = useRef<HTMLDivElement | null>(null);
  const hoverCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Mỗi khi đóng hộp thông báo -> xóa sạch danh sách đã vừa mở xem để không bao giờ hiện lại nữa
  useEffect(() => {
    if (!showNotifs) {
      setOpenPanelNotifs([]);
    }
  }, [showNotifs]);

  // Nếu đang mở hộp thông báo mà có thông báo mới tinh vừa tới -> hiển thị vào hộp và đánh dấu đã xem luôn
  useEffect(() => {
    if (!showNotifs || notifications.length === 0) return;
    setOpenPanelNotifs((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      const incoming = notifications.filter((n) => !existingIds.has(n.id));
      return incoming.length > 0 ? [...incoming, ...prev] : prev;
    });
    void markAllNotificationsRead(notifications.map((n) => n.id));
  }, [showNotifs, notifications, markAllNotificationsRead]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(e.target as Node)
      ) {
        setShowAccountMenu(false);
      }
      if (
        musicPopoverRef.current &&
        !musicPopoverRef.current.contains(e.target as Node)
      ) {
        setShowMusicPopover(false);
      }
      if (
        weatherPopoverRef.current &&
        !weatherPopoverRef.current.contains(e.target as Node)
      ) {
        setShowWeatherPopover(false);
      }
      if (
        notifPopoverRef.current &&
        !notifPopoverRef.current.contains(e.target as Node)
      ) {
        setShowNotifs(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowAccountMenu(false);
        setShowMusicPopover(false);
        setShowWeatherPopover(false);
        setShowNotifs(false);
        setShowQuickChat(false);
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
          Đang tải An Viet Media...
        </p>
      </div>
    );
  }

  if (!currentUser) {
    return <AuthScreen />;
  }

  const showRightSidebar =
    activeTab === "feed" ||
    activeTab === "members" ||
    activeTab === "profile" ||
    activeTab === "birthdays" ||
    activeTab === "gallery";
  const isFeedOrProfile = activeTab === "feed" || activeTab === "profile";

  return (
    <div className="min-h-screen flex flex-col text-[#102848]">
      {/* Lớp Tuyết Rơi Đa Tầng Noel toàn trang + Thảm tuyết mềm dưới đáy màn hình */}
      <NoelSnowfallOverlay enabled={snowEnabled} />

      {/* ================= TOP BAR KÍNH MỜ HIỆN ĐẠI + DÂY ĐÈN MÀU NOEL ================= */}
      <header className="sticky top-0 z-30 h-15 glass-header relative">
        <NoelFairyLightsGarland />
        <div className="max-w-[1540px] mx-auto h-full px-3 sm:px-5 grid grid-cols-12 items-center gap-2">
          {/* Góc Trái: Logo đội mũ Ông Già Noel + Ô tìm kiếm tròn */}
          <div className="col-span-5 lg:col-span-3 flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab("feed")}
              className="relative shrink-0 cursor-pointer group flex items-center"
              title="An Viet Media • Mùa Giáng Sinh"
            >
              <img
                src="/logo-mark.png"
                alt="An Viet Media"
                className="w-10 h-10 object-contain group-hover:scale-108 transition-transform duration-200"
              />
              <NoelSantaHatBadge className="absolute -top-2 -right-1.5 w-6 h-5 rotate-12 group-hover:rotate-6 transition-transform" />
            </button>

            <div className="relative flex-1 max-w-[240px]">
              <Search className="w-4 h-4 text-[#36A6AA] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm trên An Viet Media..."
                className="w-full pl-9 pr-3 py-2 rounded-full bg-[#EFF7F8]/90 border border-[#D8ECEE]/70 focus:border-[#4DC0C4] focus:ring-2 focus:ring-[#4DC0C4]/20 focus:bg-white text-xs sm:text-sm focus:outline-none transition-all duration-200"
              />
            </div>
          </div>

          {/* Chính Giữa: Thanh đầu chỉ hiển thị Bảng tin */}
          <nav className="hidden lg:flex lg:col-span-3 xl:col-span-4 items-center justify-center h-full">
            <button
              type="button"
              onClick={() => setActiveTab("feed")}
              title="Bảng tin"
              className={`relative h-full px-8 flex items-center justify-center transition cursor-pointer group ${
                activeTab === "feed"
                  ? "text-[#0E7490]"
                  : "text-[#102848]/60 hover:text-[#102848]"
              }`}
            >
              <span
                className={`px-5 py-2 rounded-full transition-all duration-200 flex items-center gap-2 text-sm font-extrabold ${
                  activeTab === "feed"
                    ? "bg-[#E5F7F8] shadow-2xs"
                    : "group-hover:bg-white/80"
                }`}
              >
                <Home className="w-4.5 h-4.5 stroke-[2.3]" />
                <span>Bảng tin</span>
              </span>
              {activeTab === "feed" && (
                <span className="absolute bottom-0 inset-x-6 h-[3px] rounded-t-full bg-gradient-to-r from-[#102848] via-[#4DC0C4] to-[#102848]" />
              )}
            </button>
          </nav>

          {/* Góc Phải: Thời tiết & AQI + Học Tiếng Anh nhóm + Tuyết Noel + Chào ngày mới + Nhạc + Messenger + Thông báo + Avatar */}
          <div className="col-span-7 lg:col-span-6 xl:col-span-5 flex items-center justify-end gap-1 sm:gap-1.5 xl:gap-2 shrink-0">
            {/* Huy hiệu Thời tiết & AQI Hà Nội Realtime + Popover xem chi tiết */}
            <div ref={weatherPopoverRef} className="relative">
              <HanoiHeaderLivePill
                onClick={() => {
                  setShowNotifs(false);
                  setShowQuickChat(false);
                  setShowMusicPopover(false);
                  setShowAccountMenu(false);
                  setShowWeatherPopover((v) => !v);
                }}
              />
              {showWeatherPopover && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-auto sm:mt-2.5 w-[calc(100vw-1.5rem)] sm:w-84 max-w-sm z-50 drop-shadow-2xl animate-[popIn_180ms_ease-out]">
                  <HanoiWeatherWidget
                    onClose={() => setShowWeatherPopover(false)}
                  />
                </div>
              )}
            </div>

            {/* Icon Học tập & Tiếng Anh cho nhóm -> mở SonEvo (https://sonevo.vercel.app/) */}
            <div className="relative group">
              <a
                href="https://sonevo.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Học tập & Tiếng Anh cho nhóm (SonEvo)"
                title="Học tập & Tiếng Anh cho nhóm (SonEvo)"
                className="relative w-9 h-9 rounded-full bg-gradient-to-br from-indigo-50 via-sky-50 to-cyan-100 hover:from-indigo-600 hover:to-sky-500 text-indigo-700 hover:text-white border border-indigo-200/80 hover:border-transparent flex items-center justify-center shadow-2xs transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                <GraduationCap className="w-4.5 h-4.5" />
                <span className="absolute -bottom-0.5 -right-0.5 px-1 py-[1px] rounded-full bg-indigo-600 group-hover:bg-[#F4D03F] text-white group-hover:text-[#102848] text-[8px] leading-none font-black ring-2 ring-white transition-colors">
                  EN
                </span>
              </a>
              <div className="hidden sm:block pointer-events-none opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-150 absolute right-0 top-full mt-2 w-max max-w-[230px] px-3 py-1.5 rounded-xl bg-[#102848] text-white text-[11px] font-bold shadow-lg z-50">
                <div className="flex items-center gap-1.5">
                  <span>Học tập & Tiếng Anh nhóm</span>
                  <ExternalLink className="w-3 h-3 text-[#F4D03F] shrink-0" />
                </div>
                <div className="text-[10px] font-medium text-white/70">
                  sonevo.vercel.app
                </div>
              </div>
            </div>

            {/* Nút Bật / Tắt Tuyết Rơi Noel */}
            <button
              type="button"
              onClick={toggleNoelSnow}
              title={
                snowEnabled
                  ? "Đang bật tuyết rơi Giáng Sinh (Bấm để tạm tắt)"
                  : "Bật hiệu ứng tuyết rơi Giáng Sinh"
              }
              className={`hidden sm:flex w-9 h-9 rounded-full items-center justify-center transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                snowEnabled
                  ? "bg-gradient-to-br from-sky-500 to-cyan-400 text-white shadow-xs ring-2 ring-sky-100"
                  : "bg-[#EFF7F8] hover:bg-[#E1F3F4] text-[#102848]/60"
              }`}
            >
              <Snowflake
                className={`w-4.5 h-4.5 ${
                  snowEnabled ? "animate-spin [animation-duration:11s]" : ""
                }`}
              />
            </button>

            {/* Nút mở Thiệp Chào Giáng Sinh, Nhạc Noel & Sức khỏe */}
            <button
              type="button"
              onClick={() => {
                setShowNotifs(false);
                setShowQuickChat(false);
                setShowMusicPopover(false);
                setShowWeatherPopover(false);
                setShowAccountMenu(false);
                setShowMorningModal(true);
              }}
              title="Thiệp chào Giáng Sinh, Giai điệu Noel & Nhắc sức khỏe"
              className="hidden sm:flex w-9 h-9 rounded-full bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white border border-rose-200/80 hover:border-transparent items-center justify-center transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
            >
              <Gift className="w-4.5 h-4.5" />
            </button>

            {/* Nút Playlist Nhạc góc phải (mọi màn hình & mọi tab, kể cả Admin) */}
            <div ref={musicPopoverRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifs(false);
                  setShowQuickChat(false);
                  setShowWeatherPopover(false);
                  setShowAccountMenu(false);
                  setShowMusicPopover((v) => !v);
                }}
                title={
                  currentTrack
                    ? `Nhạc: ${currentTrack.title}`
                    : "Playlist nhạc chung"
                }
                className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                  showMusicPopover || musicIsPlaying
                    ? "bg-[#4DC0C4] text-white shadow-sm"
                    : "bg-[#EFF7F8] hover:bg-[#E1F3F4] text-[#102848]"
                }`}
              >
                <Music2
                  className={`w-5 h-5 ${musicIsPlaying ? "animate-pulse" : ""}`}
                />
                {musicIsPlaying && (
                  <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#F4D03F] ring-2 ring-white" />
                )}
              </button>

              {showMusicPopover && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-auto sm:mt-2 w-[calc(100vw-1.5rem)] sm:w-80 max-w-sm z-50 drop-shadow-2xl">
                  <MusicPlaylistWidget
                    compact
                    onClose={() => setShowMusicPopover(false)}
                  />
                </div>
              )}
            </div>

            {/* Nút Messenger góc phải -> hiển thị số tin nhắn mới + mở nhanh danh sách/tạo nhóm */}
            <button
              type="button"
              onClick={() => {
                setShowNotifs(false);
                setShowMusicPopover(false);
                setShowWeatherPopover(false);
                setShowAccountMenu(false);
                if (typeof window !== "undefined" && window.innerWidth < 768) {
                  setShowQuickChat(false);
                  setActiveChatRoom("channel:chung");
                  setActiveTab("chat");
                } else {
                  setShowQuickChat((v) => !v);
                }
              }}
              title={
                totalUnreadMessages > 0
                  ? `${totalUnreadMessages} tin nhắn mới chưa đọc`
                  : "Tin nhắn & Tạo nhóm chat"
              }
              className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                showQuickChat || activeTab === "chat"
                  ? "bg-[#4DC0C4] text-white shadow-sm"
                  : totalUnreadMessages > 0
                  ? "bg-[#E6F7F8] text-[#102848] ring-2 ring-rose-400/60"
                  : "bg-[#EFF7F8] hover:bg-[#E1F3F4] text-[#102848]"
              }`}
            >
              <MessageCircle
                className={`w-5 h-5 ${
                  totalUnreadMessages > 0 ? "text-[#102848]" : ""
                } ${
                  showQuickChat || activeTab === "chat" ? "!text-white" : ""
                }`}
              />
              {totalUnreadMessages > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shadow-md ring-2 ring-white animate-bounce">
                  {totalUnreadMessages > 99 ? "99+" : totalUnreadMessages}
                </span>
              )}
            </button>

            {/* Chuông thông báo: Mở xem là tắt số đỏ ngay, xem xong đóng lại sẽ biến mất hoàn toàn */}
            <div ref={notifPopoverRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowQuickChat(false);
                  setShowMusicPopover(false);
                  setShowWeatherPopover(false);
                  setShowAccountMenu(false);
                  if (showNotifs) {
                    setShowNotifs(false);
                  } else {
                    const unreadNow = notifications.filter((n) => !n.isRead);
                    setOpenPanelNotifs(unreadNow);
                    setShowNotifs(true);
                    if (unreadNow.length > 0) {
                      void markAllNotificationsRead(
                        unreadNow.map((n) => n.id)
                      );
                    }
                  }
                }}
                className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                  showNotifs
                    ? "bg-[#4DC0C4] text-white shadow-sm"
                    : unreadCount > 0
                    ? "bg-[#E6F7F8] text-[#102848] ring-2 ring-rose-400/55"
                    : "bg-[#EFF7F8] hover:bg-[#E1F3F4] text-[#102848]"
                }`}
                title={
                  unreadCount > 0
                    ? `${unreadCount} thông báo mới chưa xem`
                    : "Thông báo"
                }
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[19px] h-[19px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shadow-md ring-2 ring-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-16 sm:top-auto sm:mt-2.5 w-[calc(100vw-1.5rem)] sm:w-96 max-w-md bg-white rounded-3xl shadow-2xl border border-[#DFF0F1] overflow-hidden z-50 animate-[popIn_180ms_ease-out]">
                  <div className="px-4 py-3 bg-gradient-to-r from-[#F4FAFA] to-white border-b border-[#E5F2F3] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-7 rounded-xl bg-[#E6F7F8] text-[#0E7490] flex items-center justify-center shrink-0">
                        <Bell className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-xs font-extrabold text-[#102848] truncate">
                        Thông báo mới
                        {openPanelNotifs.length > 0
                          ? ` (${openPanelNotifs.length})`
                          : ""}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {openPanelNotifs.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            void markAllNotificationsRead(
                              openPanelNotifs.map((n) => n.id)
                            );
                            setOpenPanelNotifs([]);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E6F7F8] hover:bg-[#4DC0C4] text-[#0E7490] hover:text-white text-[10.5px] font-bold transition cursor-pointer"
                        >
                          <CheckCheck className="w-3 h-3" />
                          <span>Ẩn tất cả</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowNotifs(false)}
                        title="Đóng"
                        className="w-6.5 h-6.5 rounded-full hover:bg-[#EFF7F8] text-[#102848]/55 hover:text-[#102848] flex items-center justify-center transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="max-h-84 overflow-y-auto no-scrollbar divide-y divide-[#EFF8F8]">
                    {openPanelNotifs.length === 0 ? (
                      <div className="py-9 px-6 text-center space-y-2">
                        <div className="w-11 h-11 rounded-2xl bg-[#F2FAFA] text-[#4DC0C4] flex items-center justify-center mx-auto">
                          <CheckCheck className="w-5 h-5" />
                        </div>
                        <p className="text-xs font-extrabold text-[#102848]/80">
                          Không có thông báo mới
                        </p>
                        <p className="text-[11px] text-[#102848]/50 leading-relaxed">
                          Các thông báo bạn đã xem đều được tự động ẩn gọn để
                          không làm phiền.
                        </p>
                      </div>
                    ) : (
                      openPanelNotifs.map((n) => {
                        const typeBadge =
                          n.type === "birthday"
                            ? {
                                bg: "bg-amber-50 text-amber-600 border-amber-200/80",
                                icon: <Cake className="w-4 h-4" />,
                              }
                            : n.type === "reaction"
                            ? {
                                bg: "bg-rose-50 text-rose-500 border-rose-200/80",
                                icon: <Heart className="w-4 h-4" />,
                              }
                            : n.type === "comment" || n.type === "chat"
                            ? {
                                bg: "bg-[#E6F7F8] text-[#0E7490] border-[#C6EAEB]",
                                icon: <MessageCircle className="w-4 h-4" />,
                              }
                            : {
                                bg: "bg-indigo-50 text-indigo-600 border-indigo-200/80",
                                icon: <Sparkles className="w-4 h-4" />,
                              };

                        return (
                          <div
                            key={n.id}
                            className="group flex items-start gap-2.5 px-3.5 py-3 hover:bg-[#F4FAFA] transition"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                void markNotificationRead(n.id);
                                setOpenPanelNotifs((prev) =>
                                  prev.filter((item) => item.id !== n.id)
                                );
                                setShowNotifs(false);

                                if (
                                  n.title.includes("Admin phản hồi") &&
                                  currentUser.role !== "admin"
                                ) {
                                  setContactAdminTab("history");
                                  setShowContactAdmin(true);
                                  return;
                                }
                                if (n.targetUserId) {
                                  setSelectedBirthdayUserId(n.targetUserId);
                                }
                                if (n.targetTab) {
                                  setActiveTab(n.targetTab);
                                }
                              }}
                              className="flex-1 flex items-start gap-3 min-w-0 text-left cursor-pointer"
                            >
                              <span
                                className={`mt-0.5 w-8.5 h-8.5 rounded-xl border flex items-center justify-center shrink-0 ${typeBadge.bg}`}
                              >
                                {typeBadge.icon}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-extrabold text-[#102848] leading-snug break-words">
                                  {n.title}
                                </div>
                                {n.body && (
                                  <p className="text-[11px] text-[#102848]/70 mt-0.5 line-clamp-2 break-words leading-relaxed">
                                    {n.body}
                                  </p>
                                )}
                                <span className="text-[10px] font-semibold text-[#29969D] mt-1 block">
                                  {formatRelativeTime(n.createdAt)}
                                </span>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                void markNotificationRead(n.id);
                                setOpenPanelNotifs((prev) =>
                                  prev.filter((item) => item.id !== n.id)
                                );
                              }}
                              title="Đã xem — ẩn thông báo này"
                              className="mt-0.5 w-6 h-6 rounded-full hover:bg-rose-50 text-[#102848]/35 hover:text-rose-600 flex items-center justify-center shrink-0 transition cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Avatar Dropdown kiểu Facebook (Hover & Click) */}
            <div
              ref={accountMenuRef}
              className="relative"
              onMouseEnter={openAccountMenuHover}
              onMouseLeave={scheduleCloseAccountMenu}
            >
              <button
                type="button"
                onClick={() => {
                  setShowNotifs(false);
                  setShowQuickChat(false);
                  setShowAccountMenu((v) => !v);
                }}
                aria-expanded={showAccountMenu}
                className="relative flex items-center rounded-full p-0.5 transition cursor-pointer"
              >
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.fullName}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-[#4DC0C4]/55"
                />
                <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#E6F7F8] border border-white flex items-center justify-center text-[#102848] shadow-xs">
                  <ChevronDown
                    className={`w-2.5 h-2.5 transition-transform ${
                      showAccountMenu ? "rotate-180" : ""
                    }`}
                  />
                </span>
              </button>

              {showAccountMenu && (
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-2xl border border-[#DFF0F1] p-2 z-50">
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

                  <div className="mt-2 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAccountMenu(false);
                        openUserProfile(currentUser.id);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-[#102848] hover:bg-[#F4FAFA] transition cursor-pointer"
                    >
                      <span className="w-8 h-8 rounded-full bg-[#E6F7F8] flex items-center justify-center shrink-0">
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
                      <span className="w-8 h-8 rounded-full bg-[#E6F7F8] flex items-center justify-center shrink-0">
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
                      <span className="w-8 h-8 rounded-full bg-[#E6F7F8] flex items-center justify-center shrink-0">
                        <KeyRound className="w-4 h-4 text-[#36A6AA]" />
                      </span>
                      <span>Đổi mật khẩu & Bảo mật</span>
                    </button>

                    <a
                      href="https://sonevo.vercel.app/"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setShowAccountMenu(false)}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-[#102848] hover:bg-indigo-50/70 transition cursor-pointer group"
                    >
                      <span className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <GraduationCap className="w-4 h-4" />
                      </span>
                      <span className="flex-1 truncate">
                        Học tập & Tiếng Anh nhóm
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-indigo-500/75 group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </a>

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

                    {currentUser.role === "admin" ? (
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
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setShowAccountMenu(false);
                          setShowContactAdmin(true);
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-[#102848] hover:bg-[#F4FAFA] transition cursor-pointer"
                      >
                        <span className="w-8 h-8 rounded-full bg-[#E6F7F8] flex items-center justify-center shrink-0">
                          <Headphones className="w-4 h-4 text-[#36A6AA]" />
                        </span>
                        <span>Liên hệ Quản trị viên</span>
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

      {/* ================= BỐ CỤC 3 CỘT BENTO HIỆN ĐẠI ================= */}
      <div className="flex-1 max-w-[1540px] w-full mx-auto px-3 sm:px-5 py-4 pb-24 lg:pb-8 flex gap-5 xl:gap-6 items-start">
        {/* Cột Trái: Profile Bento + Điều hướng chức năng + Lối tắt kênh/nhóm (ẩn thanh cuộn thô) */}
        <aside className="hidden lg:block w-64 shrink-0 sticky top-[74px] max-h-[calc(100vh-88px)] overflow-y-auto no-scrollbar pb-4 space-y-3">
          {/* Thẻ Hồ sơ cá nhân nổi bật có đụn tuyết Noel */}
          <button
            type="button"
            onClick={() => openUserProfile(currentUser.id)}
            className={`relative overflow-hidden bento-card bento-card-hover w-full flex items-center gap-3 p-3 pt-4 rounded-2xl text-left cursor-pointer ${
              activeTab === "profile"
                ? "ring-2 ring-[#4DC0C4] bg-[#EAF8F9]"
                : ""
            }`}
          >
            <NoelSnowCap variant="compact" />
            <div className="relative shrink-0">
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.fullName}
                className="w-10 h-10 rounded-full object-cover ring-2 ring-[#4DC0C4]/55"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-extrabold text-[#102848] truncate">
                {currentUser.fullName}
              </div>
              <div className="text-[11px] text-[#29969D] font-bold truncate">
                {currentUser.jobTitle}
              </div>
            </div>
          </button>

          {/* Khối chức năng chính Bento có tuyết đọng trên nóc */}
          <div className="relative overflow-hidden bento-card rounded-2xl p-2 pt-3.5 space-y-1">
            <NoelSnowCap variant="compact" />
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13px] font-bold transition-all duration-200 cursor-pointer group ${
                    active
                      ? "bg-gradient-to-r from-[#E6F7F8] to-[#F4FCFC] text-[#102848] shadow-2xs ring-1 ring-[#4DC0C4]/45"
                      : "text-[#102848]/78 hover:bg-[#F3FAFA] hover:text-[#102848] hover:translate-x-0.5"
                  }`}
                >
                  <span
                    className={`w-8.5 h-8.5 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200 ${
                      active
                        ? "bg-gradient-to-br from-[#102848] to-[#2B9DA4] text-white shadow-xs"
                        : "bg-[#F2FAFA] text-[#2D9CA2] group-hover:bg-[#E2F5F6]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="truncate">{item.label}</span>
                  {item.id === "birthdays" &&
                    upcomingBirthdays.some((b) => b.daysUntil <= 1) && (
                      <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full bg-[#F4D03F] text-[#102848] font-extrabold">
                        Sắp tới
                      </span>
                    )}
                </button>
              );
            })}

            {/* Cổng Học tập & Tiếng Anh cho nhóm (SonEvo) */}
            <a
              href="https://sonevo.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              title="Mở không gian Học tập & Tiếng Anh cho nhóm (https://sonevo.vercel.app/)"
              className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13px] font-bold text-[#102848]/88 bg-gradient-to-r from-indigo-50/90 via-sky-50/80 to-cyan-50/70 hover:from-indigo-100/90 hover:to-sky-100/85 ring-1 ring-indigo-200/65 hover:ring-indigo-300 hover:text-[#102848] hover:translate-x-0.5 transition-all duration-200 cursor-pointer group mt-1"
            >
              <span className="w-8.5 h-8.5 rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform">
                <GraduationCap className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate leading-tight">Học tập • Tiếng Anh</div>
                <div className="text-[10px] font-semibold text-indigo-600/85 truncate">
                  Học nhóm • SonEvo
                </div>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-indigo-500/80 group-hover:text-indigo-700 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
            </a>

            {currentUser.role !== "admin" && (
              <button
                type="button"
                onClick={() => setShowContactAdmin(true)}
                className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13px] font-bold text-[#102848] bg-[#EFF9FA] hover:bg-[#4DC0C4] hover:text-white transition-all duration-200 cursor-pointer group mt-1"
              >
                <span className="w-8.5 h-8.5 rounded-xl bg-white text-[#36A6AA] group-hover:text-[#102848] flex items-center justify-center shrink-0 shadow-2xs">
                  <Headphones className="w-4 h-4" />
                </span>
                <span className="truncate">Liên hệ Quản trị viên</span>
              </button>
            )}
          </div>

          {/* Lối tắt của bạn (Kênh chung & Nhóm riêng) */}
          <div className="relative overflow-hidden bento-card rounded-2xl p-2.5 pt-3.5">
            <NoelSnowCap variant="compact" />
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#102848]/45 px-2.5 py-1">
              Lối tắt của bạn
            </div>
            <div className="space-y-1">
              {channels.map((ch) => {
                const roomKey = `channel:${ch.slug}`;
                const unread = unreadByRoom[roomKey] || 0;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setActiveChatRoom(roomKey);
                      setActiveTab("chat");
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition cursor-pointer ${
                      unread > 0
                        ? "bg-white font-extrabold text-[#102848] ring-1 ring-[#4DC0C4]/60 shadow-2xs"
                        : "font-semibold text-[#102848]/80 hover:bg-white/80 hover:text-[#102848]"
                    }`}
                  >
                    <span className="w-7 h-7 rounded-lg bg-white border border-[#DFF0F1] flex items-center justify-center text-[#4DC0C4] shrink-0">
                      <Hash className="w-3.5 h-3.5" />
                    </span>
                    <span className="truncate flex-1 text-left">{ch.name}</span>
                    {unread > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </button>
                );
              })}

              {groups.map((grp) => {
                const roomKey = `group:${grp.id}`;
                const unread = unreadByRoom[roomKey] || 0;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => {
                      setActiveChatRoom(roomKey);
                      setActiveTab("chat");
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition cursor-pointer ${
                      unread > 0
                        ? "bg-white font-extrabold text-[#102848] ring-1 ring-[#4DC0C4]/60 shadow-2xs"
                        : "font-semibold text-[#102848]/80 hover:bg-white/80 hover:text-[#102848]"
                    }`}
                  >
                    <span className="w-7 h-7 rounded-lg bg-[#E6F7F8] flex items-center justify-center text-[#102848] shrink-0">
                      <Users className="w-3.5 h-3.5" />
                    </span>
                    <span className="truncate flex-1 text-left">
                      {grp.name}
                    </span>
                    {unread > 0 && (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Cột Giữa: Nội dung chính */}
        <main className="flex-1 min-w-0">
          <div className={isFeedOrProfile ? "max-w-[700px] mx-auto" : ""}>
            {/* Thanh Thời tiết & Mật độ không khí Hà Nội dạng ngang — di chuột tới sẽ cuộn mở chi tiết */}
            {activeTab === "feed" && <HanoiHorizontalWeatherBar />}

            {/* Mini Music Bar gọn đẹp cho Mobile/Tablet ngay ngoài Bảng tin */}
            {activeTab === "feed" && currentTrack && (
              <div className="xl:hidden mb-3 bg-gradient-to-r from-[#102848] via-[#17465D] to-[#297E8B] text-white rounded-2xl px-3 py-2.5 shadow-sm flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowMusicPopover(true)}
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="relative w-10 h-10 rounded-xl overflow-hidden shrink-0 ring-2 ring-white/25">
                    <img
                      src={currentTrack.coverUrl}
                      alt={currentTrack.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold truncate">
                      {currentTrack.title}
                    </div>
                    <div className="text-[10px] text-white/75 truncate">
                      {currentTrack.artist} • Bấm mở Playlist
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={toggleMusicPlay}
                    title={musicIsPlaying ? "Tạm dừng" : "Phát nhạc"}
                    className="w-9 h-9 rounded-full bg-white text-[#102848] flex items-center justify-center shadow-sm cursor-pointer"
                  >
                    {musicIsPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={nextMusicTrack}
                    title="Bài tiếp theo"
                    className="w-8 h-8 rounded-full hover:bg-white/15 text-white flex items-center justify-center cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <div key={activeTab} className="animate-tab-glide">
              {activeTab === "feed" && <FeedView />}
              {activeTab === "ai" && <AiCompanionView />}
              {activeTab === "oracle" && (
                <DailyOracleView
                  onOpenMorningPopup={() => setShowMorningModal(true)}
                />
              )}
              {activeTab === "tarot" && <TarotView />}
              {activeTab === "seer" && <FortuneTellerChatView />}
              {activeTab === "games" && <GamesView />}
              {activeTab === "gallery" && <GalleryView />}
              {activeTab === "chat" && <ChatView />}
              {activeTab === "birthdays" && <BirthdaysView />}
              {activeTab === "members" && <MembersView />}
              {activeTab === "profile" && <ProfileView />}
              {activeTab === "admin" && <AdminView />}
            </div>
          </div>
        </main>

        {/* Cột Phải: Playlist Nhạc gọn, Đã ghim, Sinh nhật, Liên hệ (ẩn thanh cuộn thô, tự cuộn êm khi trỏ chuột) */}
        {showRightSidebar && (
          <aside className="hidden xl:block w-[304px] shrink-0 sticky top-[74px] max-h-[calc(100vh-88px)] overflow-y-auto no-scrollbar pb-6 space-y-3.5">
            {/* Playlist Nhạc Chill ngay ngoài giao diện social chung */}
            <MusicPlaylistWidget />
            {/* Thông báo đã ghim */}
            {pinnedPosts.length > 0 && (
              <div className="relative overflow-hidden bento-card rounded-3xl p-4 pt-5">
                <NoelSnowCap variant="compact" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#102848]/70 flex items-center gap-1.5 mb-3">
                  <Pin className="w-3.5 h-3.5 text-[#D4A000]" />
                  Đã ghim
                </h3>
                <div className="space-y-2.5">
                  {pinnedPosts.map((p) => (
                    <div
                      key={p.id}
                      className="p-2.5 rounded-xl bg-[#F4FAFA] border border-[#E6F3F4]"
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

            {/* Sinh nhật sắp tới */}
            {upcomingBirthdays.length > 0 && (
              <div className="relative overflow-hidden bento-card rounded-3xl p-4 pt-5">
                <NoelSnowCap variant="compact" />
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#102848]/70 flex items-center gap-1.5">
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
                <div className="space-y-2">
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
                        {b.isToday ? "Hôm nay" : `${b.daysUntil} ngày`}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Người liên hệ đang hoạt động */}
            <div className="relative overflow-hidden bento-card rounded-3xl p-4 pt-5">
              <NoelSnowCap variant="compact" />
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#102848]/70">
                  Người liên hệ ({onlineTeammates.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setShowQuickChat(true)}
                  className="text-[11px] font-bold text-[#4DC0C4] hover:underline cursor-pointer"
                >
                  Tạo nhóm
                </button>
              </div>
              {onlineTeammates.length === 0 ? (
                <p className="text-xs text-[#102848]/50 py-2">
                  Chưa có đồng nghiệp nào đang trực tuyến.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {onlineTeammates.map((u) => {
                    const dmKey = makeDmRoomKey(currentUser.id, u.id);
                    const unread = unreadByRoom[dmKey] || 0;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setMiniChatRoom(dmKey)}
                        className={`w-full flex items-center gap-2.5 p-2 rounded-xl transition text-left cursor-pointer group ${
                          unread > 0
                            ? "bg-[#E6F7F8]/90 ring-1 ring-[#4DC0C4]/60"
                            : "hover:bg-[#F4FAFA]"
                        }`}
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
                          <div
                            className={`text-xs truncate group-hover:text-[#36A6AA] ${
                              unread > 0
                                ? "font-extrabold text-[#102848]"
                                : "font-bold text-[#102848]"
                            }`}
                          >
                            {u.fullName}
                          </div>
                          <div
                            className={`text-[10px] truncate ${
                              unread > 0
                                ? "font-bold text-[#0E7490]"
                                : "text-[#102848]/55"
                            }`}
                          >
                            {unread > 0 ? `${unread} tin nhắn mới` : u.jobTitle}
                          </div>
                        </div>
                        {unread > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                            {unread > 99 ? "99+" : unread}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Thẻ Liên hệ Quản trị viên */}
            {currentUser.role !== "admin" && (
              <button
                type="button"
                onClick={() => setShowContactAdmin(true)}
                className="relative overflow-hidden w-full bg-gradient-to-r from-[#102848] via-[#1B5166] to-[#8C1D28] text-white rounded-2xl p-4 pt-5 text-left shadow-sm hover:opacity-95 transition cursor-pointer"
              >
                <NoelSnowCap variant="darkGlass" />
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <Headphones className="w-5 h-5 text-[#F4D03F]" />
                  </span>
                  <div>
                    <div className="text-xs font-extrabold">
                      Liên hệ Quản trị viên
                    </div>
                    <div className="text-[11px] text-white/80">
                      Đề xuất update & hỗ trợ nhanh
                    </div>
                  </div>
                </div>
              </button>
            )}
          </aside>
        )}
      </div>

      {/* ================= MOBILE FLOATING GLASS DOCK ================= */}
      <nav className="lg:hidden fixed bottom-2 inset-x-2.5 z-30 rounded-2xl bg-white/88 backdrop-blur-xl border border-white/95 shadow-[0_12px_34px_rgba(16,40,72,0.16)] px-1.5 py-1.5 flex items-center justify-around">
        {navItems
          .filter((item) => !item.hideOnMobileBar)
          .map((item) => {
            const Icon = item.icon;
            const active =
              activeTab === item.id ||
              (item.id === "oracle" &&
                (activeTab === "seer" || activeTab === "tarot"));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-extrabold transition-all duration-200 cursor-pointer ${
                  active
                    ? "bg-[#E6F7F8] text-[#0E7490] shadow-2xs -translate-y-0.5"
                    : "text-[#102848]/60 hover:text-[#102848]"
                }`}
              >
                <Icon className="w-4.5 h-4.5" />
                <span>{item.mobileLabel || item.label}</span>
              </button>
            );
          })}
      </nav>

      {/* Popover chọn thành viên Tạo nhóm / Chat riêng (mở từ nút Messenger góc trên phải) */}
      <QuickChatLauncher
        open={showQuickChat}
        onToggle={() => setShowQuickChat((v) => !v)}
        onClose={() => setShowQuickChat(false)}
        onOpenContactAdmin={() => setShowContactAdmin(true)}
      />

      {/* Mascot Gà Đồng Hành đi dạo, kéo thả tự do & mở Chatbox AI */}
      <ChickenBotMascot />

      {/* Khung Chat Mini Nổi góc dưới phải */}
      <MiniChatPopup />

      {/* Modal Liên hệ Quản trị viên */}
      <ContactAdminModal
        open={showContactAdmin}
        initialTab={contactAdminTab}
        onClose={() => {
          setShowContactAdmin(false);
          setContactAdminTab("new");
        }}
      />

      {/* Modal Cài đặt tài khoản toàn cục */}
      <ProfileSettingsModal
        open={settingsModal.open}
        initialSection={settingsModal.section}
        onClose={() => setSettingsModal((s) => ({ ...s, open: false }))}
      />

      {/* Popup Chào Ngày Mới & Thúc Đẩy Năng Suất (tự mở 1 lần/ngày + mở thủ công) */}
      <MorningGreetingModal
        forceOpen={showMorningModal}
        onCloseForce={() => setShowMorningModal(false)}
      />
    </div>
  );
}
