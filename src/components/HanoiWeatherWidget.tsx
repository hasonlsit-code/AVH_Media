"use client";

import React, { useCallback, useEffect, useState } from "react";
import { HanoiEnvironmentData } from "@/types";
import {
  ChevronDown,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  MapPin,
  MoonStar,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Thermometer,
  Wind,
  X,
} from "lucide-react";

// Tự động cập nhật thời tiết & mật độ không khí Hà Nội mỗi 90 giây
const REALTIME_POLL_MS = 90_000;

let sharedEnvCache: HanoiEnvironmentData | null = null;
const listeners = new Set<(d: HanoiEnvironmentData) => void>();

function notifyListeners(data: HanoiEnvironmentData) {
  sharedEnvCache = data;
  listeners.forEach((fn) => fn(data));
}

export function useHanoiEnvironment() {
  const [data, setData] = useState<HanoiEnvironmentData | null>(sharedEnvCache);
  const [refreshing, setRefreshing] = useState(false);

  const fetchLatest = useCallback(async (force = false) => {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/weather${force ? "?force=1" : ""}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as HanoiEnvironmentData;
        notifyListeners(json);
      }
    } catch {
      // Giữ nguyên bản chụp gần nhất nếu mất mạng tạm thời
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const sub = (next: HanoiEnvironmentData) => setData(next);
    listeners.add(sub);

    if (!sharedEnvCache) {
      fetchLatest(false);
    }

    const timer = setInterval(() => {
      if (typeof document === "undefined" || !document.hidden) {
        fetchLatest(false);
      }
    }, REALTIME_POLL_MS);

    function handleVisibility() {
      if (!document.hidden) {
        fetchLatest(false);
      }
    }
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      listeners.delete(sub);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fetchLatest]);

  return { data, refreshing, refreshNow: () => fetchLatest(true) };
}

function getAqiPalette(levelKey: HanoiEnvironmentData["air"]["levelKey"]) {
  switch (levelKey) {
    case "good":
      return {
        dot: "bg-emerald-400",
        pillBg: "bg-emerald-500/20 text-emerald-100 border-emerald-300/40",
        cardBg: "from-emerald-50 to-teal-50/60 border-emerald-200/80",
        badge: "bg-emerald-500 text-white",
        text: "text-emerald-800",
        sub: "text-emerald-700/85",
      };
    case "moderate":
      return {
        dot: "bg-amber-400",
        pillBg: "bg-amber-400/20 text-amber-100 border-amber-300/40",
        cardBg: "from-amber-50/90 to-yellow-50/50 border-amber-200/85",
        badge: "bg-amber-500 text-white",
        text: "text-amber-900",
        sub: "text-amber-800/85",
      };
    case "sensitive":
      return {
        dot: "bg-orange-500",
        pillBg: "bg-orange-500/25 text-orange-100 border-orange-300/45",
        cardBg: "from-orange-50 to-amber-50/60 border-orange-200/90",
        badge: "bg-orange-500 text-white",
        text: "text-orange-900",
        sub: "text-orange-800/85",
      };
    case "unhealthy":
      return {
        dot: "bg-rose-500",
        pillBg: "bg-rose-500/25 text-rose-100 border-rose-300/45",
        cardBg: "from-rose-50 to-red-50/60 border-rose-200/90",
        badge: "bg-rose-600 text-white",
        text: "text-rose-900",
        sub: "text-rose-800/85",
      };
    default:
      return {
        dot: "bg-purple-500",
        pillBg: "bg-purple-500/25 text-purple-100 border-purple-300/45",
        cardBg: "from-purple-50 to-fuchsia-50/60 border-purple-200/90",
        badge: "bg-purple-700 text-white",
        text: "text-purple-950",
        sub: "text-purple-900/85",
      };
  }
}

function getSkyGradient(
  skyTheme: HanoiEnvironmentData["weather"]["skyTheme"]
): string {
  switch (skyTheme) {
    case "sunny":
      return "from-[#0E4D78] via-[#1E82A8] to-[#EE9B4D]";
    case "partly_cloudy":
      return "from-[#123B66] via-[#216E8B] to-[#4CA9B8]";
    case "cloudy":
      return "from-[#1E354D] via-[#345873] to-[#5F8396]";
    case "rainy":
      return "from-[#12263F] via-[#23486A] to-[#3B6D8C]";
    case "storm":
      return "from-[#141933] via-[#2A335C] to-[#4A5078]";
    case "night":
      return "from-[#09152B] via-[#13294B] to-[#1E4768]";
  }
}

function WeatherSkyIcon({
  skyTheme,
  className = "w-9 h-9",
}: {
  skyTheme: HanoiEnvironmentData["weather"]["skyTheme"];
  className?: string;
}) {
  switch (skyTheme) {
    case "sunny":
      return <Sun className={`${className} text-[#FFE066] animate-sun-spin`} />;
    case "partly_cloudy":
      return (
        <CloudSun
          className={`${className} text-[#FFE58F] animate-float-slow`}
        />
      );
    case "cloudy":
      return (
        <Cloud className={`${className} text-sky-100 animate-float-slow`} />
      );
    case "rainy":
      return (
        <CloudRain
          className={`${className} text-sky-200 animate-float-slow`}
        />
      );
    case "storm":
      return (
        <CloudLightning
          className={`${className} text-amber-300 animate-pulse`}
        />
      );
    case "night":
      return (
        <MoonStar
          className={`${className} text-[#FDE68A] animate-float-slow`}
        />
      );
  }
}

function MiniCodeIcon({ code }: { code: number }) {
  if (code === 0) return <Sun className="w-3.5 h-3.5 text-amber-400" />;
  if (code <= 2) return <CloudSun className="w-3.5 h-3.5 text-sky-500" />;
  if (code <= 48) return <Cloud className="w-3.5 h-3.5 text-slate-400" />;
  if (code >= 95)
    return <CloudLightning className="w-3.5 h-3.5 text-amber-500" />;
  return <CloudRain className="w-3.5 h-3.5 text-sky-600" />;
}

function formatSyncClock(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "--:--";
  return dt.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/**
 * Huy hiệu Thời tiết & AQI Hà Nội siêu gọn trên thanh Header
 */
export function HanoiHeaderLivePill({ onClick }: { onClick: () => void }) {
  const { data } = useHanoiEnvironment();
  if (!data) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-[#EFF7F8] text-[#102848]/70 text-xs font-bold border border-[#DFF0F1] cursor-pointer"
      >
        <MapPin className="w-3.5 h-3.5 text-[#4DC0C4]" />
        <span>Hà Nội...</span>
      </button>
    );
  }

  const pal = getAqiPalette(data.air.levelKey);

  return (
    <button
      type="button"
      onClick={onClick}
      title={`Hà Nội: ${data.weather.temp}°C (${data.weather.conditionLabel}) • AQI ${data.air.aqi} (${data.air.levelLabel})`}
      className="hidden sm:inline-flex items-center gap-2 h-9 px-3 rounded-full bg-white/90 hover:bg-white border border-[#D8ECEE] hover:border-[#4DC0C4] shadow-2xs transition-all duration-200 hover:-translate-y-0.5 cursor-pointer group"
    >
      <span className="flex items-center gap-1 text-xs font-extrabold text-[#102848]">
        <MiniCodeIcon code={data.weather.weatherCode} />
        <span>{Math.round(data.weather.temp)}°C</span>
      </span>
      <span className="w-px h-3.5 bg-[#D8ECEE]" />
      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#102848]/85">
        <span
          className={`w-2 h-2 rounded-full ${pal.dot} ring-2 ring-white shadow-2xs`}
        />
        <span>AQI {data.air.aqi}</span>
      </span>
    </button>
  );
}

/**
 * Dải thông tin Thời tiết & Mật độ không khí Hà Nội mở rộng được trên màn hình nhỏ (< xl)
 */
export function HanoiCompactFeedBanner() {
  const { data, refreshing, refreshNow } = useHanoiEnvironment();
  const [expanded, setExpanded] = useState(false);

  if (!data) return null;
  const pal = getAqiPalette(data.air.levelKey);

  return (
    <div className="xl:hidden mb-3.5">
      {!expanded ? (
        <div
          onClick={() => setExpanded(true)}
          className={`rounded-2xl bg-gradient-to-r ${getSkyGradient(
            data.weather.skyTheme
          )} text-white px-3.5 py-2.5 shadow-sm flex items-center justify-between gap-2 cursor-pointer transition hover:brightness-105`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <WeatherSkyIcon
              skyTheme={data.weather.skyTheme}
              className="w-7 h-7 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-extrabold">
                <span>Hà Nội {data.weather.temp}°C</span>
                <span className="text-white/60">•</span>
                <span className="truncate text-white/90 font-semibold">
                  {data.weather.conditionLabel}
                </span>
              </div>
              <div className="text-[10.5px] text-white/80 truncate">
                Bụi mịn PM2.5: <b>{data.air.pm25} µg/m³</b> • Độ ẩm{" "}
                {data.weather.humidity}%
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`px-2 py-0.5 rounded-full border text-[10.5px] font-extrabold inline-flex items-center gap-1 ${pal.pillBg}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${pal.dot}`} />
              AQI {data.air.aqi}
            </span>
            <ChevronDown className="w-4 h-4 text-white/80" />
          </div>
        </div>
      ) : (
        <HanoiWeatherWidget
          onClose={() => setExpanded(false)}
          externalRefresh={{ refreshing, refreshNow }}
        />
      )}
    </div>
  );
}

/**
 * Widget Cột Thời Tiết & Mật Độ Không Khí Hà Nội Realtime Đầy Đủ
 */
export function HanoiWeatherWidget({
  onClose,
  externalRefresh,
}: {
  onClose?: () => void;
  externalRefresh?: { refreshing: boolean; refreshNow: () => void };
}) {
  const internal = useHanoiEnvironment();
  const data = internal.data;
  const refreshing = externalRefresh?.refreshing ?? internal.refreshing;
  const refreshNow = externalRefresh?.refreshNow ?? internal.refreshNow;

  if (!data) {
    return (
      <div className="bento-card rounded-3xl p-5 space-y-3 animate-pulse">
        <div className="h-24 rounded-2xl bg-[#E6F4F5]" />
        <div className="h-20 rounded-2xl bg-[#EFF8F9]" />
      </div>
    );
  }

  const pal = getAqiPalette(data.air.levelKey);
  const aqiPercent = Math.min(98, Math.max(3, Math.round((data.air.aqi / 250) * 100)));

  return (
    <section className="bento-card rounded-3xl overflow-hidden animate-card-enter">
      {/* Khung Bầu Trời Hà Nội Trực Quan */}
      <div
        className={`relative p-4.5 bg-gradient-to-br ${getSkyGradient(
          data.weather.skyTheme
        )} text-white overflow-hidden`}
      >
        {/* Đám mây & hiệu ứng mưa nhẹ trang trí theo thời tiết thật */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/15 blur-2xl animate-cloud-drift"
        />
        {data.weather.skyTheme === "rainy" && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-30 bg-[radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.5)_1px,transparent_1px)] [background-size:16px_22px]"
          />
        )}

        {/* Dòng đầu: Vị trí LIVE Hà Nội + Nút làm mới realtime */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/20 backdrop-blur-md border border-white/15">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-80" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
            </span>
            <MapPin className="w-3 h-3 text-[#FFE066]" />
            <span className="text-[11px] font-extrabold tracking-wide uppercase">
              Hà Nội • Live
            </span>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[10px] text-white/75 font-medium">
              {formatSyncClock(data.updatedAt)}
            </span>
            <button
              type="button"
              onClick={refreshNow}
              disabled={refreshing}
              title="Cập nhật thời tiết & không khí ngay"
              className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                title="Thu gọn"
                className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Nhiệt độ lớn & Trạng thái bầu trời */}
        <div className="relative z-10 mt-3.5 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-start leading-none">
              <span className="text-4xl font-black tracking-tight">
                {data.weather.temp}
              </span>
              <span className="text-lg font-extrabold text-white/85 mt-0.5 ml-0.5">
                °C
              </span>
            </div>
            <div className="text-xs font-extrabold text-white mt-1">
              {data.weather.conditionLabel}
            </div>
            <div className="text-[11px] text-white/80 mt-0.5 flex items-center gap-2">
              <span>Cảm giác {data.weather.feelsLike}°</span>
              <span>•</span>
              <span>
                Cao {data.weather.tempMax}° / Thấp {data.weather.tempMin}°
              </span>
            </div>
          </div>

          <div className="w-15 h-15 rounded-2xl bg-white/12 backdrop-blur-md border border-white/20 flex items-center justify-center shrink-0 shadow-inner">
            <WeatherSkyIcon
              skyTheme={data.weather.skyTheme}
              className="w-9 h-9"
            />
          </div>
        </div>

        {/* 3 Ô chỉ số khí tượng nhanh */}
        <div className="relative z-10 mt-3.5 grid grid-cols-3 gap-1.5">
          <div className="rounded-xl bg-black/18 backdrop-blur-xs border border-white/12 px-2.5 py-1.5 text-center">
            <div className="text-[9.5px] text-white/70 font-semibold flex items-center justify-center gap-1">
              <Droplets className="w-2.5 h-2.5 text-sky-200" />
              Độ ẩm
            </div>
            <div className="text-xs font-extrabold mt-0.5">
              {data.weather.humidity}%
            </div>
          </div>

          <div className="rounded-xl bg-black/18 backdrop-blur-xs border border-white/12 px-2.5 py-1.5 text-center">
            <div className="text-[9.5px] text-white/70 font-semibold flex items-center justify-center gap-1">
              <Wind className="w-2.5 h-2.5 text-teal-200" />
              Sức gió
            </div>
            <div className="text-xs font-extrabold mt-0.5">
              {data.weather.windKmh} <span className="text-[9px]">km/h</span>
            </div>
          </div>

          <div className="rounded-xl bg-black/18 backdrop-blur-xs border border-white/12 px-2.5 py-1.5 text-center">
            <div className="text-[9.5px] text-white/70 font-semibold flex items-center justify-center gap-1">
              <Thermometer className="w-2.5 h-2.5 text-amber-200" />
              Chỉ số UV
            </div>
            <div className="text-xs font-extrabold mt-0.5">
              {data.weather.uvIndex}
            </div>
          </div>
        </div>
      </div>

      {/* Khối Mật độ Không khí & Bụi mịn Hà Nội (AQI + PM2.5 + PM10) */}
      <div className="p-3.5 space-y-3 bg-white/95">
        <div
          className={`rounded-2xl bg-gradient-to-br ${pal.cardBg} border p-3 space-y-2.5`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              {data.air.aqi <= 100 ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-orange-600 shrink-0" />
              )}
              <span className={`text-xs font-extrabold truncate ${pal.text}`}>
                Không khí: {data.air.levelLabel}
              </span>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-black shrink-0 shadow-2xs ${pal.badge}`}
            >
              AQI {data.air.aqi}
            </span>
          </div>

          {/* Thanh phổ AQI chuẩn quốc tế kèm kim chỉ vị trí hiện tại */}
          <div className="space-y-1">
            <div className="relative h-2 rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 via-55% to-rose-600 shadow-inner">
              <span
                style={{ left: `${aqiPercent}%` }}
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#102848] shadow-md transition-all duration-700"
              />
            </div>
            <div className="flex justify-between text-[9px] font-bold text-[#102848]/45">
              <span>0 Tốt</span>
              <span>100 TB</span>
              <span>150 Kém</span>
              <span>200+ Xấu</span>
            </div>
          </div>

          {/* Mật độ hạt bụi siêu mịn PM2.5, PM10, NO2/O3 */}
          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            <div className="rounded-xl bg-white/85 border border-black/5 px-2 py-1.5">
              <div className="text-[9.5px] font-bold text-[#102848]/55">
                Bụi PM2.5
              </div>
              <div className="text-xs font-black text-[#102848]">
                {data.air.pm25}{" "}
                <span className="text-[9px] font-semibold text-[#102848]/55">
                  µg/m³
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-white/85 border border-black/5 px-2 py-1.5">
              <div className="text-[9.5px] font-bold text-[#102848]/55">
                Bụi PM10
              </div>
              <div className="text-xs font-black text-[#102848]">
                {data.air.pm10}{" "}
                <span className="text-[9px] font-semibold text-[#102848]/55">
                  µg/m³
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-white/85 border border-black/5 px-2 py-1.5">
              <div className="text-[9.5px] font-bold text-[#102848]/55">
                Khí O₃ / NO₂
              </div>
              <div className="text-xs font-black text-[#102848]">
                {Math.round(data.air.o3)}/{Math.round(data.air.no2)}
              </div>
            </div>
          </div>

          <p className={`text-[10.5px] leading-relaxed font-medium ${pal.sub}`}>
            {data.air.advice}
          </p>
        </div>

        {/* Dự báo các khung giờ kế tiếp tại Hà Nội */}
        {data.hourly.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[#102848]/50 px-0.5">
              <span>Dự báo giờ tới (Hà Nội)</span>
              <span>Tự động cập nhật 90s</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {data.hourly.map((h) => (
                <div
                  key={h.timeLabel}
                  className="rounded-xl bg-[#F4FAFA] hover:bg-[#E8F6F7] border border-[#E2F2F3] py-1.5 px-1 text-center transition"
                >
                  <div className="text-[10px] font-bold text-[#102848]/60">
                    {h.timeLabel}
                  </div>
                  <div className="my-1 flex justify-center">
                    <MiniCodeIcon code={h.weatherCode} />
                  </div>
                  <div className="text-xs font-extrabold text-[#102848]">
                    {h.temp}°
                  </div>
                  {h.rainChance > 0 && (
                    <div className="text-[9px] font-bold text-sky-600">
                      {h.rainChance}% mưa
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
