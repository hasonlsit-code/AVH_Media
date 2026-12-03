"use client";

import React, { useMemo, useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { formatRelativeTime } from "@/lib/birthdays";
import {
  collectDynamicHashtags,
  extractHashtags,
  postHasHashtag,
} from "@/lib/hashtags";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import { Download, ImagePlus, Images, X } from "lucide-react";

interface GalleryItem {
  id: string;
  url: string;
  postId: string;
  caption: string;
  hashtags: string[];
  authorName: string;
  authorAvatar: string;
  createdAt: string;
}

export function GalleryView() {
  const { posts, users, createPost } = useApp();
  const { toast } = useUi();
  const [selectedHashtag, setSelectedHashtag] = useState<string>("all");
  const [activePhoto, setActivePhoto] = useState<GalleryItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const userMap = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const photoPosts = useMemo(
    () => posts.filter((p) => p.images.length > 0),
    [posts]
  );

  // Chỉ tạo bộ lọc #hashtag cho những thẻ thực sự xuất hiện trong các bài có ảnh
  const dynamicAlbums = useMemo(
    () => collectDynamicHashtags(photoPosts),
    [photoPosts]
  );

  const galleryItems = useMemo(() => {
    const items: GalleryItem[] = [];
    photoPosts.forEach((p) => {
      const author = userMap.get(p.authorId);
      const hashtags = extractHashtags(p.content);
      p.images.forEach((url, idx) => {
        items.push({
          id: `${p.id}-${idx}`,
          url,
          postId: p.id,
          caption: p.content,
          hashtags,
          authorName: author?.fullName || "An Viet Media",
          authorAvatar: author?.avatarUrl || "/logo-mark.png",
          createdAt: p.createdAt,
        });
      });
    });

    if (selectedHashtag === "all") return items;
    return items.filter((item) => postHasHashtag(item.caption, selectedHashtag));
  }, [photoPosts, userMap, selectedHashtag]);

  async function handleQuickUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []).filter((f) =>
      f.type.startsWith("image/")
    );
    if (!files.length) return;
    setUploading(true);
    try {
      const activeAlbum = dynamicAlbums.find((a) => a.key === selectedHashtag);
      const caption = activeAlbum
        ? `📸 Chia sẻ ${files.length} ảnh mới #${activeAlbum.tag}`
        : `📸 Chia sẻ ${files.length} ảnh mới`;
      await createPost({
        content: caption,
        tag: "",
        files: files.slice(0, 6),
      });
      toast("Đã tải ảnh lên!", "success");
    } catch (err) {
      toast(errorMessage(err, "Tải ảnh lên thất bại."), "error");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Thư viện ảnh */}
      <div className="bg-white rounded-2xl border border-[#DFF0F1] p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E6F7F8] flex items-center justify-center text-[#4DC0C4]">
            <Images className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-extrabold text-[#102848]">
            Thư viện ảnh ({galleryItems.length})
          </h2>
        </div>

        <div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleQuickUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-sm font-bold shadow-sm transition cursor-pointer disabled:opacity-60"
          >
            <ImagePlus className="w-4 h-4" />
            {uploading ? "Đang tải lên..." : "Up ảnh nhanh"}
          </button>
        </div>
      </div>

      {/* Bộ lọc #hashtag động — chỉ hiện khi có bài ảnh kèm #hashtag */}
      {dynamicAlbums.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedHashtag("all")}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
              selectedHashtag === "all"
                ? "bg-[#102848] text-white"
                : "bg-white text-[#102848]/75 border border-[#DFF0F1] hover:border-[#4DC0C4]"
            }`}
          >
            Tất cả ảnh
          </button>
          {dynamicAlbums.map((album) => (
            <button
              key={album.key}
              type="button"
              onClick={() => setSelectedHashtag(album.key)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                selectedHashtag === album.key
                  ? "bg-[#102848] text-white"
                  : "bg-white text-[#102848]/75 border border-[#DFF0F1] hover:border-[#4DC0C4]"
              }`}
            >
              #{album.tag}
            </button>
          ))}
        </div>
      )}

      {/* Grid ảnh */}
      {galleryItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DFF0F1] p-12 text-center">
          <p className="text-sm text-[#102848]/60">
            Chưa có ảnh nào.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {galleryItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActivePhoto(item)}
              className="group relative bg-white rounded-2xl border border-[#DFF0F1] overflow-hidden shadow-sm hover:shadow-lg transition text-left cursor-pointer"
            >
              <div className="aspect-[4/3] overflow-hidden bg-[#F4FAFA]">
                <img
                  src={item.url}
                  alt={item.caption}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
              </div>
              <div className="p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={item.authorAvatar}
                    alt={item.authorName}
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                  />
                  <span className="text-xs font-bold text-[#102848] truncate">
                    {item.authorName}
                  </span>
                </div>
                {item.hashtags[0] && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#E6F7F8] text-[#102848] shrink-0">
                    #{item.hashtags[0]}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Modal xem chi tiết ảnh */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-[#102848]/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActivePhoto(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-4xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-[#DFF0F1] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={activePhoto.authorAvatar}
                  alt={activePhoto.authorName}
                  className="w-9 h-9 rounded-full object-cover"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#102848] truncate">
                    {activePhoto.authorName}
                  </div>
                  <div className="text-xs text-[#102848]/55">
                    {formatRelativeTime(activePhoto.createdAt)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={activePhoto.url}
                  download={`an-viet-media-${activePhoto.id}.jpg`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold transition"
                >
                  <Download className="w-4 h-4" /> Tải xuống
                </a>
                <button
                  type="button"
                  onClick={() => setActivePhoto(null)}
                  className="p-1.5 rounded-xl hover:bg-[#F4FAFA] text-[#102848] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="bg-[#0B1C33] flex items-center justify-center p-4 max-h-[68vh]">
              <img
                src={activePhoto.url}
                alt={activePhoto.caption}
                className="max-h-[62vh] w-auto object-contain rounded-xl"
              />
            </div>
            <div className="p-4 text-sm text-[#102848]/85">
              {activePhoto.caption}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
