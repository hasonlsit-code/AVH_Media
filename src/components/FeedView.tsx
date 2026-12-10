"use client";

import React, { useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import { formatRelativeTime, getSortedBirthdays } from "@/lib/birthdays";
import { StoriesReelStrip } from "@/components/StoriesReelStrip";
import { NoelSnowCap } from "@/components/NoelDecorations";
import {
  ADMIN_POST_TYPES,
  collectDynamicHashtags,
  extractHashtags,
  isMaintenanceAnnouncement,
  isUpdateAnnouncement,
  postHasHashtag,
} from "@/lib/hashtags";
import { Post, PostTag, ReactionType } from "@/types";
import {
  AlertTriangle,
  Cake,
  Download,
  FileText,
  ImagePlus,
  Megaphone,
  MessageCircle,
  Pin,
  Play,
  Send,
  Snowflake,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from "lucide-react";

const REACTIONS: { key: ReactionType; icon: string; label: string }[] = [
  { key: "heart", icon: "❤️", label: "Thích" },
  { key: "fire", icon: "🔥", label: "Cháy" },
  { key: "party", icon: "🎉", label: "Chúc mừng" },
  { key: "laugh", icon: "😂", label: "Haha" },
];

type FeedFilter =
  | { kind: "all" }
  | { kind: "pinned" }
  | { kind: "update" }
  | { kind: "maintenance" }
  | { kind: "hashtag"; key: string; label: string };

type AdminPostMode = "" | "ThôngBáoCậpNhật" | "ThôngBáoBảoTrì";

function renderContentWithHashtags(
  text: string,
  onClickHashtag: (tag: string) => void
) {
  const parts = text.split(/(#[\p{L}][\p{L}\p{N}_-]*)/gu);
  return parts.map((part, idx) => {
    if (/^#[\p{L}][\p{L}\p{N}_-]*$/u.test(part)) {
      const cleanTag = part.slice(1);
      return (
        <button
          key={`${part}-${idx}`}
          type="button"
          onClick={() => onClickHashtag(cleanTag)}
          className="text-[#0E8A90] hover:text-[#102848] font-bold hover:underline cursor-pointer"
        >
          {part}
        </button>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function FeedView() {
  const {
    currentUser,
    users,
    posts,
    searchQuery,
    createPost,
    toggleReaction,
    addComment,
    togglePinPost,
    deletePost,
    setActiveTab,
    setSelectedBirthdayUserId,
    openUserProfile,
  } = useApp();

  const isAdmin = currentUser?.role === "admin";

  const [content, setContent] = useState("");
  const [postMode, setPostMode] = useState<AdminPostMode>("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [isPinned, setIsPinned] = useState(false);
  const [posting, setPosting] = useState(false);
  const [postingStatus, setPostingStatus] = useState("");
  const { confirm, toast } = useUi();

  const [filter, setFilter] = useState<FeedFilter>({ kind: "all" });
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const composerTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const daysUntilChristmas = useMemo(() => {
    const now = new Date();
    const xmas = new Date(now.getFullYear(), 11, 25);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.round(
      (xmas.getTime() - todayStart.getTime()) / (24 * 60 * 60 * 1000)
    );
    return diff;
  }, []);

  function prefillNoelWish() {
    const sample =
      "🎄 Chúc đại gia đình An Viet Media một mùa Giáng Sinh ấm áp, bình an và bùng nổ cảm hứng sáng tạo! ❄️✨ #GiángSinhAnLành";
    setContent((prev) => (prev.trim() ? prev : sample));
    setTimeout(() => {
      composerTextareaRef.current?.focus();
    }, 60);
  }

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const sortedBirthdays = useMemo(
    () =>
      getSortedBirthdays(
        users.filter((u) => !u.hideBirthYear && Boolean(u.birthday))
      ),
    [users]
  );
  const todayBirthdays = useMemo(
    () => sortedBirthdays.filter((b) => b.isToday),
    [sortedBirthdays]
  );

  // Chỉ tạo bộ lọc cho những loại bài / #hashtag thực sự đang tồn tại trong các bài đã đăng
  const dynamicHashtags = useMemo(() => collectDynamicHashtags(posts), [posts]);
  const hasPinned = useMemo(() => posts.some((p) => p.isPinned), [posts]);
  const hasUpdate = useMemo(
    () => posts.some((p) => isUpdateAnnouncement(p)),
    [posts]
  );
  const hasMaintenance = useMemo(
    () => posts.some((p) => isMaintenanceAnnouncement(p)),
    [posts]
  );

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...posts]
      .filter((p) => {
        if (filter.kind === "pinned") return Boolean(p.isPinned);
        if (filter.kind === "update") return isUpdateAnnouncement(p);
        if (filter.kind === "maintenance") return isMaintenanceAnnouncement(p);
        if (filter.kind === "hashtag") {
          return postHasHashtag(p.content, filter.key);
        }
        return true;
      })
      .filter((p) => {
        if (!q) return true;
        const author = userMap.get(p.authorId);
        return (
          p.content.toLowerCase().includes(q) ||
          (author?.fullName.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      });
  }, [posts, filter, searchQuery, userMap]);

  function handleSelectFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(e.target.files || []).filter((f) =>
      f.type.startsWith("image/")
    );
    if (!selected.length) return;
    if (files.length + selected.length > 6) {
      toast("Mỗi bài viết tối đa 6 ảnh.", "info");
    }
    const nextFiles = [...files, ...selected].slice(0, 6);
    setFiles(nextFiles);
    setPreviews(nextFiles.map((f) => URL.createObjectURL(f)));
    e.target.value = "";
  }

  function removeFile(idx: number) {
    const next = files.filter((_, i) => i !== idx);
    setFiles(next);
    setPreviews(next.map((f) => URL.createObjectURL(f)));
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() && files.length === 0) return;

    const effectiveTag: PostTag = isAdmin ? postMode : "";
    const detectedTags = extractHashtags(content);
    const modeLabel =
      effectiveTag === ADMIN_POST_TYPES.UPDATE
        ? "📢 Thông báo cập nhật"
        : effectiveTag === ADMIN_POST_TYPES.MAINTENANCE
        ? "🛠️ Thông báo bảo trì"
        : null;

    const summary = [
      modeLabel,
      detectedTags.length > 0
        ? detectedTags.map((t) => `#${t}`).join(" ")
        : null,
      files.length > 0 ? `${files.length} ảnh` : null,
      isAdmin && isPinned ? "Ghim lên đầu" : null,
    ]
      .filter(Boolean)
      .join(" • ");

    const ok = await confirm({
      title:
        effectiveTag === ADMIN_POST_TYPES.MAINTENANCE
          ? "Đăng thông báo bảo trì?"
          : effectiveTag === ADMIN_POST_TYPES.UPDATE
          ? "Đăng thông báo cập nhật?"
          : "Đăng bài viết này?",
      message: (
        <>
          Bài viết sẽ hiển thị cho tất cả thành viên.
          {summary && (
            <span className="block mt-1 font-semibold text-[#102848]">
              {summary}
            </span>
          )}
        </>
      ),
      confirmText: "Đăng bài",
    });
    if (!ok) return;

    setPosting(true);
    setPostingStatus("");
    try {
      await createPost({
        content: content.trim() || "Chia sẻ khoảnh khắc cùng An Viet Media 📸",
        tag: effectiveTag,
        files,
        isPinned: isAdmin ? isPinned : false,
        onUploadProgress: (done, total) =>
          setPostingStatus(`Đang tải ảnh ${done}/${total}...`),
      });
      setContent("");
      setPostMode("");
      setFiles([]);
      setPreviews([]);
      setIsPinned(false);
      toast("Đã đăng bài viết!", "success");
    } catch (err) {
      toast(errorMessage(err, "Đăng bài thất bại."), "error");
    } finally {
      setPosting(false);
      setPostingStatus("");
    }
  }

  async function handleDeletePost(postId: string) {
    const ok = await confirm({
      title: "Xóa bài viết?",
      message:
        "Bài viết cùng toàn bộ bình luận và cảm xúc sẽ bị xóa vĩnh viễn, không thể khôi phục.",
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

  function openBirthdayVideo(userId: string) {
    setSelectedBirthdayUserId(userId);
    setActiveTab("birthdays");
  }

  function filterByHashtag(rawTag: string) {
    setFilter({ kind: "hashtag", key: rawTag.toLowerCase(), label: rawTag });
  }

  const showFilterBar =
    hasPinned || hasUpdate || hasMaintenance || dynamicHashtags.length > 0;

  return (
    <div className="space-y-5">
      {/* Thẻ Chào Đón Mùa Giáng Sinh Ấm Áp Tại Trang Chủ */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0F2946] via-[#155263] to-[#991B24] text-white px-4 sm:px-5 pt-5 pb-4 shadow-[0_14px_34px_-12px_rgba(16,40,72,0.28)]">
        <NoelSnowCap variant="darkGlass" icicles />
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute -right-3 -bottom-4 text-7xl opacity-18"
        >
          🎄
        </div>
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-2xl shrink-0 shadow-inner">
              🎅
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[#FDE047]">
                <Snowflake className="w-3 h-3 text-[#BAE6FD] animate-spin [animation-duration:10s]" />
                <span>
                  Không khí Noel An Viet •{" "}
                  {daysUntilChristmas === 0
                    ? "Merry Christmas hôm nay!"
                    : daysUntilChristmas > 0
                    ? `Còn ${daysUntilChristmas} ngày tới Giáng Sinh`
                    : "Mùa lễ hội ấm áp cuối năm"}
                </span>
              </div>
              <h2 className="text-sm sm:text-base font-extrabold leading-snug mt-0.5">
                Giáng Sinh an lành & ấm cúng cùng đồng đội An Viet Media!
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={prefillNoelWish}
            className="btn-water-shimmer shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/95 hover:bg-[#FEF08A] text-[#102848] text-xs font-extrabold shadow-sm transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-rose-600" />
            <span>Gửi lời chúc Noel</span>
          </button>
        </div>
      </div>

      {/* Banner Sinh Nhật Tự Động Hôm Nay */}
      {todayBirthdays.map((b) => (
        <div
          key={b.user.id}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#102848] via-[#1B4A68] to-[#3FB7BC] text-white p-5 sm:p-6 shadow-lg shadow-[#102848]/12"
        >
          <div className="absolute right-4 -top-6 opacity-15 pointer-events-none select-none text-8xl">
            🎂
          </div>
          <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <img
                  src={b.user.avatarUrl}
                  alt={b.user.fullName}
                  className="w-16 h-16 rounded-2xl object-cover ring-4 ring-[#F4D03F] shadow-md"
                />
                <span className="absolute -top-2 -right-2 bg-[#F4D03F] text-[#102848] text-xs font-extrabold px-2 py-0.5 rounded-full shadow">
                  🎉
                </span>
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F4D03F]">
                  <Sparkles className="w-3.5 h-3.5" />
                  Sinh nhật hôm nay • {b.formattedDate}
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold mt-0.5">
                  Chúc mừng sinh nhật {b.user.fullName}!
                  {b.turningAge ? ` • ${b.turningAge} tuổi` : ""}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openBirthdayVideo(b.user.id)}
              className="shrink-0 inline-flex items-center gap-2 bg-[#F4D03F] hover:bg-[#f7da63] text-[#102848] font-bold text-sm px-4 py-2.5 rounded-xl shadow-md transition cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Xem Video
            </button>
          </div>
        </div>
      ))}

      {/* Khung đăng bài nhanh & Up nhiều ảnh (Bento Glass phủ tuyết Noel) */}
      <form
        onSubmit={handlePublish}
        className={`relative overflow-hidden rounded-3xl p-4 sm:p-5 pt-5 sm:pt-6 transition-all duration-300 ${
          postMode === ADMIN_POST_TYPES.MAINTENANCE
            ? "bg-[#FFFDF5] border border-amber-300 ring-1 ring-amber-200 shadow-sm"
            : postMode === ADMIN_POST_TYPES.UPDATE
            ? "bg-[#F4FCFD] border border-[#4DC0C4] ring-1 ring-[#4DC0C4]/30 shadow-sm"
            : "bento-card"
        }`}
      >
        <NoelSnowCap icicles />
        {/* Chỉ Admin mới có lựa chọn Loại bài đăng đặc biệt */}
        {isAdmin && (
          <div className="mb-3 pb-3 border-b border-[#EFF8F8] flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPostMode("")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                postMode === ""
                  ? "bg-[#102848] text-white shadow-xs"
                  : "bg-[#F4FAFA] text-[#102848]/75 hover:bg-[#E6F7F8]"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Bài viết thường
            </button>
            <button
              type="button"
              onClick={() => setPostMode(ADMIN_POST_TYPES.UPDATE)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                postMode === ADMIN_POST_TYPES.UPDATE
                  ? "bg-[#4DC0C4] text-white shadow-xs"
                  : "bg-[#E6F7F8] text-[#0E7490] hover:bg-[#4DC0C4] hover:text-white"
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              Thông báo cập nhật
            </button>
            <button
              type="button"
              onClick={() => setPostMode(ADMIN_POST_TYPES.MAINTENANCE)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                postMode === ADMIN_POST_TYPES.MAINTENANCE
                  ? "bg-amber-500 text-white shadow-xs"
                  : "bg-amber-50 text-amber-800 hover:bg-amber-500 hover:text-white"
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              Thông báo bảo trì
            </button>
          </div>
        )}

        <div className="flex gap-3">
          <img
            src={currentUser?.avatarUrl || "/logo-mark.png"}
            alt={currentUser?.fullName || "User"}
            className="w-10 h-10 rounded-full object-cover shrink-0 ring-2 ring-[#E6F7F8]"
          />
          <div className="flex-1 min-w-0">
            <textarea
              ref={composerTextareaRef}
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                postMode === ADMIN_POST_TYPES.UPDATE
                  ? "Nhập nội dung thông báo cập nhật mới..."
                  : postMode === ADMIN_POST_TYPES.MAINTENANCE
                  ? "Nhập lịch trình và nội dung thông báo bảo trì..."
                  : `${currentUser?.fullName || "Bạn"} ơi, chia sẻ khoảnh khắc cùng mọi người... (gõ #hashtag nếu muốn gắn thẻ)`
              }
              className="w-full resize-none bg-white/80 border border-[#E6F3F4] rounded-xl px-3.5 py-2.5 text-sm text-[#102848] placeholder:text-[#102848]/45 focus:outline-none focus:border-[#4DC0C4] focus:bg-white transition"
            />

            {previews.length > 0 && (
              <div className="mt-3 grid grid-cols-3 sm:grid-cols-6 gap-2">
                {previews.map((src, i) => (
                  <div
                    key={src}
                    className="relative aspect-square rounded-xl overflow-hidden border border-[#DFF0F1] group"
                  >
                    <img
                      src={src}
                      alt={`Upload ${i + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeFile(i)}
                      className="absolute top-1 right-1 bg-[#102848]/80 text-white rounded-full p-1 hover:bg-red-500 transition cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EFF8F8]">
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleSelectFiles}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#E6F7F8] text-[#102848] hover:bg-[#4DC0C4] hover:text-white transition cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  Up ảnh ({files.length}/6)
                </button>

                {isAdmin && (
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#102848]/75 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={isPinned}
                      onChange={(e) => setIsPinned(e.target.checked)}
                      className="accent-[#4DC0C4] rounded"
                    />
                    Ghim bài
                  </label>
                )}
              </div>

              <button
                type="submit"
                disabled={posting || (!content.trim() && files.length === 0)}
                className={`btn-water-shimmer inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-white text-xs sm:text-sm font-extrabold shadow-sm transition transform active:scale-95 disabled:opacity-50 cursor-pointer ${
                  postMode === ADMIN_POST_TYPES.MAINTENANCE
                    ? "bg-amber-500 hover:bg-amber-600 shadow-amber-500/25"
                    : "bg-gradient-to-r from-[#188B93] to-[#4DC0C4] hover:brightness-105 shadow-[#4DC0C4]/30"
                }`}
              >
                <Send className="w-3.5 h-3.5" />
                {posting ? postingStatus || "Đang đăng..." : "Đăng bài"}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Dải Story / Reels ngang kiểu Facebook */}
      <StoriesReelStrip />

      {/* Bộ lọc động — chỉ hiện các loại thông báo & #hashtag thực sự đã được đăng */}
      {showFilterBar && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFilter({ kind: "all" })}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
              filter.kind === "all"
                ? "bg-[#102848] text-white shadow-sm"
                : "bg-white text-[#102848]/75 border border-[#DFF0F1] hover:border-[#4DC0C4]"
            }`}
          >
            Tất cả
          </button>

          {hasPinned && (
            <button
              type="button"
              onClick={() => setFilter({ kind: "pinned" })}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                filter.kind === "pinned"
                  ? "bg-[#102848] text-white shadow-sm"
                  : "bg-white text-[#102848]/75 border border-[#DFF0F1] hover:border-[#4DC0C4]"
              }`}
            >
              📌 Đã ghim
            </button>
          )}

          {hasUpdate && (
            <button
              type="button"
              onClick={() => setFilter({ kind: "update" })}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                filter.kind === "update"
                  ? "bg-[#4DC0C4] text-white shadow-sm"
                  : "bg-[#E6F7F8] text-[#0E7490] border border-[#BCE8EA] hover:border-[#4DC0C4]"
              }`}
            >
              📢 Thông báo cập nhật
            </button>
          )}

          {hasMaintenance && (
            <button
              type="button"
              onClick={() => setFilter({ kind: "maintenance" })}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                filter.kind === "maintenance"
                  ? "bg-amber-500 text-white shadow-sm"
                  : "bg-amber-50 text-amber-800 border border-amber-200 hover:border-amber-400"
              }`}
            >
              🛠️ Thông báo bảo trì
            </button>
          )}

          {dynamicHashtags.map((item) => {
            const active =
              filter.kind === "hashtag" && filter.key === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() =>
                  setFilter({
                    kind: "hashtag",
                    key: item.key,
                    label: item.tag,
                  })
                }
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-[#102848] text-white shadow-sm"
                    : "bg-white text-[#102848]/80 border border-[#DFF0F1] hover:border-[#4DC0C4]"
                }`}
              >
                #{item.tag}
              </button>
            );
          })}
        </div>
      )}

      {/* Danh sách bài viết */}
      <div className="space-y-4">
        {filteredPosts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#DFF0F1] p-10 text-center">
            <p className="text-sm text-[#102848]/60">
              Chưa có bài viết nào.
            </p>
          </div>
        ) : (
          filteredPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              author={userMap.get(post.authorId)}
              birthdayUser={
                post.birthdayUserId
                  ? userMap.get(post.birthdayUserId)
                  : undefined
              }
              currentUserId={currentUser?.id || ""}
              isAdmin={isAdmin}
              userMap={userMap}
              onToggleReaction={toggleReaction}
              onAddComment={addComment}
              onTogglePin={togglePinPost}
              onDelete={handleDeletePost}
              onOpenImage={setLightboxImage}
              onOpenBirthdayVideo={openBirthdayVideo}
              onClickHashtag={filterByHashtag}
              onOpenUser={openUserProfile}
            />
          ))
        )}
      </div>

      {/* Lightbox xem ảnh lớn */}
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#102848] text-xs font-bold hover:bg-[#E6F7F8] transition"
              >
                <Download className="w-4 h-4" />
                Tải ảnh
              </a>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-2 rounded-xl bg-white/15 text-white hover:bg-white/25 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={lightboxImage}
              alt="Preview"
              className="max-h-[80vh] w-auto rounded-2xl shadow-2xl object-contain bg-white/5"
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface PostCardProps {
  post: Post;
  author?: {
    id: string;
    fullName: string;
    avatarUrl: string;
    jobTitle: string;
  };
  birthdayUser?: {
    id: string;
    fullName: string;
    avatarUrl: string;
  };
  currentUserId: string;
  isAdmin: boolean;
  userMap: Map<string, { fullName: string; avatarUrl: string }>;
  onToggleReaction: (postId: string, emoji: ReactionType) => Promise<void>;
  onAddComment: (postId: string, content: string) => Promise<void>;
  onTogglePin: (postId: string) => Promise<void>;
  onDelete: (postId: string) => Promise<void>;
  onOpenImage: (url: string) => void;
  onOpenBirthdayVideo: (userId: string) => void;
  onClickHashtag: (tag: string) => void;
  onOpenUser: (userId: string) => void;
}

function PostCard({
  post,
  author,
  birthdayUser,
  currentUserId,
  isAdmin,
  userMap,
  onToggleReaction,
  onAddComment,
  onTogglePin,
  onDelete,
  onOpenImage,
  onOpenBirthdayVideo,
  onClickHashtag,
  onOpenUser,
}: PostCardProps) {
  const [showComments, setShowComments] = useState(post.comments.length > 0);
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
      className={`relative rounded-3xl overflow-hidden animate-card-enter ${
        isMaintenance
          ? "bg-gradient-to-b from-[#FFFDF2] to-white border border-amber-300 border-l-4 border-l-amber-500 shadow-md shadow-amber-500/8"
          : isUpdate
          ? "bg-gradient-to-b from-[#F2FBFC] to-white border border-[#B9E6E8] border-l-4 border-l-[#4DC0C4] shadow-md shadow-[#4DC0C4]/10"
          : "bento-card bento-card-hover pt-1.5"
      }`}
    >
      {!isUpdate && !isMaintenance && <NoelSnowCap variant="compact" />}
      {/* Dải banner hiển thị riêng biệt cho Thông báo cập nhật (Admin) */}
      {isUpdate && (
        <div className="bg-gradient-to-r from-[#102848] via-[#174868] to-[#3CB6BB] text-white px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide uppercase">
            <Megaphone className="w-4 h-4 text-[#F4D03F] shrink-0" />
            <span>Thông báo cập nhật</span>
          </div>
          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20">
            Cập nhật mới
          </span>
        </div>
      )}

      {/* Dải banner hiển thị riêng biệt cho Thông báo bảo trì (Admin) */}
      {isMaintenance && (
        <div className="bg-gradient-to-r from-amber-600 via-amber-500 to-orange-500 text-white px-4 sm:px-5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold tracking-wide uppercase">
            <Wrench className="w-4 h-4 shrink-0" />
            <span>Thông báo bảo trì hệ thống</span>
          </div>
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/20">
            <AlertTriangle className="w-3 h-3" />
            Lưu ý
          </span>
        </div>
      )}

      <div className="p-4 sm:p-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onOpenUser(post.authorId)}
              className="shrink-0 cursor-pointer"
            >
              <img
                src={author?.avatarUrl || "/logo-mark.png"}
                alt={author?.fullName || "Member"}
                className={`w-11 h-11 rounded-full object-cover ring-2 ${
                  isMaintenance
                    ? "ring-amber-300"
                    : isUpdate
                    ? "ring-[#4DC0C4]"
                    : "ring-[#E6F7F8]"
                }`}
              />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => onOpenUser(post.authorId)}
                  className="font-bold text-sm text-[#102848] hover:text-[#36A6AA] hover:underline transition cursor-pointer"
                >
                  {author?.fullName || "Thành viên An Viet Media"}
                </button>
                {post.isPinned && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FFF8DB] text-[#9A7400]">
                    <Pin className="w-3 h-3" /> Đã ghim
                  </span>
                )}
              </div>
              <p className="text-xs text-[#102848]/55 mt-0.5">
                {author?.jobTitle || "Thành viên"} •{" "}
                {formatRelativeTime(post.createdAt)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {isAdmin && (
              <button
                type="button"
                onClick={() => onTogglePin(post.id)}
                title={post.isPinned ? "Bỏ ghim" : "Ghim bài viết"}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  post.isPinned
                    ? "text-[#D4A000] bg-[#FFF8DB]"
                    : "text-[#102848]/40 hover:bg-[#F4FAFA] hover:text-[#102848]"
                }`}
              >
                <Pin className="w-4 h-4" />
              </button>
            )}
            {(isAdmin || post.authorId === currentUserId) && (
              <button
                type="button"
                onClick={() => onDelete(post.id)}
                title="Xóa bài viết"
                className="p-1.5 rounded-lg text-[#102848]/40 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Nội dung bài viết (tự highlight #hashtag có thể bấm lọc) */}
        <p
          className={`mt-3.5 text-sm leading-relaxed whitespace-pre-line ${
            isMaintenance
              ? "text-[#451A03] font-medium"
              : isUpdate
              ? "text-[#102848] font-medium"
              : "text-[#102848]"
          }`}
        >
          {renderContentWithHashtags(post.content, onClickHashtag)}
        </p>

        {/* Video sinh nhật đã được tạo & tải lên */}
        {post.birthdayVideoUrl && (
          <div className="mt-3.5 rounded-2xl overflow-hidden bg-[#0B1C33] border border-[#DFF0F1]">
            <video
              src={post.birthdayVideoUrl}
              controls
              playsInline
              preload="metadata"
              className="w-full max-h-[560px] bg-black"
            />
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#102848] text-white">
              <span className="text-xs font-semibold text-[#F4D03F] truncate">
                🎬 Video chúc mừng sinh nhật
                {birthdayUser ? ` • ${birthdayUser.fullName}` : ""}
              </span>
              <a
                href={post.birthdayVideoUrl}
                download
                target="_blank"
                rel="noreferrer"
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold transition"
              >
                <Download className="w-3.5 h-3.5" />
                Tải video
              </a>
            </div>
          </div>
        )}

        {/* Thẻ mở Studio Video Sinh Nhật */}
        {post.isBirthdayPost && birthdayUser && !post.birthdayVideoUrl && (
          <div className="mt-3.5 rounded-2xl overflow-hidden border border-[#4DC0C4]/40 bg-gradient-to-r from-[#102848] via-[#194464] to-[#4DC0C4] p-4 text-white flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center shrink-0">
                <Cake className="w-6 h-6 text-[#F4D03F]" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#F4D03F]">
                  🎬 TẠO VIDEO CHÚC MỪNG • AN VIET MEDIA
                </div>
                <div className="font-bold text-sm sm:text-base">
                  Happy Birthday {birthdayUser.fullName}!
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenBirthdayVideo(birthdayUser.id)}
              className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-[#102848] hover:bg-[#F4D03F] font-bold text-xs sm:text-sm shadow transition cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Mở Studio Video
            </button>
          </div>
        )}

        {/* Lưới ảnh thông minh */}
        {post.images.length > 0 && (
          <div
            className={`mt-3.5 grid gap-2 ${
              post.images.length === 1
                ? "grid-cols-1"
                : post.images.length === 2
                ? "grid-cols-2"
                : "grid-cols-2 sm:grid-cols-3"
            }`}
          >
            {post.images.map((url, idx) => (
              <button
                key={`${post.id}-img-${idx}`}
                type="button"
                onClick={() => onOpenImage(url)}
                className={`relative overflow-hidden rounded-xl border border-[#E6F3F4] group cursor-pointer ${
                  post.images.length === 1 ? "max-h-[420px]" : "aspect-[4/3]"
                }`}
              >
                <img
                  src={url}
                  alt={`Ảnh bài viết ${idx + 1}`}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition duration-300"
                />
              </button>
            ))}
          </div>
        )}

        {/* Thanh cảm xúc & bình luận */}
        <div className="mt-4 pt-3 border-t border-[#EFF8F8] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {REACTIONS.map((r) => {
              const count = post.reactions.filter(
                (x) => x.emoji === r.key
              ).length;
              const active = post.reactions.some(
                (x) => x.emoji === r.key && x.userId === currentUserId
              );
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => onToggleReaction(post.id, r.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all duration-200 active:scale-115 cursor-pointer ${
                    active
                      ? "bg-gradient-to-r from-[#E2F6F7] to-[#D2F0F2] text-[#0E7490] ring-1 ring-[#4DC0C4] shadow-2xs"
                      : "bg-[#F5FBFB] text-[#102848]/70 hover:bg-[#E6F7F8] hover:-translate-y-0.5"
                  }`}
                >
                  <span className="text-sm leading-none">{r.icon}</span>
                  {count > 0 && <span>{count}</span>}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowComments((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102848]/70 hover:text-[#36A6AA] transition cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            {post.comments.length} bình luận
          </button>
        </div>

        {/* Khu vực bình luận */}
        {showComments && (
          <div className="mt-3 pt-3 border-t border-[#EFF8F8] space-y-2.5">
            {post.comments.map((c) => {
              const cAuthor = userMap.get(c.authorId);
              return (
                <div key={c.id} className="flex items-start gap-2.5">
                  <img
                    src={cAuthor?.avatarUrl || "/logo-mark.png"}
                    alt={cAuthor?.fullName || "User"}
                    className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5"
                  />
                  <div className="bg-[#F4FAFA] rounded-xl px-3 py-2 flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#102848]">
                        {cAuthor?.fullName || "Thành viên"}
                      </span>
                      <span className="text-[11px] text-[#102848]/45">
                        {formatRelativeTime(c.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#102848]/90 mt-0.5">
                      {c.content}
                    </p>
                  </div>
                </div>
              );
            })}

            <form
              onSubmit={submitComment}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Viết bình luận..."
                className="flex-1 bg-[#F8FDFD] border border-[#DFF0F1] rounded-xl px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
              />
              <button
                type="submit"
                disabled={!commentText.trim()}
                className="p-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white disabled:opacity-40 transition cursor-pointer"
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
