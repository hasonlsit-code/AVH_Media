"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MusicPlayMode, MusicTrack } from "@/types";
import { useApp } from "@/context/AppContext";

interface MusicContextValue {
  tracks: MusicTrack[];
  loading: boolean;
  currentTrack: MusicTrack | null;
  currentIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  playMode: MusicPlayMode;
  togglePlay: () => void;
  playTrack: (trackId: string) => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTo: (seconds: number) => void;
  setPlayMode: (mode: MusicPlayMode) => void;
  cyclePlayMode: () => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  refreshTracks: () => Promise<void>;
  addTrack: (payload: {
    title: string;
    artist: string;
    audioUrl: string;
    coverUrl?: string;
    durationSec?: number;
  }) => Promise<MusicTrack>;
  deleteTrack: (id: string) => Promise<void>;
}

const MusicContext = createContext<MusicContextValue | null>(null);

const PLAY_MODE_STORAGE_KEY = "avm_music_play_mode";
const VOLUME_STORAGE_KEY = "avm_music_volume";

export function MusicProvider({ children }: { children: React.ReactNode }) {
  const { currentUser } = useApp();

  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [playMode, setPlayModeState] = useState<MusicPlayMode>("sequential");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const shouldAutoplayRef = useRef(false);
  const playModeRef = useRef<MusicPlayMode>(playMode);
  const tracksRef = useRef<MusicTrack[]>(tracks);
  const currentIndexRef = useRef<number>(0);

  // Đọc chế độ phát & âm lượng đã lưu
  useEffect(() => {
    try {
      const savedMode = localStorage.getItem(PLAY_MODE_STORAGE_KEY);
      if (
        savedMode === "sequential" ||
        savedMode === "repeat_one" ||
        savedMode === "stop_after_one"
      ) {
        setPlayModeState(savedMode);
      }
      const savedVol = Number(localStorage.getItem(VOLUME_STORAGE_KEY));
      if (!Number.isNaN(savedVol) && savedVol >= 0 && savedVol <= 1) {
        setVolumeState(savedVol);
      }
    } catch {
      // Bỏ qua nếu localStorage bị chặn
    }
  }, []);

  const currentIndex = useMemo(() => {
    if (tracks.length === 0) return -1;
    if (!currentTrackId) return 0;
    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    return idx >= 0 ? idx : 0;
  }, [tracks, currentTrackId]);

  const currentTrack = currentIndex >= 0 ? tracks[currentIndex] : null;

  useEffect(() => {
    playModeRef.current = playMode;
  }, [playMode]);

  useEffect(() => {
    tracksRef.current = tracks;
  }, [tracks]);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  const refreshTracks = useCallback(async () => {
    if (!currentUser) {
      setTracks([]);
      setLoading(false);
      return;
    }
    try {
      const res = await fetch("/api/music", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const list: MusicTrack[] = data.tracks || [];
      setTracks(list);
      setCurrentTrackId((prev) => {
        if (prev && list.some((t) => t.id === prev)) return prev;
        return list[0]?.id || null;
      });
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    refreshTracks();
  }, [refreshTracks]);

  // Lắng nghe realtime (qua EventSource chung của AppContext) khi đồng nghiệp thêm/xóa bài hát
  useEffect(() => {
    if (!currentUser) return;
    const onMusicUpdated = () => {
      refreshTracks();
    };
    window.addEventListener("avm:music_updated", onMusicUpdated);
    return () => {
      window.removeEventListener("avm:music_updated", onMusicUpdated);
    };
  }, [currentUser, refreshTracks]);

  // Đồng bộ nguồn audio khi đổi bài
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!currentTrack) {
      audio.pause();
      audio.removeAttribute("src");
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      return;
    }

    const nextSrc = new URL(currentTrack.audioUrl, window.location.origin).href;
    if (audio.src !== nextSrc) {
      audio.src = currentTrack.audioUrl;
      audio.load();
      setCurrentTime(0);
      setDuration(currentTrack.durationSec || 0);
      if (shouldAutoplayRef.current) {
        shouldAutoplayRef.current = false;
        audio
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
    }
  }, [currentTrack]);

  // Đồng bộ âm lượng & mute
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = muted ? 0 : volume;
  }, [volume, muted]);

  // Dừng nhạc khi đăng xuất
  useEffect(() => {
    if (!currentUser && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  }, [currentUser]);

  const setPlayMode = useCallback((mode: MusicPlayMode) => {
    setPlayModeState(mode);
    try {
      localStorage.setItem(PLAY_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore
    }
  }, []);

  const cyclePlayMode = useCallback(() => {
    setPlayModeState((prev) => {
      const next: MusicPlayMode =
        prev === "sequential"
          ? "repeat_one"
          : prev === "repeat_one"
          ? "stop_after_one"
          : "sequential";
      try {
        localStorage.setItem(PLAY_MODE_STORAGE_KEY, next);
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    if (clamped > 0) setMuted(false);
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore
    }
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrack]);

  const playTrack = useCallback(
    (trackId: string) => {
      const audio = audioRef.current;
      if (currentTrack?.id === trackId && audio) {
        if (audio.paused) {
          audio
            .play()
            .then(() => setIsPlaying(true))
            .catch(() => setIsPlaying(false));
        } else {
          audio.pause();
          setIsPlaying(false);
        }
        return;
      }
      shouldAutoplayRef.current = true;
      setCurrentTrackId(trackId);
    },
    [currentTrack]
  );

  const nextTrack = useCallback(() => {
    const list = tracksRef.current;
    if (list.length === 0) return;
    const nextIdx = (currentIndexRef.current + 1) % list.length;
    shouldAutoplayRef.current = true;
    setCurrentTrackId(list[nextIdx].id);
  }, []);

  const prevTrack = useCallback(() => {
    const list = tracksRef.current;
    if (list.length === 0) return;
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    const prevIdx = (currentIndexRef.current - 1 + list.length) % list.length;
    shouldAutoplayRef.current = true;
    setCurrentTrackId(list[prevIdx].id);
  }, []);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const safeSec = Math.max(0, Math.min(seconds, audio.duration || seconds));
    audio.currentTime = safeSec;
    setCurrentTime(safeSec);
  }, []);

  const handleEnded = useCallback(() => {
    const audio = audioRef.current;
    const mode = playModeRef.current;
    const list = tracksRef.current;

    if (mode === "repeat_one") {
      if (audio) {
        audio.currentTime = 0;
        audio
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
      return;
    }

    if (mode === "stop_after_one") {
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      setCurrentTime(0);
      setIsPlaying(false);
      return;
    }

    // Chế độ "sequential": tự động nghe bài tiếp theo
    if (list.length > 1) {
      const nextIdx = (currentIndexRef.current + 1) % list.length;
      shouldAutoplayRef.current = true;
      setCurrentTrackId(list[nextIdx].id);
    } else if (list.length === 1 && audio) {
      // Nếu chỉ có 1 bài duy nhất, replay liên tục ở chế độ tự nghe tiếp
      audio.currentTime = 0;
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      setIsPlaying(false);
    }
  }, []);

  const addTrack = useCallback(
    async (payload: {
      title: string;
      artist: string;
      audioUrl: string;
      coverUrl?: string;
      durationSec?: number;
    }) => {
      const res = await fetch("/api/music", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.track) {
        throw new Error(data.error || "Không thể thêm bài hát.");
      }
      await refreshTracks();
      return data.track as MusicTrack;
    },
    [refreshTracks]
  );

  const deleteTrack = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/music?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Không thể xóa bài hát.");
      }
      await refreshTracks();
    },
    [refreshTracks]
  );

  return (
    <MusicContext.Provider
      value={{
        tracks,
        loading,
        currentTrack,
        currentIndex,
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
        cyclePlayMode,
        setVolume,
        toggleMute,
        refreshTracks,
        addTrack,
        deleteTrack,
      }}
    >
      {children}
      {/* Thẻ Audio duy nhất toàn cục: phát liên tục không bị ngắt khi chuyển tab */}
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={handleEnded}
      />
    </MusicContext.Provider>
  );
}

export function useMusic() {
  const ctx = useContext(MusicContext);
  if (!ctx) throw new Error("useMusic must be used within MusicProvider");
  return ctx;
}
