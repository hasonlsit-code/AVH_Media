"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { formatRelativeTime, getBirthdayInfo } from "@/lib/birthdays";
import {
  isMaintenanceAnnouncement,
  isUpdateAnnouncement,
} from "@/lib/hashtags";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import { ProfileSettingsModal } from "@/components/ProfileSettingsModal";
import { makeDmRoomKey, ReactionType, StoryItem } from "@/types";
import {
  AlertTriangle,
  Archive,
  Briefcase,
  Cake,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileText,
  ImagePlus,
  Images,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Pin,
  Play,
  Send,
  Shield,
  Trash2,
  Wrench,
  X,
} from "lucide-react";

const REACTIONS: { key: ReactionType; icon: string }[] = [
  { key: "heart", icon: "❤️" },
  { key: "fire", icon: "🔥" },
  { key: "party", icon: "🎉" },
  { key: "laugh", icon: "😂" },
];

export function ProfileView() {
  const {
    currentUser,
    users,
    posts,
    myStories,
    deleteStory,
    selectedProfileUserId,
    openUserProfile,
    createPost,
    toggleReaction,
    addComment,
    togglePinPost,
    deletePost,
    setActiveChatRoom,
    setActiveTab,
    setSelectedBirthdayUserId,
  } = useApp();
  const { confirm, toast } = useUi();

  const [subTab, setSubTab] = useState<"posts" | "photos" | "stories">("posts");
  const [storyFilter, setStoryFilter] = useState<"all" | "active" | "archived">(
    "all"
  );
  const [storyViewerIdx, setStoryViewerIdx] = useState<number | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Đăng bài nhanh ngay trên tường cá nhân (khi xem trang của chính mình)
  const [content, setContent] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [posting, setPosting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const profileUser = useMemo(() => {
    const id = selectedProfileUserId || currentUser?.id;
    if (!id) return null;
    return users.find((u) => u.id === id) || currentUser;
  }, [selectedProfileUserId, currentUser, users]);

  const isMe = Boolean(profileUser && currentUser && profileUser.id === currentUser.id);
  const isViewerAdmin = currentUser?.role === "admin";

  useEffect(() => {
    if (!isMe && subTab === "stories") {
      setSubTab("posts");
    }
  }, [isMe, subTab]);

  const userPosts = useMemo(() => {
    if (!profileUser) return [];
    return posts
      .filter((p) => p.authorId === profileUser.id)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }, [posts, profileUser]);

  const userPhotos = useMemo(() => {
    const list: Array<{ id: string; url: string; caption: string; createdAt: string }> = [];
    userPosts.forEach((p) => {
      p.images.forEach((url, idx) => {
        list.push({
          id: `${p.id}-${idx}`,
          url,
          caption: p.content,
          createdAt: p.createdAt,
        });
      });
    });
    return list;
  }, [userPosts]);

  const totalReactions = useMemo(
    () => userPosts.reduce((sum, p) => sum + p.reactions.length, 0),
    [userPosts]
  );

  if (!profileUser || !currentUser) return null;

  const bday = getBirthdayInfo(profileUser);
  const showBirthday = Boolean(bday && (isMe || !profileUser.hideBirthYear));
  const canCreateBirthdayVideo = Boolean(
    showBirthday && bday && bday.daysUntil <= 1
  );
  const showOnlineDot =
    profileUser.isOnline &&
    (profileUser.role !== "admin" || currentUser.role === "admin");

  function handleSelectFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files || []).filter((f) =>
      f.type.startsWith("image/")
    );
    if (!selected.length) return;
    const next = [...files, ...selected].slice(0, 6);
    setFiles(next);
    setPreviews(next.map((f) => URL.createObjectURL(f)));
    e.target.value = "";
  }

  function removeFile(idx: number) {
    const next = files.filter((_, i) => i !== idx);
    setFiles(next);
    setPreviews(next.map((f) => URL.createObjectURL(f)));
  }

  async function handleQuickPost(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() && files.length === 0) return;
    setPosting(true);
    try {
      await createPost({
        content: content.trim() || "Chia sẻ khoảnh khắc mới 📸",
        tag: "",
        files,
      });
      setContent("");
      setFiles([]);
      setPreviews([]);
      toast("Đã đăng bài viết!", "success");
    } catch (err) {
      toast(errorMessage(err, "Đăng bài thất bại."), "error");
    } finally {
      setPosting(false);
    }
  }

  async function handleDelete(postId: string) {
    const ok = await confirm({
      title: "Xóa bài viết?",
      message: "Bài viết sẽ bị xóa vĩnh viễn.",
      confirmText: "Xóa bài",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deletePost(postId);
      toast("Đã xóa bài viết.", "success");
    } catch (err) {
      toast(errorMessage(err, "Không thể xóa bài viết."), "error");
    }
  }

  return (
    <div className="space-y-5">
      {/* Banner Cover & Thông tin Trang cá nhân */}
      <div className="bg-white rounded-3xl border border-[#DFF0F1] overflow-hidden shadow-sm">
        <div className="h-32 sm:h-40 bg-gradient-to-r from-[#102848] via-[#1B4B6B] to-[#4DC0C4] relative">
          <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-[#F4D03F]/20 blur-2xl" />
          <div className="absolute left-12 -bottom-10 w-48 h-48 rounded-full bg-white/15 blur-2xl" />
        </div>

        <div className="px-5 sm:px-7 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 relative z-10">
            <div className="flex items-end gap-4">
              <div className="relative shrink-0">
                <img
                  src={profileUser.avatarUrl}
                  alt={profileUser.fullName}
                  className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl object-cover ring-4 ring-white shadow-lg bg-white"
                />
                {showOnlineDot && (
                  <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-emerald-500 ring-2 ring-white" />
                )}
              </div>

              <div className="pb-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-[#102848]">
                    {profileUser.fullName}
                  </h1>
                  {profileUser.role === "admin" && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#102848] text-white">
                      <Shield className="w-3 h-3" /> Admin
                    </span>
                  )}
                </div>
                <div className="mt-0.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#36A6AA]">
                  <Briefcase className="w-4 h-4" />
                  <span>{profileUser.jobTitle}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {isMe ? (
                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#102848] hover:bg-[#1B3F6B] text-white text-xs font-bold shadow-sm transition cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Chỉnh sửa hồ sơ
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setActiveChatRoom(makeDmRoomKey(currentUser.id, profileUser.id));
                    setActiveTab("chat");
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold shadow-sm transition cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Nhắn tin
                </button>
              )}

              {canCreateBirthdayVideo && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBirthdayUserId(profileUser.id);
                    setActiveTab("birthdays");
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F4D03F] hover:bg-[#f6d95f] text-[#102848] text-xs font-bold shadow-sm transition cursor-pointer"
                >
                  <Cake className="w-3.5 h-3.5" />
                  Tạo Video Sinh nhật
                </button>
              )}
            </div>
          </div>

          {/* Bio & Ngày sinh */}
          <div className="mt-4 space-y-2">
            {profileUser.bio && (
              <p className="text-sm text-[#102848]/80 leading-relaxed">
                {profileUser.bio}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#102848]/65">
              {showBirthday && bday && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F4FAFA] text-[#102848]">
                  <Cake className="w-3.5 h-3.5 text-[#4DC0C4]" />
                  <span>
                    Sinh nhật: <b>{bday.formattedDate}</b>
                    {bday.isToday
                      ? " • Hôm nay"
                      : ` • Còn ${bday.daysUntil} ngày`}
                    {isMe && profileUser.hideBirthYear ? " (Đang ẩn)" : ""}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Thanh thống kê + Sub-tabs */}
          <div className="mt-5 pt-4 border-t border-[#EFF8F8] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-5 text-xs">
              <div>
                <span className="font-extrabold text-base text-[#102848]">
                  {userPosts.length}
                </span>{" "}
                <span className="text-[#102848]/60">bài viết</span>
              </div>
              <div>
                <span className="font-extrabold text-base text-[#102848]">
                  {userPhotos.length}
                </span>{" "}
                <span className="text-[#102848]/60">ảnh</span>
              </div>
              <div>
                <span className="font-extrabold text-base text-[#102848]">
                  {totalReactions}
                </span>{" "}
                <span className="text-[#102848]/60">cảm xúc</span>
              </div>
            </div>

            <div className="inline-flex flex-wrap rounded-xl bg-[#F4FAFA] p-1 border border-[#DFF0F1] gap-1">
              <button
                type="button"
                onClick={() => setSubTab("posts")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  subTab === "posts"
                    ? "bg-[#4DC0C4] text-white shadow-xs"
                    : "text-[#102848]/70 hover:text-[#102848]"
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Bài viết
              </button>
              <button
                type="button"
                onClick={() => setSubTab("photos")}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  subTab === "photos"
                    ? "bg-[#4DC0C4] text-white shadow-xs"
                    : "text-[#102848]/70 hover:text-[#102848]"
                }`}
              >
                <Images className="w-3.5 h-3.5" />
                Ảnh ({userPhotos.length})
              </button>
              {isMe && (
                <button
                  type="button"
                  onClick={() => setSubTab("stories")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    subTab === "stories"
                      ? "bg-[#102848] text-white shadow-xs"
                      : "text-[#102848]/70 hover:text-[#102848]"
                  }`}
                >
                  <Archive className="w-3.5 h-3.5 text-[#4DC0C4]" />
                  Kho tin đã đăng ({myStories.length})
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Khung đăng bài nhanh ngay trên tường cá nhân của mình */}
      {isMe && subTab === "posts" && (
        <form
          onSubmit={handleQuickPost}
          className="bg-white rounded-2xl border border-[#DFF0F1] p-4 shadow-sm space-y-3"
        >
          <textarea
            rows={2}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Viết bài mới lên tường của bạn..."
            className="w-full resize-none bg-[#F8FDFD] border border-[#E6F3F4] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
          />
          {previews.length > 0 && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {previews.map((src, i) => (
                <div
                  key={src}
                  className="relative aspect-square rounded-xl overflow-hidden border border-[#DFF0F1]"
                >
                  <img
                    src={src}
                    alt={`Upload ${i + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeFile(i)}
                    className="absolute top-1 right-1 bg-[#102848]/80 text-white rounded-full p-1 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between">
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleSelectFiles}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#E6F7F8] text-[#102848] hover:bg-[#4DC0C4] hover:text-white transition cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                Up ảnh ({files.length}/6)
              </button>
            </div>
            <button
              type="submit"
              disabled={posting || (!content.trim() && files.length === 0)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {posting ? "Đang đăng..." : "Đăng bài"}
            </button>
          </div>
        </form>
      )}

      {/* Tab Bài viết */}
      {subTab === "posts" ? (
        <div className="space-y-4">
          {userPosts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#DFF0F1] p-10 text-center">
              <p className="text-sm text-[#102848]/60">
                {isMe
                  ? "Bạn chưa đăng bài viết nào."
                  : `${profileUser.fullName} chưa đăng bài viết nào.`}
              </p>
            </div>
          ) : (
            userPosts.map((post) => (
              <ProfilePostCard
                key={post.id}
                post={post}
                author={profileUser}
                currentUserId={currentUser.id}
                isViewerAdmin={isViewerAdmin}
                userMap={userMap}
                onToggleReaction={toggleReaction}
                onAddComment={addComment}
                onTogglePin={togglePinPost}
                onDelete={handleDelete}
                onOpenImage={setLightboxImage}
                onOpenUser={openUserProfile}
              />
            ))
          )}
        </div>
      ) : subTab === "stories" && isMe ? (
        /* Tab Kho tin 24h đã đăng của cá nhân (cả tin đang hiển thị & tin đã hết hạn 24h) */
        <PersonalStoryArchiveSection
          stories={myStories}
          filter={storyFilter}
          onChangeFilter={setStoryFilter}
          viewerIdx={storyViewerIdx}
          onChangeViewerIdx={setStoryViewerIdx}
          onDeleteStory={async (storyId) => {
            const ok = await confirm({
              title: "Xóa vĩnh viễn tin này?",
              message: "Tin sẽ bị xóa khỏi Kho tin cá nhân của bạn.",
              confirmText: "Xóa tin",
              tone: "danger",
            });
            if (!ok) return;
            try {
              await deleteStory(storyId);
              setStoryViewerIdx(null);
              toast("Đã xóa tin khỏi kho.", "success");
            } catch (err) {
              toast(errorMessage(err, "Không thể xóa tin."), "error");
            }
          }}
        />
      ) : (
        /* Tab Ảnh đã đăng */
        <div>
          {userPhotos.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#DFF0F1] p-10 text-center">
              <p className="text-sm text-[#102848]/60">Chưa có ảnh nào.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {userPhotos.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxImage(item.url)}
                  className="aspect-square rounded-2xl overflow-hidden border border-[#DFF0F1] bg-white group cursor-pointer"
                >
                  <img
                    src={item.url}
                    alt={item.caption}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Lightbox xem ảnh */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-[#102848]/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-5xl w-full flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex justify-end gap-2 mb-3">
              <a
                href={lightboxImage}
                download="an-viet-media-photo.jpg"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#102848] text-xs font-bold hover:bg-[#E6F7F8]"
              >
                <Download className="w-4 h-4" /> Tải ảnh
              </a>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-2 rounded-xl bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={lightboxImage}
              alt="Preview"
              className="max-h-[80vh] w-auto rounded-2xl shadow-2xl object-contain"
            />
          </div>
        </div>
      )}

      <ProfileSettingsModal
        open={showSettings}
        initialSection="profile"
        onClose={() => setShowSettings(false)}
      />
    </div>
  );
}

function ProfilePostCard({
  post,
  author,
  currentUserId,
  isViewerAdmin,
  userMap,
  onToggleReaction,
  onAddComment,
  onTogglePin,
  onDelete,
  onOpenImage,
  onOpenUser,
}: {
  post: ReturnType<typeof useApp>["posts"][number];
  author: NonNullable<ReturnType<typeof useApp>["currentUser"]>;
  currentUserId: string;
  isViewerAdmin: boolean;
  userMap: Map<string, { fullName: string; avatarUrl: string }>;
  onToggleReaction: (postId: string, emoji: ReactionType) => Promise<void>;
  onAddComment: (postId: string, content: string) => Promise<void>;
  onTogglePin: (postId: string) => Promise<void>;
  onDelete: (postId: string) => Promise<void>;
  onOpenImage: (url: string) => void;
  onOpenUser: (userId: string) => void;
}) {
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const isUpdate = isUpdateAnnouncement(post);
  const isMaintenance = isMaintenanceAnnouncement(post);

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim()) return;
    await onAddComment(post.id, commentText);
    setCommentText("");
    setShowComments(true);
  }

  return (
    <article
      className={`rounded-2xl overflow-hidden shadow-sm border ${
        isMaintenance
          ? "bg-gradient-to-b from-[#FFFDF2] to-white border-amber-300 border-l-4 border-l-amber-500"
          : isUpdate
          ? "bg-gradient-to-b from-[#F2FBFC] to-white border-[#B9E6E8] border-l-4 border-l-[#4DC0C4]"
          : "bg-white border-[#DFF0F1]"
      }`}
    >
      {isUpdate && (
        <div className="bg-gradient-to-r from-[#102848] via-[#174868] to-[#3CB6BB] text-white px-4 py-2 flex items-center gap-2 text-xs font-extrabold uppercase">
          <Megaphone className="w-4 h-4 text-[#F4D03F]" />
          <span>Thông báo cập nhật</span>
        </div>
      )}
      {isMaintenance && (
        <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 text-white px-4 py-2 flex items-center justify-between text-xs font-extrabold uppercase">
          <span className="inline-flex items-center gap-2">
            <Wrench className="w-4 h-4" /> Thông báo bảo trì hệ thống
          </span>
          <AlertTriangle className="w-3.5 h-3.5" />
        </div>
      )}

      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <img
              src={author.avatarUrl}
              alt={author.fullName}
              className="w-10 h-10 rounded-full object-cover ring-2 ring-[#E6F7F8]"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-[#102848]">
                  {author.fullName}
                </span>
                {post.isPinned && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FFF8DB] text-[#9A7400]">
                    <Pin className="w-3 h-3" /> Đã ghim
                  </span>
                )}
              </div>
              <p className="text-xs text-[#102848]/55">
                {author.jobTitle} • {formatRelativeTime(post.createdAt)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {isViewerAdmin && (
              <button
                type="button"
                onClick={() => onTogglePin(post.id)}
                className="p-1.5 rounded-lg text-[#102848]/40 hover:bg-[#F4FAFA] cursor-pointer"
              >
                <Pin className="w-4 h-4" />
              </button>
            )}
            {(isViewerAdmin || post.authorId === currentUserId) && (
              <button
                type="button"
                onClick={() => onDelete(post.id)}
                className="p-1.5 rounded-lg text-[#102848]/40 hover:bg-red-50 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[#102848] whitespace-pre-line">
          {post.content}
        </p>

        {post.birthdayVideoUrl && (
          <div className="mt-3 rounded-2xl overflow-hidden bg-black">
            <video
              src={post.birthdayVideoUrl}
              controls
              playsInline
              preload="metadata"
              className="w-full max-h-[480px]"
            />
          </div>
        )}

        {post.images.length > 0 && (
          <div
            className={`mt-3 grid gap-2 ${
              post.images.length === 1
                ? "grid-cols-1"
                : post.images.length === 2
                ? "grid-cols-2"
                : "grid-cols-2 sm:grid-cols-3"
            }`}
          >
            {post.images.map((url, i) => (
              <button
                key={`${post.id}-img-${i}`}
                type="button"
                onClick={() => onOpenImage(url)}
                className={`overflow-hidden rounded-xl border border-[#E6F3F4] cursor-pointer ${
                  post.images.length === 1 ? "max-h-[400px]" : "aspect-[4/3]"
                }`}
              >
                <img
                  src={url}
                  alt={`Ảnh ${i + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 pt-3 border-t border-[#EFF8F8] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {REACTIONS.map((r) => {
              const count = post.reactions.filter((x) => x.emoji === r.key).length;
              const active = post.reactions.some(
                (x) => x.emoji === r.key && x.userId === currentUserId
              );
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => onToggleReaction(post.id, r.key)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                    active
                      ? "bg-[#E6F7F8] text-[#102848] ring-1 ring-[#4DC0C4]"
                      : "bg-[#F8FDFD] text-[#102848]/70 hover:bg-[#E6F7F8]/60"
                  }`}
                >
                  <span>{r.icon}</span>
                  {count > 0 && <span>{count}</span>}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setShowComments((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102848]/70 hover:text-[#36A6AA] cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            {post.comments.length} bình luận
          </button>
        </div>

        {showComments && (
          <div className="mt-3 pt-3 border-t border-[#EFF8F8] space-y-2.5">
            {post.comments.map((c) => {
              const cAuthor = userMap.get(c.authorId);
              return (
                <div key={c.id} className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenUser(c.authorId)}
                    className="shrink-0 cursor-pointer"
                  >
                    <img
                      src={cAuthor?.avatarUrl || "/logo-mark.png"}
                      alt={cAuthor?.fullName || "User"}
                      className="w-7 h-7 rounded-full object-cover"
                    />
                  </button>
                  <div className="bg-[#F4FAFA] rounded-xl px-3 py-2 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenUser(c.authorId)}
                        className="text-xs font-bold text-[#102848] hover:underline cursor-pointer"
                      >
                        {cAuthor?.fullName || "Thành viên"}
                      </button>
                      <span className="text-[11px] text-[#102848]/45">
                        {formatRelativeTime(c.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-[#102848]/90 mt-0.5">
                      {c.content}
                    </p>
                  </div>
                </div>
              );
            })}
            <form onSubmit={submitComment} className="flex items-center gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Viết bình luận..."
                className="flex-1 bg-[#F8FDFD] border border-[#DFF0F1] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#4DC0C4]"
              />
              <button
                type="submit"
                disabled={!commentText.trim()}
                className="p-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </article>
  );
}

const STORY_TTL_MS_PROFILE = 24 * 60 * 60 * 1000;

function isStoryStillActive(s: StoryItem, nowMs: number): boolean {
  const createdMs = Date.parse(s.createdAt);
  if (!Number.isFinite(createdMs)) return false;
  const expMs = Math.min(
    createdMs + STORY_TTL_MS_PROFILE,
    Date.parse(s.expiresAt) || createdMs + STORY_TTL_MS_PROFILE
  );
  return expMs > nowMs;
}

function PersonalStoryArchiveSection({
  stories,
  filter,
  onChangeFilter,
  viewerIdx,
  onChangeViewerIdx,
  onDeleteStory,
}: {
  stories: StoryItem[];
  filter: "all" | "active" | "archived";
  onChangeFilter: (f: "all" | "active" | "archived") => void;
  viewerIdx: number | null;
  onChangeViewerIdx: (idx: number | null) => void;
  onDeleteStory: (id: string) => void | Promise<void>;
}) {
  const nowMs = Date.now();
  const activeCount = stories.filter((s) => isStoryStillActive(s, nowMs)).length;
  const archivedCount = stories.length - activeCount;

  const list = stories.filter((s) => {
    const active = isStoryStillActive(s, nowMs);
    if (filter === "active") return active;
    if (filter === "archived") return !active;
    return true;
  });

  const current = viewerIdx !== null ? list[viewerIdx] || null : null;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-[#DFF0F1] p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#102848] flex items-center gap-1.5">
            <Archive className="w-4 h-4 text-[#4DC0C4]" />
            Kho tin đã đăng
          </h3>
          <p className="text-[11px] text-[#102848]/55 mt-0.5">
            Tin hiển thị công khai 24 giờ, sau đó tự lưu tại đây — chỉ mình bạn xem lại được.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: `Tất cả (${stories.length})` },
              { id: "active", label: `Đang hiện 24h (${activeCount})` },
              { id: "archived", label: `Đã lưu kho (${archivedCount})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                onChangeFilter(t.id);
                onChangeViewerIdx(null);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer ${
                filter === t.id
                  ? "bg-[#102848] text-white"
                  : "bg-[#F4FAFA] border border-[#DFF0F1] text-[#102848]/70 hover:border-[#4DC0C4]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {list.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DFF0F1] p-10 text-center">
          <Archive className="w-8 h-8 text-[#4DC0C4]/60 mx-auto mb-2" />
          <p className="text-sm text-[#102848]/60">Chưa có tin nào trong mục này.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {list.map((s, idx) => {
            const active = isStoryStillActive(s, nowMs);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onChangeViewerIdx(idx)}
                className="relative aspect-[9/14] rounded-2xl overflow-hidden bg-[#102848] border border-[#DFF0F1] group text-left cursor-pointer shadow-xs hover:shadow-md transition"
              >
                {s.mediaType === "video" ? (
                  <video
                    src={s.mediaUrl}
                    muted
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                ) : (
                  <img
                    src={s.mediaUrl}
                    alt={s.caption || "Tin đã đăng"}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/80" />
                <span
                  className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold ${
                    active
                      ? "bg-emerald-500 text-white"
                      : "bg-black/65 text-amber-200 border border-amber-300/30"
                  }`}
                >
                  {active ? "Đang hiện 24h" : "Đã lưu kho"}
                </span>
                {s.mediaType === "video" && (
                  <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/50 text-white flex items-center justify-center">
                    <Play className="w-3 h-3 fill-current ml-0.5" />
                  </span>
                )}
                <div className="absolute bottom-2 inset-x-2 text-white">
                  {s.caption && (
                    <p className="text-[11px] font-semibold line-clamp-1">{s.caption}</p>
                  )}
                  <p className="text-[9.5px] text-white/75">
                    {new Date(s.createdAt).toLocaleString("vi-VN", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {current && viewerIdx !== null && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1C33]/92 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => onChangeViewerIdx(null)}
        >
          <div
            className="relative w-full max-w-md h-[82vh] max-h-[760px] rounded-3xl overflow-hidden bg-black shadow-2xl border border-white/10 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute top-4 inset-x-4 z-20 flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-full bg-black/50 text-white text-[11px] font-bold">
                {formatRelativeTime(current.createdAt)} •{" "}
                {isStoryStillActive(current, nowMs) ? "Đang hiện 24h" : "Đã lưu kho"}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onDeleteStory(current.id)}
                  className="p-2 rounded-full bg-black/45 text-white hover:bg-red-500 transition cursor-pointer"
                  title="Xóa tin"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeViewerIdx(null)}
                  className="p-2 rounded-full bg-black/45 text-white hover:bg-white/20 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 flex items-center justify-center bg-black">
              {current.mediaType === "video" ? (
                <video
                  key={current.id}
                  src={current.mediaUrl}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <img
                  src={current.mediaUrl}
                  alt={current.caption}
                  className="w-full h-full object-contain"
                />
              )}
            </div>

            {current.caption && (
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/85 to-transparent p-5 pt-10 text-white text-xs sm:text-sm">
                {current.caption}
              </div>
            )}

            {viewerIdx > 0 && (
              <button
                type="button"
                onClick={() => onChangeViewerIdx(viewerIdx - 1)}
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/20 hover:bg-white/35 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            {viewerIdx < list.length - 1 && (
              <button
                type="button"
                onClick={() => onChangeViewerIdx(viewerIdx + 1)}
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/20 hover:bg-white/35 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
