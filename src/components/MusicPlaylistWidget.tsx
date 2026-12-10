"use client";

import React, { useRef, useState } from "react";
import { useApp } from "@/context/AppContext";
import { useMusic } from "@/context/MusicContext";
import { errorMessage, useUi } from "@/components/ui/Dialogs";
import { uploadMediaFile } from "@/lib/upload";
import { NoelSnowCap } from "@/components/NoelDecorations";
import { MusicPlayMode } from "@/types";
import {
  Disc3,
  ImagePlus,
  ListMusic,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

const MODE_META: Record<
  MusicPlayMode,
  {
    short: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  sequential: {
    short: "Tự tiếp",
    label: "Tự động nghe tiếp bài sau",
    icon: Repeat,
  },
  repeat_one: {
    short: "Replay",
    label: "Lặp lại bài hiện tại",
    icon: Repeat1,
  },
  stop_after_one: {
    short: "1 lần ngắt",
    label: "Nghe 1 lần rồi tự dừng",
    icon: Square,
  },
};

export function MusicPlaylistWidget({
  compact = false,
  onClose,
}: {
  compact?: boolean;
  onClose?: () => void;
}) {
  const { currentUser } = useApp();
  const {
    tracks,
    loading,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    playMode,
    togglePlay,
    playTrack,
    nextTrack,
    prevTrack,
    seekTo,
    setPlayMode,
    setVolume,
    toggleMute,
    addTrack,
    deleteTrack,
  } = useMusic();
  const { confirm, toast } = useUi();

  const [showAddModal, setShowAddModal] = useState(false);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioDuration, setAudioDuration] = useState(0);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = currentUser?.role === "admin";

  const totalDuration =
    duration > 0 ? duration : currentTrack?.durationSec || 0;
  const progressPct =
    totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;

  function resetAddForm() {
    setTitle("");
    setArtist("");
    setAudioFile(null);
    setAudioDuration(0);
    setCoverFile(null);
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setCoverPreview(null);
    setUploadProgress(0);
  }

  function handleSelectAudioFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setAudioFile(f);
    if (!title.trim()) {
      const cleanName = f.name
        .replace(/\.[^.]+$/, "")
        .replace(/[_-]+/g, " ")
        .trim();
      setTitle(cleanName);
    }
    // Tự đo thời lượng file âm thanh
    const tempUrl = URL.createObjectURL(f);
    const probe = new Audio(tempUrl);
    probe.onloadedmetadata = () => {
      if (Number.isFinite(probe.duration) && probe.duration > 0) {
        setAudioDuration(Math.round(probe.duration));
      }
      URL.revokeObjectURL(tempUrl);
    };
    probe.onerror = () => URL.revokeObjectURL(tempUrl);
  }

  function handleSelectCoverFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setCoverFile(f);
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setCoverPreview(URL.createObjectURL(f));
  }

  async function handleAddTrack(e: React.FormEvent) {
    e.preventDefault();
    if (!audioFile) {
      toast("Vui lòng chọn file nhạc (MP3, M4A, WAV...).", "error");
      return;
    }
    if (!title.trim()) {
      toast("Vui lòng nhập tên bài hát.", "error");
      return;
    }
    setUploading(true);
    setUploadProgress(10);
    try {
      const audioUrl = await uploadMediaFile(audioFile, {
        kind: "audio",
        onProgress: (p) => setUploadProgress(Math.min(85, Math.max(10, p))),
      });
      let coverUrl = "/music/cover-default.svg";
      if (coverFile) {
        coverUrl = await uploadMediaFile(coverFile, { kind: "avatar" });
      }
      setUploadProgress(95);
      const created = await addTrack({
        title: title.trim(),
        artist: artist.trim() || currentUser?.fullName || "An Viet Media",
        audioUrl,
        coverUrl,
        durationSec: audioDuration,
      });
      setShowAddModal(false);
      resetAddForm();
      playTrack(created.id);
      toast(`Đã thêm "${created.title}" vào Playlist chung!`, "success");
    } catch (err) {
      toast(errorMessage(err, "Không thể tải bài hát lên."), "error");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string, trackTitle: string) {
    const ok = await confirm({
      title: `Xóa bài "${trackTitle}"?`,
      message: "Bài hát này sẽ được gỡ khỏi Playlist chung của mọi người.",
      confirmText: "Xóa bài",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await deleteTrack(id);
      toast("Đã xóa bài hát khỏi Playlist.", "info");
    } catch (err) {
      toast(errorMessage(err, "Không thể xóa bài hát."), "error");
    }
  }

  return (
    <>
      <div className="bento-card rounded-3xl overflow-hidden shrink-0">
        {/* Khu vực bài hát đang phát (Hero gradient mùa Noel có tuyết phủ trên nóc) */}
        <div className="bg-gradient-to-br from-[#102848] via-[#174E63] to-[#7F1D26] text-white p-4 pt-5 relative overflow-hidden">
          <NoelSnowCap variant="darkGlass" icicles />
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-white/90">
              <ListMusic className="w-3.5 h-3.5 text-[#4DC0C4]" />
              <span>🎄 Nhạc Chill Noel • An Viet</span>
            </div>
            <div className="flex items-center gap-1">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    resetAddForm();
                    setShowAddModal(true);
                  }}
                  title="Thêm bài hát vào Playlist chung"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/15 hover:bg-[#4DC0C4] text-white text-[10px] font-bold transition cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Thêm nhạc
                </button>
              )}
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1 rounded-lg hover:bg-white/15 text-white/80 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="py-6 text-center text-xs text-white/70">
              Đang tải playlist...
            </div>
          ) : !currentTrack ? (
            <div className="py-5 text-center space-y-2">
              <p className="text-xs text-white/80">
                Chưa có bài hát nào trong Playlist chung.
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-[#4DC0C4] text-white text-xs font-bold cursor-pointer"
                >
                  + Thêm bài đầu tiên
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Ảnh bìa + Tên bài hát + Ca sĩ */}
              <div className="flex items-center gap-3">
                <div className="relative w-14 h-14 rounded-2xl overflow-hidden shrink-0 ring-2 ring-white/25 shadow-md bg-[#0E2440]">
                  <img
                    src={currentTrack.coverUrl}
                    alt={currentTrack.title}
                    className={`w-full h-full object-cover transition-transform duration-700 ${
                      isPlaying ? "scale-105" : ""
                    }`}
                  />
                  {isPlaying && (
                    <span className="absolute inset-0 bg-black/20 flex items-end justify-center gap-0.5 pb-1.5">
                      <span className="w-1 h-2.5 bg-[#4DC0C4] rounded-full animate-bounce [animation-delay:-0.25s]" />
                      <span className="w-1 h-4 bg-[#F4D03F] rounded-full animate-bounce [animation-delay:-0.1s]" />
                      <span className="w-1 h-3 bg-white rounded-full animate-bounce" />
                    </span>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold text-white truncate leading-snug">
                    {currentTrack.title}
                  </div>
                  <div className="text-[11px] text-white/75 truncate mt-0.5">
                    {currentTrack.artist}
                  </div>
                  <div className="text-[10px] text-[#9BE7E9] font-semibold mt-1">
                    {MODE_META[playMode].label}
                  </div>
                </div>
              </div>

              {/* Thanh tua tiến độ */}
              <div className="mt-3">
                <div className="relative h-1.5 rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#4DC0C4] to-[#F4D03F]"
                    style={{ width: `${progressPct}%` }}
                  />
                  <input
                    type="range"
                    min={0}
                    max={totalDuration || 100}
                    step={0.5}
                    value={Math.min(currentTime, totalDuration || 100)}
                    onChange={(e) => seekTo(Number(e.target.value))}
                    aria-label="Tua nhạc"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-white/70 font-semibold mt-1">
                  <span>{formatClock(currentTime)}</span>
                  <span>{formatClock(totalDuration)}</span>
                </div>
              </div>

              {/* Bộ nút điều khiển Play/Pause/Prev/Next + Volume */}
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleMute}
                    title={muted ? "Bật tiếng" : "Tắt tiếng"}
                    className="p-1.5 rounded-lg hover:bg-white/15 text-white/85 transition cursor-pointer"
                  >
                    {muted || volume === 0 ? (
                      <VolumeX className="w-4 h-4" />
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={muted ? 0 : volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    aria-label="Âm lượng"
                    className="w-14 accent-[#4DC0C4] h-1 cursor-pointer"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={prevTrack}
                    disabled={tracks.length === 0}
                    title="Bài trước"
                    className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center text-white transition cursor-pointer disabled:opacity-40"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={togglePlay}
                    title={isPlaying ? "Tạm dừng" : "Phát nhạc"}
                    className="w-10 h-10 rounded-full bg-white hover:bg-[#E6F7F8] text-[#102848] flex items-center justify-center shadow-md transition transform hover:scale-105 cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-4.5 h-4.5 fill-current" />
                    ) : (
                      <Play className="w-4.5 h-4.5 fill-current ml-0.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={nextTrack}
                    disabled={tracks.length === 0}
                    title="Bài tiếp theo"
                    className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center text-white transition cursor-pointer disabled:opacity-40"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 3 Chế độ phát rõ ràng: Tự nghe tiếp | Replay | 1 lần ngắt */}
              <div className="mt-3 grid grid-cols-3 gap-1 bg-black/20 p-1 rounded-xl">
                {(
                  [
                    "sequential",
                    "repeat_one",
                    "stop_after_one",
                  ] as MusicPlayMode[]
                ).map((mode) => {
                  const meta = MODE_META[mode];
                  const Icon = meta.icon;
                  const active = playMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPlayMode(mode)}
                      title={meta.label}
                      className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[10px] font-bold whitespace-nowrap transition cursor-pointer ${
                        active
                          ? mode === "repeat_one"
                            ? "bg-[#F4D03F] text-[#102848] shadow-xs"
                            : "bg-[#4DC0C4] text-white shadow-xs"
                          : "text-white/75 hover:text-white hover:bg-white/10"
                      }`}
                    >
                      <Icon className="w-3 h-3 shrink-0" />
                      <span className="truncate">{meta.short}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Danh sách Playlist nhỏ đẹp */}
        {tracks.length > 0 && (
          <div
            className={`p-2 bg-white divide-y divide-[#F0F8F8] overflow-y-auto ${
              compact ? "max-h-56" : "max-h-48"
            }`}
          >
            {tracks.map((track) => {
              const active = currentTrack?.id === track.id;
              const canDelete = isAdmin;

              return (
                <div
                  key={track.id}
                  className={`group flex items-center gap-2.5 p-1.5 rounded-xl transition ${
                    active ? "bg-[#E6F7F8]/80" : "hover:bg-[#F4FAFA]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => playTrack(track.id)}
                    className="flex-1 flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                  >
                    <div className="relative w-9 h-9 rounded-lg overflow-hidden shrink-0 bg-[#102848]">
                      <img
                        src={track.coverUrl}
                        alt={track.title}
                        className="w-full h-full object-cover"
                      />
                      <span
                        className={`absolute inset-0 flex items-center justify-center transition ${
                          active
                            ? "bg-[#102848]/45 text-white"
                            : "bg-black/0 group-hover:bg-black/35 text-transparent group-hover:text-white"
                        }`}
                      >
                        {active && isPlaying ? (
                          <Pause className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-xs font-bold truncate ${
                          active ? "text-[#102848]" : "text-[#102848]/85"
                        }`}
                      >
                        {track.title}
                      </div>
                      <div className="text-[10px] text-[#102848]/55 truncate">
                        {track.artist}
                      </div>
                    </div>

                    {track.durationSec > 0 && (
                      <span className="text-[10px] font-semibold text-[#102848]/45 shrink-0">
                        {formatClock(track.durationSec)}
                      </span>
                    )}
                  </button>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => handleDelete(track.id, track.title)}
                      title="Xóa khỏi playlist"
                      className="p-1.5 rounded-lg text-rose-500/70 hover:text-rose-600 hover:bg-rose-50 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal thêm bài hát mới vào Playlist chung (chỉ dành cho Admin) */}
      {isAdmin && showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-[#102848]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !uploading && setShowAddModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl border border-[#DFF0F1] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-gradient-to-r from-[#102848] to-[#1D5B6D] text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-sm">
                <Disc3 className="w-5 h-5 text-[#4DC0C4]" />
                Thêm bài hát vào Playlist chung
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddTrack} className="p-5 space-y-4">
              {/* Chọn file nhạc */}
              <div>
                <label className="block text-xs font-bold text-[#102848] mb-1.5">
                  File nhạc (MP3, M4A, WAV, MP4)
                </label>
                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*,.mp3,.m4a,.wav,.ogg,.mp4"
                  onChange={handleSelectAudioFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="w-full px-4 py-3 rounded-2xl border-2 border-dashed border-[#CBE5E7] hover:border-[#4DC0C4] bg-[#F6FBFB] flex items-center justify-center gap-2 text-xs font-bold text-[#102848] transition cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#4DC0C4]" />
                  <span className="truncate">
                    {audioFile
                      ? `${audioFile.name}${
                          audioDuration > 0
                            ? ` (${formatClock(audioDuration)})`
                            : ""
                        }`
                      : "Chọn file nhạc từ máy"}
                  </span>
                </button>
              </div>

              {/* Tên bài hát & Nghệ sĩ */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#102848] mb-1">
                    Tên bài hát
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Nhập tên bài hát..."
                    className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm focus:outline-none focus:border-[#4DC0C4]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#102848] mb-1">
                    Ca sĩ / Nghệ sĩ
                  </label>
                  <input
                    type="text"
                    value={artist}
                    onChange={(e) => setArtist(e.target.value)}
                    placeholder="Tên ca sĩ..."
                    className="w-full px-3 py-2 rounded-xl border border-[#DFF0F1] text-sm focus:outline-none focus:border-[#4DC0C4]"
                  />
                </div>
              </div>

              {/* Ảnh bìa bài hát */}
              <div>
                <label className="block text-xs font-bold text-[#102848] mb-1.5">
                  Ảnh bìa bài hát (tùy chọn)
                </label>
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleSelectCoverFile}
                  className="hidden"
                />
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden border border-[#DFF0F1] bg-[#F4FAFA] shrink-0">
                    <img
                      src={coverPreview || "/music/cover-default.svg"}
                      alt="Cover preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E6F7F8] hover:bg-[#4DC0C4] text-[#102848] hover:text-white text-xs font-bold transition cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" />
                    {coverFile ? "Đổi ảnh bìa" : "Chọn ảnh bìa"}
                  </button>
                </div>
              </div>

              {uploading && (
                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-[#E6F7F8] overflow-hidden">
                    <div
                      className="h-full bg-[#4DC0C4] transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <p className="text-[11px] font-semibold text-[#36A6AA] text-right">
                    Đang tải lên {uploadProgress}%...
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-[#DFF0F1] text-xs font-bold text-[#102848]/70 hover:bg-[#F4FAFA] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={uploading || !audioFile || !title.trim()}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#4DC0C4] hover:bg-[#36A6AA] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-45"
                >
                  <Music className="w-3.5 h-3.5" />
                  {uploading ? "Đang thêm..." : "Thêm vào Playlist"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
