"use client";

import React, { useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { formatRelativeTime } from "@/lib/birthdays";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import {
  ChevronLeft,
  ChevronRight,
  Film,
  ImagePlus,
  Play,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";

interface ReelDisplayItem {
  id: string;
  isRealStory: boolean;
  authorId: string;
  mediaUrl: string;
  mediaType: "image" | "video";
  caption: string;
  createdAt: string;
}

export function StoriesReelStrip() {
  const {
    currentUser,
    users,
    stories,
    posts,
    createStory,
    deleteStory,
    openUserProfile,
  } = useApp();
  const { confirm, toast } = useUi();

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewType, setPreviewType] = useState<"image" | "video">("image");
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);

  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  // Kết hợp Story/Reel thật + các khoảnh khắc ảnh/video nổi bật gần đây từ bài viết
  const reelItems = useMemo<ReelDisplayItem[]>(() => {
    const items: ReelDisplayItem[] = stories.map((s) => ({
      id: s.id,
      isRealStory: true,
      authorId: s.authorId,
      mediaUrl: s.mediaUrl,
      mediaType: s.mediaType,
      caption: s.caption,
      createdAt: s.createdAt,
    }));

    const seenUrls = new Set(items.map((i) => i.mediaUrl));

    for (const p of posts) {
      if (items.length >= 14) break;
      if (p.birthdayVideoUrl && !seenUrls.has(p.birthdayVideoUrl)) {
        seenUrls.add(p.birthdayVideoUrl);
        items.push({
          id: `post-vid-${p.id}`,
          isRealStory: false,
          authorId: p.authorId,
          mediaUrl: p.birthdayVideoUrl,
          mediaType: "video",
          caption: p.content,
          createdAt: p.createdAt,
        });
      } else if (p.images[0] && !seenUrls.has(p.images[0])) {
        seenUrls.add(p.images[0]);
        items.push({
          id: `post-img-${p.id}`,
          isRealStory: false,
          authorId: p.authorId,
          mediaUrl: p.images[0],
          mediaType: "image",
          caption: p.content,
          createdAt: p.createdAt,
        });
      }
    }

    return items;
  }, [stories, posts]);

  function scrollByDir(dir: -1 | 1) {
    scrollerRef.current?.scrollBy({ left: dir * 320, behavior: "smooth" });
  }

  function handlePickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const isVideo = f.type.startsWith("video/");
    const isImage = f.type.startsWith("image/");
    if (!isVideo && !isImage) {
      toast("Vui lòng chọn file ảnh hoặc video.", "error");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(f);
    setPreviewType(isVideo ? "video" : "image");
    setPreviewUrl(URL.createObjectURL(f));
  }

  function closeCreateModal() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setCaption("");
    setShowCreate(false);
  }

  async function handleSubmitStory(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      toast("Vui lòng chọn ảnh hoặc video để đăng tin.", "error");
      return;
    }
    setUploading(true);
    try {
      await createStory(selectedFile, caption);
      toast("Đã đăng tin lên bảng Reel!", "success");
      closeCreateModal();
    } catch (err) {
      toast(errorMessage(err, "Không thể đăng tin."), "error");
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteActiveStory(storyId: string) {
    const ok = await confirm({
      title: "Xóa tin này?",
      message: "Tin sẽ bị gỡ khỏi thanh Reel ngay lập tức.",
      confirmText: "Xóa tin",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deleteStory(storyId);
      setViewerIndex(null);
      toast("Đã xóa tin.", "success");
    } catch (err) {
      toast(errorMessage(err, "Không thể xóa tin."), "error");
    }
  }

  const activeItem =
    viewerIndex !== null ? reelItems[viewerIndex] || null : null;
  const activeAuthor = activeItem ? userMap.get(activeItem.authorId) : null;

  return (
    <div className="relative group/strip">
      {/* Thanh cuộn ngang kiểu Facebook Stories / Reels */}
      <div
        ref={scrollerRef}
        className="flex gap-2.5 overflow-x-auto pb-1.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {/* Thẻ đầu tiên: Tạo tin mới */}
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="relative shrink-0 w-[116px] sm:w-[126px] h-[196px] sm:h-[208px] rounded-3xl overflow-hidden bento-card hover:-translate-y-1 hover:shadow-lg transition-all duration-300 flex flex-col cursor-pointer group"
        >
          <div className="h-[72%] w-full overflow-hidden bg-[#E6F7F8]">
            <img
              src={currentUser?.avatarUrl || "/logo-mark.png"}
              alt={currentUser?.fullName || "Tạo tin"}
              className="w-full h-full object-cover group-hover:scale-108 transition duration-500"
            />
          </div>
          <div className="relative flex-1 bg-white flex flex-col items-center justify-end pb-3 px-2">
            <span className="absolute -top-5 w-10 h-10 rounded-full bg-gradient-to-br from-[#198E96] to-[#4DC0C4] group-hover:scale-110 text-white border-4 border-white shadow-md flex items-center justify-center transition-transform duration-200">
              <Plus className="w-5 h-5 stroke-[2.5]" />
            </span>
            <span className="text-xs font-extrabold text-[#102848]">
              Tạo tin
            </span>
          </div>
        </button>

        {/* Các thẻ Reel / Story dọc */}
        {reelItems.map((item, idx) => {
          const author = userMap.get(item.authorId);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setViewerIndex(idx)}
              className="relative shrink-0 w-[116px] sm:w-[126px] h-[196px] sm:h-[208px] rounded-3xl overflow-hidden bg-[#102848] border border-white/80 shadow-sm hover:-translate-y-1 hover:shadow-xl transition-all duration-300 cursor-pointer group text-left"
            >
              {item.mediaType === "video" ? (
                <video
                  src={item.mediaUrl}
                  muted
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
              ) : (
                <img
                  src={item.mediaUrl}
                  alt={item.caption || "Reel"}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
              )}

              {/* Gradient phủ tối nhẹ để chữ & avatar nổi bật */}
              <div className="absolute inset-0 bg-gradient-to-b from-[#102848]/35 via-transparent to-[#102848]/85" />

              {/* Avatar góc trên trái có vòng xanh đặc trưng */}
              <div className="absolute top-2.5 left-2.5">
                <img
                  src={author?.avatarUrl || "/logo-mark.png"}
                  alt={author?.fullName || "User"}
                  className="w-9 h-9 rounded-full object-cover ring-[3px] ring-[#4DC0C4] bg-white shadow"
                />
              </div>

              {/* Icon Play nếu là Video Reel */}
              {item.mediaType === "video" && (
                <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-black/45 text-white flex items-center justify-center backdrop-blur-xs">
                  <Play className="w-3 h-3 fill-current ml-0.5" />
                </span>
              )}

              {/* Tên người đăng ở đáy thẻ */}
              <div className="absolute bottom-2.5 inset-x-2.5">
                <p className="text-[11px] font-bold text-white leading-tight line-clamp-2 drop-shadow">
                  {author?.fullName || "An Viet Media"}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Nút cuộn trái/phải kiểu Facebook */}
      {reelItems.length > 3 && (
        <>
          <button
            type="button"
            onClick={() => scrollByDir(-1)}
            className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 hover:bg-white text-[#102848] shadow-lg border border-[#DFF0F1] items-center justify-center opacity-0 group-hover/strip:opacity-100 transition cursor-pointer"
            aria-label="Cuộn trái"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => scrollByDir(1)}
            className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 hover:bg-white text-[#102848] shadow-lg border border-[#DFF0F1] items-center justify-center opacity-90 hover:opacity-100 transition cursor-pointer"
            aria-label="Cuộn phải"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      {/* Modal Tạo Tin / Reel mới */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 bg-[#102848]/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closeCreateModal}
        >
          <form
            onSubmit={handleSubmitStory}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#DFF0F1] space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[#102848] flex items-center gap-2">
                <Film className="w-5 h-5 text-[#4DC0C4]" />
                Tạo Tin / Reel mới
              </h3>
              <button
                type="button"
                onClick={closeCreateModal}
                className="p-1.5 rounded-xl hover:bg-[#F4FAFA] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              onChange={handlePickFile}
              className="hidden"
            />

            {previewUrl ? (
              <div className="relative rounded-2xl overflow-hidden bg-[#0B1C33] aspect-[9/12] max-h-80 mx-auto">
                {previewType === "video" ? (
                  <video
                    src={previewUrl}
                    controls
                    playsInline
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="w-full h-full object-cover"
                  />
                )}
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-white/90 text-[#102848] text-xs font-bold shadow cursor-pointer"
                >
                  Đổi file
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full h-56 rounded-2xl border-2 border-dashed border-[#BDE4E6] bg-[#F4FAFA] hover:border-[#4DC0C4] transition flex flex-col items-center justify-center gap-2.5 cursor-pointer"
              >
                <span className="w-12 h-12 rounded-2xl bg-[#E6F7F8] text-[#4DC0C4] flex items-center justify-center">
                  <ImagePlus className="w-6 h-6" />
                </span>
                <span className="text-sm font-bold text-[#102848]">
                  Chọn ảnh hoặc video ngắn
                </span>
                <span className="text-xs text-[#102848]/55">
                  JPG, PNG, WebP, MP4, WebM
                </span>
              </button>
            )}

            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Thêm chú thích ngắn..."
              maxLength={180}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFF0F1] bg-[#F9FDFD] text-sm focus:outline-none focus:border-[#4DC0C4] focus:bg-white"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeCreateModal}
                className="px-4 py-2 rounded-xl border border-[#DFF0F1] text-xs font-semibold text-[#102848] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={uploading || !selectedFile}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {uploading ? "Đang đăng..." : "Đăng tin"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fullscreen Story / Reel Viewer */}
      {activeItem && viewerIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1C33]/92 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setViewerIndex(null)}
        >
          <div
            className="relative w-full max-w-md h-[82vh] max-h-[760px] rounded-3xl overflow-hidden bg-black shadow-2xl border border-white/10 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Thanh tiến trình nhỏ trên đầu */}
            <div className="absolute top-3 inset-x-3 z-20 flex gap-1">
              {reelItems.slice(0, 12).map((it, i) => (
                <div
                  key={it.id}
                  className={`h-1 flex-1 rounded-full ${
                    i === viewerIndex
                      ? "bg-[#4DC0C4]"
                      : i < viewerIndex
                      ? "bg-white/75"
                      : "bg-white/25"
                  }`}
                />
              ))}
            </div>

            {/* Header người đăng */}
            <div className="absolute top-6 inset-x-4 z-20 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setViewerIndex(null);
                  openUserProfile(activeItem.authorId);
                }}
                className="flex items-center gap-2.5 text-left cursor-pointer"
              >
                <img
                  src={activeAuthor?.avatarUrl || "/logo-mark.png"}
                  alt={activeAuthor?.fullName || "User"}
                  className="w-9 h-9 rounded-full object-cover ring-2 ring-[#4DC0C4]"
                />
                <div>
                  <div className="text-xs font-bold text-white drop-shadow">
                    {activeAuthor?.fullName || "An Viet Media"}
                  </div>
                  <div className="text-[10px] text-white/75">
                    {formatRelativeTime(activeItem.createdAt)}
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1.5">
                {activeItem.isRealStory &&
                  (currentUser?.role === "admin" ||
                    activeItem.authorId === currentUser?.id) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteActiveStory(activeItem.id)}
                      className="p-2 rounded-full bg-black/45 text-white hover:bg-red-500 transition cursor-pointer"
                      title="Xóa tin"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setViewerIndex(null)}
                  className="p-2 rounded-full bg-black/45 text-white hover:bg-white/20 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Media chính */}
            <div className="flex-1 flex items-center justify-center bg-black">
              {activeItem.mediaType === "video" ? (
                <video
                  key={activeItem.id}
                  src={activeItem.mediaUrl}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <img
                  src={activeItem.mediaUrl}
                  alt={activeItem.caption}
                  className="w-full h-full object-contain"
                />
              )}
            </div>

            {/* Chú thích đáy */}
            {activeItem.caption && (
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-5 pt-10 text-white text-xs sm:text-sm leading-relaxed">
                {activeItem.caption}
              </div>
            )}

            {/* Điều hướng Prev / Next */}
            {viewerIndex > 0 && (
              <button
                type="button"
                onClick={() => setViewerIndex(viewerIndex - 1)}
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/20 hover:bg-white/35 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            {viewerIndex < reelItems.length - 1 && (
              <button
                type="button"
                onClick={() => setViewerIndex(viewerIndex + 1)}
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/20 hover:bg-white/35 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer"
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
