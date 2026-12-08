"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { formatRelativeTime } from "@/lib/birthdays";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import { StoryItem } from "@/types";
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  ImagePlus,
  Play,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";

const STORY_TTL_MS = 24 * 60 * 60 * 1000;

function getRemainingStoryBadge(
  story: StoryItem,
  nowMs: number
): { active: boolean; label: string } {
  const createdMs = Date.parse(story.createdAt);
  const expMs = Number.isFinite(createdMs)
    ? Math.min(createdMs + STORY_TTL_MS, Date.parse(story.expiresAt) || createdMs + STORY_TTL_MS)
    : Date.parse(story.expiresAt);

  if (!Number.isFinite(expMs) || expMs <= nowMs) {
    return { active: false, label: "Đã lưu kho" };
  }

  const diffMin = Math.max(1, Math.ceil((expMs - nowMs) / 60000));
  if (diffMin >= 60) {
    return { active: true, label: `Còn ${Math.floor(diffMin / 60)}h` };
  }
  return { active: true, label: `Còn ${diffMin}p` };
}

export function StoriesReelStrip() {
  const {
    currentUser,
    users,
    stories,
    myStories,
    createStory,
    deleteStory,
    openUserProfile,
  } = useApp();
  const { confirm, toast } = useUi();

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showCreate, setShowCreate] = useState(false);
  const [showMyArchive, setShowMyArchive] = useState(false);
  const [archiveFilter, setArchiveFilter] = useState<
    "all" | "active" | "expired"
  >("all");

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewType, setPreviewType] = useState<"image" | "video">("image");
  const [caption, setCaption] = useState("");
  const [uploading, setUploading] = useState(false);

  // Viewer chung cho cả dải Tin 24h ngoài Bảng tin lẫn Kho tin cá nhân
  const [viewerList, setViewerList] = useState<StoryItem[]>([]);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  // Kiểm tra thời hạn 24 tiếng liên tục để tin quá 24h tự động rời khỏi Bảng tin
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  // Chỉ hiển thị các Tin đang còn trong hạn 24 tiếng
  const activePublicStories = useMemo(
    () => stories.filter((s) => getRemainingStoryBadge(s, nowMs).active),
    [stories, nowMs]
  );

  const filteredMyArchive = useMemo(() => {
    return myStories.filter((s) => {
      const state = getRemainingStoryBadge(s, nowMs);
      if (archiveFilter === "active") return state.active;
      if (archiveFilter === "expired") return !state.active;
      return true;
    });
  }, [myStories, archiveFilter, nowMs]);

  function scrollByDir(dir: -1 | 1) {
    scrollerRef.current?.scrollBy({ left: dir * 320, behavior: "smooth" });
  }

  function openStoryViewer(list: StoryItem[], idx: number) {
    setViewerList(list);
    setViewerIndex(idx);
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
      toast(
        "Đã đăng tin 24h! Sau 24 tiếng tin sẽ tự lưu vào Kho tin của bạn.",
        "success"
      );
      closeCreateModal();
    } catch (err) {
      toast(errorMessage(err, "Không thể đăng tin."), "error");
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteStory(storyId: string) {
    const ok = await confirm({
      title: "Xóa vĩnh viễn tin này?",
      message: "Tin sẽ bị xóa khỏi cả Bảng tin 24h và Kho lưu trữ cá nhân của bạn.",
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
    viewerIndex !== null ? viewerList[viewerIndex] || null : null;
  const activeAuthor = activeItem ? userMap.get(activeItem.authorId) : null;

  return (
    <div className="space-y-2">
      {/* Thanh tiêu đề nhỏ + Nút mở nhanh Kho lưu trữ tin đã đăng */}
      <div className="flex items-center justify-between px-1">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#102848]/75">
          <Clock className="w-3.5 h-3.5 text-[#36A6AA]" />
          <span>Tin nhanh 24 giờ ({activePublicStories.length})</span>
        </span>

        <button
          type="button"
          onClick={() => setShowMyArchive(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 hover:bg-[#E6F7F8] border border-[#D8ECEE] text-[11px] font-extrabold text-[#0E7490] shadow-2xs transition cursor-pointer"
        >
          <Archive className="w-3.5 h-3.5" />
          <span>Kho tin của tôi ({myStories.length})</span>
        </button>
      </div>

      <div className="relative group/strip">
        {/* Thanh cuộn ngang Tin 24h */}
        <div
          ref={scrollerRef}
          className="flex gap-2.5 overflow-x-auto pb-1.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {/* Thẻ đầu tiên: Tạo tin 24h mới */}
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="relative shrink-0 w-[116px] sm:w-[126px] h-[196px] sm:h-[208px] rounded-3xl overflow-hidden bento-card hover:-translate-y-1 hover:shadow-lg transition-all duration-300 flex flex-col cursor-pointer group"
          >
            <div className="h-[70%] w-full overflow-hidden bg-[#E6F7F8]">
              <img
                src={currentUser?.avatarUrl || "/logo-mark.png"}
                alt={currentUser?.fullName || "Tạo tin"}
                className="w-full h-full object-cover group-hover:scale-108 transition duration-500"
              />
            </div>
            <div className="relative flex-1 bg-white flex flex-col items-center justify-end pb-2.5 px-2">
              <span className="absolute -top-5 w-10 h-10 rounded-full bg-gradient-to-br from-[#198E96] to-[#4DC0C4] group-hover:scale-110 text-white border-4 border-white shadow-md flex items-center justify-center transition-transform duration-200">
                <Plus className="w-5 h-5 stroke-[2.5]" />
              </span>
              <span className="text-xs font-extrabold text-[#102848]">
                Tạo tin 24h
              </span>
              <span className="text-[9.5px] font-semibold text-[#102848]/45">
                Tự lưu vào kho
              </span>
            </div>
          </button>

          {/* Các thẻ Tin đang hoạt động trong 24 giờ */}
          {activePublicStories.length === 0 ? (
            <div
              onClick={() => setShowCreate(true)}
              className="flex-1 min-w-[210px] h-[196px] sm:h-[208px] rounded-3xl border border-dashed border-[#CBE5E7] bg-white/65 hover:bg-white/90 transition p-4 flex flex-col items-center justify-center text-center cursor-pointer"
            >
              <Film className="w-7 h-7 text-[#4DC0C4] mb-2" />
              <p className="text-xs font-extrabold text-[#102848]">
                Chưa có tin mới trong 24 giờ qua
              </p>
              <p className="text-[11px] text-[#102848]/55 mt-1 max-w-[220px]">
                Đăng khoảnh khắc ngắn — hiển thị 24 tiếng ngoài Bảng tin rồi tự
                lưu vào kho cá nhân của bạn!
              </p>
            </div>
          ) : (
            activePublicStories.map((item, idx) => {
              const author = userMap.get(item.authorId);
              const badge = getRemainingStoryBadge(item, nowMs);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openStoryViewer(activePublicStories, idx)}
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
                      alt={item.caption || "Story"}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  )}

                  <div className="absolute inset-0 bg-gradient-to-b from-[#102848]/45 via-transparent to-[#102848]/88" />

                  {/* Avatar góc trên trái */}
                  <div className="absolute top-2.5 left-2.5">
                    <img
                      src={author?.avatarUrl || "/logo-mark.png"}
                      alt={author?.fullName || "User"}
                      className="w-9 h-9 rounded-full object-cover ring-[2.5px] ring-[#4DC0C4] bg-white shadow"
                    />
                  </div>

                  {/* Nhãn thời gian còn lại trong 24h */}
                  <span className="absolute top-2.5 right-2 px-1.5 py-0.5 rounded-full bg-black/50 backdrop-blur-xs text-[9.5px] font-bold text-white flex items-center gap-0.5">
                    {item.mediaType === "video" && (
                      <Play className="w-2.5 h-2.5 fill-current mr-0.5" />
                    )}
                    {badge.label}
                  </span>

                  <div className="absolute bottom-2.5 inset-x-2.5">
                    <p className="text-[11px] font-bold text-white leading-tight line-clamp-2 drop-shadow">
                      {author?.fullName || "An Viet Media"}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Nút cuộn trái/phải */}
        {activePublicStories.length > 3 && (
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
      </div>

      {/* Modal Tạo Tin 24h mới */}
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
              <div>
                <h3 className="text-lg font-extrabold text-[#102848] flex items-center gap-2">
                  <Film className="w-5 h-5 text-[#4DC0C4]" />
                  Đăng Tin nhanh 24 giờ
                </h3>
                <p className="text-[11px] text-[#102848]/55 mt-0.5">
                  Hiển thị 24 tiếng trên Bảng tin, sau đó tự lưu vào Kho tin cá
                  nhân của bạn
                </p>
              </div>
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
                className="px-4 py-2 rounded-full border border-[#DFF0F1] text-xs font-semibold text-[#102848] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={uploading || !selectedFile}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#188B93] to-[#4DC0C4] hover:brightness-105 text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {uploading ? "Đang đăng..." : "Đăng tin 24h"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Kho Lưu Trữ Tin Đã Đăng Của Cá Nhân */}
      {showMyArchive && (
        <div
          className="fixed inset-0 z-50 bg-[#102848]/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowMyArchive(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl border border-[#DFF0F1]"
          >
            <div className="px-5 py-4 bg-gradient-to-r from-[#102848] to-[#1E5B70] text-white flex items-center justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-base font-extrabold flex items-center gap-2">
                  <Archive className="w-4.5 h-4.5 text-[#F4D03F]" />
                  <span>Kho tin đã đăng của bạn</span>
                </h3>
                <p className="text-[11px] text-white/75 mt-0.5">
                  Chỉ mình bạn xem lại được các tin đã hết hạn sau 24 giờ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMyArchive(false)}
                className="p-1.5 rounded-xl bg-white/12 hover:bg-white/25 text-white cursor-pointer"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-[#EFF8F8] flex flex-wrap items-center justify-between gap-2 bg-[#F8FCFC] shrink-0">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: "all", label: `Tất cả (${myStories.length})` },
                    {
                      id: "active",
                      label: `Đang hiện 24h (${
                        myStories.filter(
                          (s) => getRemainingStoryBadge(s, nowMs).active
                        ).length
                      })`,
                    },
                    {
                      id: "expired",
                      label: `Đã lưu kho (${
                        myStories.filter(
                          (s) => !getRemainingStoryBadge(s, nowMs).active
                        ).length
                      })`,
                    },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setArchiveFilter(t.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer ${
                      archiveFilter === t.id
                        ? "bg-[#102848] text-white"
                        : "bg-white border border-[#DFF0F1] text-[#102848]/70 hover:border-[#4DC0C4]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {currentUser && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMyArchive(false);
                    openUserProfile(currentUser.id);
                  }}
                  className="text-xs font-bold text-[#0E7490] hover:underline cursor-pointer"
                >
                  Mở trong Trang cá nhân →
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {filteredMyArchive.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <Archive className="w-8 h-8 text-[#4DC0C4]/60 mx-auto" />
                  <p className="text-sm font-bold text-[#102848]/70">
                    Chưa có tin nào trong mục này
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {filteredMyArchive.map((s, idx) => {
                    const st = getRemainingStoryBadge(s, nowMs);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => openStoryViewer(filteredMyArchive, idx)}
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
                            alt={s.caption || "Archived story"}
                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/80" />
                        <span
                          className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold ${
                            st.active
                              ? "bg-emerald-500 text-white"
                              : "bg-black/65 text-amber-200 border border-amber-300/30"
                          }`}
                        >
                          {st.label}
                        </span>
                        <div className="absolute bottom-2 inset-x-2 text-white">
                          {s.caption && (
                            <p className="text-[11px] font-semibold line-clamp-1">
                              {s.caption}
                            </p>
                          )}
                          <p className="text-[9.5px] text-white/75">
                            {new Date(s.createdAt).toLocaleDateString("vi-VN", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Story / Archive Viewer */}
      {activeItem && viewerIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1C33]/92 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setViewerIndex(null)}
        >
          <div
            className="relative w-full max-w-md h-[82vh] max-h-[760px] rounded-3xl overflow-hidden bg-black shadow-2xl border border-white/10 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Thanh tiến trình trên đầu */}
            <div className="absolute top-3 inset-x-3 z-20 flex gap-1">
              {viewerList.slice(0, 14).map((it, i) => (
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

            {/* Header người đăng + trạng thái hạn 24h */}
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
                  <div className="text-[10px] text-white/80 flex items-center gap-1.5">
                    <span>{formatRelativeTime(activeItem.createdAt)}</span>
                    <span>•</span>
                    <span className="text-[#8AF3F7] font-bold">
                      {getRemainingStoryBadge(activeItem, nowMs).label}
                    </span>
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1.5">
                {(currentUser?.role === "admin" ||
                  activeItem.authorId === currentUser?.id) && (
                  <button
                    type="button"
                    onClick={() => handleDeleteStory(activeItem.id)}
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

            {activeItem.caption && (
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-5 pt-10 text-white text-xs sm:text-sm leading-relaxed">
                {activeItem.caption}
              </div>
            )}

            {viewerIndex > 0 && (
              <button
                type="button"
                onClick={() => setViewerIndex(viewerIndex - 1)}
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white/20 hover:bg-white/35 text-white flex items-center justify-center backdrop-blur-xs cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            {viewerIndex < viewerList.length - 1 && (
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
