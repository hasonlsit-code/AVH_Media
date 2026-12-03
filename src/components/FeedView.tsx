"use client";

import React, { useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import { formatRelativeTime, getSortedBirthdays } from "@/lib/birthdays";
import { Post, PostTag, ReactionType } from "@/types";
import {
  Cake,
  Download,
  ImagePlus,
  MessageCircle,
  Pin,
  Play,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

const TAGS: PostTag[] = [
  "ThôngBáo",
  "HậuTrường",
  "SảnPhẩm",
  "ĐờiSống",
  "SinhNhật",
];

const REACTIONS: { key: ReactionType; icon: string; label: string }[] = [
  { key: "heart", icon: "❤️", label: "Thích" },
  { key: "fire", icon: "🔥", label: "Cháy" },
  { key: "party", icon: "🎉", label: "Chúc mừng" },
  { key: "laugh", icon: "😂", label: "Haha" },
];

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
  } = useApp();

  const [content, setContent] = useState("");
  const [tag, setTag] = useState<PostTag>("HậuTrường");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [isPinned, setIsPinned] = useState(false);
  const [posting, setPosting] = useState(false);
  const [postingStatus, setPostingStatus] = useState("");
  const { confirm, toast } = useUi();

  const [filter, setFilter] = useState<"all" | "pinned" | PostTag>("all");
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const userMap = useMemo(() => {
    const m = new Map(users.map((u) => [u.id, u]));
    return m;
  }, [users]);

  const sortedBirthdays = useMemo(() => getSortedBirthdays(users), [users]);
  const todayBirthdays = useMemo(
    () => sortedBirthdays.filter((b) => b.isToday),
    [sortedBirthdays]
  );

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...posts]
      .filter((p) => {
        if (filter === "pinned") return Boolean(p.isPinned);
        if (filter !== "all") return p.tag === filter;
        return true;
      })
      .filter((p) => {
        if (!q) return true;
        const author = userMap.get(p.authorId);
        return (
          p.content.toLowerCase().includes(q) ||
          p.tag.toLowerCase().includes(q) ||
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
    // Cho phép chọn lại cùng 1 file sau khi xóa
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

    const summary = [
      `#${tag}`,
      files.length > 0 ? `${files.length} ảnh` : null,
      isPinned ? "ghim lên đầu" : null,
    ]
      .filter(Boolean)
      .join(" • ");
    const ok = await confirm({
      title: "Đăng bài viết này?",
      message: (
        <>
          Bài viết sẽ hiển thị cho toàn bộ thành viên An Viet Media.
          <span className="block mt-1 font-semibold text-[#102848]">
            {summary}
          </span>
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
        tag,
        files,
        isPinned,
        onUploadProgress: (done, total) =>
          setPostingStatus(`Đang tải ảnh ${done}/${total}...`),
      });
      setContent("");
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

  return (
    <div className="space-y-5">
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

      {/* Khung đăng bài nhanh & Up nhiều ảnh */}
      <form
        onSubmit={handlePublish}
        className="bg-white rounded-2xl border border-[#DFF0F1] p-4 sm:p-5 shadow-sm"
      >
        <div className="flex gap-3">
          <img
            src={currentUser?.avatarUrl || "/logo-mark.png"}
            alt={currentUser?.fullName || "User"}
            className="w-10 h-10 rounded-full object-cover shrink-0 ring-2 ring-[#E6F7F8]"
          />
          <div className="flex-1 min-w-0">
            <textarea
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={`${currentUser?.fullName || "Bạn"} ơi, chia sẻ tin tức, hậu trường hoặc ảnh đẹp cùng team An Viet Media...`}
              className="w-full resize-none bg-[#F8FDFD] border border-[#E6F3F4] rounded-xl px-3.5 py-2.5 text-sm text-[#102848] placeholder:text-[#102848]/45 focus:outline-none focus:border-[#4DC0C4] focus:bg-white transition"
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
              <div className="flex flex-wrap items-center gap-2">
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

                <select
                  value={tag}
                  onChange={(e) => setTag(e.target.value as PostTag)}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#DFF0F1] bg-white text-[#102848] focus:outline-none focus:border-[#4DC0C4]"
                >
                  {TAGS.map((t) => (
                    <option key={t} value={t}>
                      #{t}
                    </option>
                  ))}
                </select>

                {currentUser?.role === "admin" && (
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
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs sm:text-sm font-bold shadow-sm shadow-[#4DC0C4]/25 transition disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {posting ? postingStatus || "Đang đăng..." : "Đăng bài"}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Bộ lọc nhanh */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: "all", label: "Tất cả" },
            { id: "pinned", label: "📌 Đã ghim" },
            ...TAGS.map((t) => ({ id: t, label: `#${t}` })),
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
              filter === item.id
                ? "bg-[#102848] text-white shadow-sm"
                : "bg-white text-[#102848]/75 border border-[#DFF0F1] hover:border-[#4DC0C4] hover:text-[#102848]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Danh sách bài viết */}
      <div className="space-y-4">
        {filteredPosts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#DFF0F1] p-10 text-center">
            <p className="text-sm text-[#102848]/60">
              Chưa có bài viết nào phù hợp bộ lọc hiện tại.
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
              isAdmin={currentUser?.role === "admin"}
              userMap={userMap}
              onToggleReaction={toggleReaction}
              onAddComment={addComment}
              onTogglePin={togglePinPost}
              onDelete={handleDeletePost}
              onOpenImage={setLightboxImage}
              onOpenBirthdayVideo={openBirthdayVideo}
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
}: PostCardProps) {
  const [showComments, setShowComments] = useState(post.comments.length > 0);
  const [commentText, setCommentText] = useState("");

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim()) return;
    await onAddComment(post.id, commentText);
    setCommentText("");
    setShowComments(true);
  }

  return (
    <article className="bg-white rounded-2xl border border-[#DFF0F1] p-4 sm:p-5 shadow-sm hover:shadow-md hover:shadow-[#102848]/5 transition">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={author?.avatarUrl || "/logo-mark.png"}
            alt={author?.fullName || "Member"}
            className="w-11 h-11 rounded-full object-cover ring-2 ring-[#E6F7F8] shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-sm text-[#102848]">
                {author?.fullName || "Thành viên An Viet Media"}
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#E6F7F8] text-[#102848]">
                #{post.tag}
              </span>
              {post.isPinned && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#FFF8DB] text-[#9A7400]">
                  <Pin className="w-3 h-3" /> Đã ghim
                </span>
              )}
            </div>
            <p className="text-xs text-[#102848]/55 mt-0.5">
              {author?.jobTitle || "Media Team"} •{" "}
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

      {/* Nội dung */}
      <p className="mt-3.5 text-sm leading-relaxed text-[#102848] whitespace-pre-line">
        {post.content}
      </p>

      {/* Video sinh nhật đã được tạo & tải lên → phát ngay trong bài viết */}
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

      {/* Thẻ mở Studio Video Sinh Nhật (bài tự động chưa có video) */}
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
            const count = post.reactions.filter((x) => x.emoji === r.key).length;
            const active = post.reactions.some(
              (x) => x.emoji === r.key && x.userId === currentUserId
            );
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => onToggleReaction(post.id, r.key)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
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

          <form onSubmit={submitComment} className="flex items-center gap-2 pt-1">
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
    </article>
  );
}
