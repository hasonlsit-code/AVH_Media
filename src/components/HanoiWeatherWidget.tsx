"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { HanoiEnvironmentData } from "@/types";
import { NoelSnowCap } from "@/components/NoelDecorations";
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
        pillBg: "bg-emerald-500/25 text-emerald-50 border-emerald-300/50",
        cardBg: "from-emerald-50 to-teal-50/60 border-emerald-200/80",
        badge: "bg-emerald-500 text-white",
        text: "text-emerald-900",
        sub: "text-emerald-800/85",
      };
    case "moderate":
      return {
        dot: "bg-amber-400",
        pillBg: "bg-amber-400/25 text-amber-50 border-amber-300/50",
        cardBg: "from-amber-50/90 to-yellow-50/50 border-amber-200/85",
        badge: "bg-amber-500 text-white",
        text: "text-amber-950",
        sub: "text-amber-900/85",
      };
    case "sensitive":
      return {
        dot: "bg-orange-400",
        pillBg: "bg-orange-500/30 text-orange-50 border-orange-300/55",
        cardBg: "from-orange-50 to-amber-50/60 border-orange-200/90",
        badge: "bg-orange-500 text-white",
        text: "text-orange-950",
        sub: "text-orange-900/85",
      };
    case "unhealthy":
      return {
        dot: "bg-rose-400",
        pillBg: "bg-rose-500/30 text-rose-50 border-rose-300/55",
        cardBg: "from-rose-50 to-red-50/60 border-rose-200/90",
        badge: "bg-rose-600 text-white",
        text: "text-rose-950",
        sub: "text-rose-900/85",
      };
    default:
      return {
        dot: "bg-purple-400",
        pillBg: "bg-purple-500/30 text-purple-50 border-purple-300/55",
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
      return "from-[#0E4D78] via-[#1E82A8] to-[#E69349]";
    case "partly_cloudy":
      return "from-[#123B66] via-[#216E8B] to-[#46A4B3]";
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
  className = "w-8 h-8",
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
 * THANH THỜI TIẾT & MẬT ĐỘ KHÔNG KHÍ HÀ NỘI DẠNG NGANG HIỆN ĐẠI
 * - Hiển thị trọn vẹn ở mọi kích thước khung hình (Desktop, Laptop, Tablet, Mobile)
 * - Di chuột tới (hoặc chạm trên điện thoại) sẽ cuộn mở mượt mà toàn bộ thông số AQI/PM2.5 & dự báo giờ!
 */
export function HanoiHorizontalWeatherBar() {
  const { data, refreshing, refreshNow } = useHanoiEnvironment();
  const [expanded, setExpanded] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  function handleMouseEnter() {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    setExpanded(true);
  }

  function handleMouseLeave() {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setExpanded(false);
    }, 160);
  }

  if (!data) {
    return (
      <div className="mb-4 h-15 rounded-2xl bento-card animate-pulse bg-white/75" />
    );
  }

  const pal = getAqiPalette(data.air.levelKey);
  const aqiPercent = Math.min(
    98,
    Math.max(3, Math.round((data.air.aqi / 250) * 100))
  );

  return (
    <section
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="mb-4 rounded-3xl bento-card overflow-hidden shrink-0 transition-shadow duration-300 hover:shadow-[0_18px_40px_-14px_rgba(16,40,72,0.18)]"
    >
      {/* THANH NGANG CHÍNH (Luôn gọn gàng, đầy đủ thông số sống động + đụn tuyết Noel trên nóc) */}
      <div
        onClick={() => setExpanded((v) => !v)}
        className={`relative px-4 sm:px-5 pt-4 pb-3 bg-gradient-to-r ${getSkyGradient(
          data.weather.skyTheme
        )} text-white cursor-pointer select-none overflow-hidden`}
      >
        <NoelSnowCap variant="darkGlass" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full bg-white/15 blur-2xl animate-cloud-drift"
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {/* Cụm Trái: LIVE Hà Nội + Icon + Nhiệt độ & Trạng thái */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center shrink-0 shadow-inner">
              <WeatherSkyIcon
                skyTheme={data.weather.skyTheme}
                className="w-6 h-6"
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-black/20 border border-white/15">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-80" />
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-400" />
                  </span>
                  Hà Nội
                </span>
                <span className="text-lg sm:text-xl font-black leading-none tracking-tight">
                  {data.weather.temp}°C
                </span>
                <span className="text-xs font-bold text-white/90 truncate">
                  {data.weather.conditionLabel}
                </span>
              </div>

              <div className="mt-1 flex items-center gap-3 text-[11px] text-white/80 font-medium flex-wrap">
                <span className="inline-flex items-center gap-1">
                  <Droplets className="w-3 h-3 text-sky-200" />
                  Ẩm {data.weather.humidity}%
                </span>
                <span className="inline-flex items-center gap-1">
                  <Wind className="w-3 h-3 text-teal-200" />
                  Gió {data.weather.windKmh} km/h
                </span>
                <span className="hidden sm:inline-flex items-center gap-1">
                  PM2.5: <b className="text-white">{data.air.pm25} µg/m³</b>
                </span>
              </div>
            </div>
          </div>

          {/* Cụm Phải: AQI Badge + Nút làm mới + Mũi tên cuộn mở */}
          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <span
              className={`px-2.5 py-1 rounded-full border text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-2xs ${pal.pillBg}`}
            >
              <span className={`w-2 h-2 rounded-full ${pal.dot}`} />
              <span>AQI {data.air.aqi}</span>
              <span className="hidden sm:inline font-semibold opacity-90">
                • {data.air.levelLabel.split("•")[0].trim()}
              </span>
            </span>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                refreshNow();
              }}
              disabled={refreshing}
              title={`Cập nhật lúc ${formatSyncClock(data.updatedAt)} — Bấm để làm mới`}
              className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>

            <span
              className={`w-7 h-7 rounded-full bg-black/15 flex items-center justify-center transition-transform duration-300 ${
                expanded ? "rotate-180" : ""
              }`}
              title="Di chuột hoặc bấm để xem chi tiết"
            >
              <ChevronDown className="w-4 h-4 text-white/90" />
            </span>
          </div>
        </div>
      </div>

      {/* KHU VỰC CHI TIẾT CUỘN RA MƯỢT MÀ KHI DI CHUỘT TỚI */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          expanded
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0 pointer-events-none"
        }`}
      >
        <div className="overflow-hidden">
          <div className="p-4 bg-white/95 grid grid-cols-1 md:grid-cols-12 gap-3.5 border-t border-[#E6F3F4]">
            {/* Cột trái (7/12): Chi tiết Mật độ Không khí & Bụi mịn Hà Nội */}
            <div
              className={`md:col-span-7 rounded-2xl bg-gradient-to-br ${pal.cardBg} border p-3.5 space-y-2.5`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {data.air.aqi <= 100 ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-orange-600 shrink-0" />
                  )}
                  <span className={`text-xs font-extrabold ${pal.text}`}>
                    Mật độ không khí: {data.air.levelLabel}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-black shadow-2xs ${pal.badge}`}
                >
                  US AQI {data.air.aqi}
                </span>
              </div>

              {/* Thanh phổ AQI đầy đủ kèm kim chỉ */}
              <div className="space-y-1">
                <div className="relative h-2 rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 via-55% to-rose-600 shadow-inner">
                  <span
                    style={{ left: `${aqiPercent}%` }}
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#102848] shadow-md transition-all duration-700"
                  />
                </div>
                <div className="flex justify-between text-[9.5px] font-bold text-[#102848]/50">
                  <span>0 Tốt</span>
                  <span>100 Trung bình</span>
                  <span>150 Kém</span>
                  <span>200+ Ô nhiễm</span>
                </div>
              </div>

              {/* 3 Chỉ số mật độ bụi & khí */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-white/90 border border-black/5 px-2.5 py-1.5">
                  <div className="text-[10px] font-bold text-[#102848]/55">
                    Bụi siêu mịn PM2.5
                  </div>
                  <div className="text-xs font-black text-[#102848] mt-0.5">
                    {data.air.pm25}{" "}
                    <span className="text-[9.5px] font-semibold text-[#102848]/55">
                      µg/m³
                    </span>
                  </div>
                </div>
                <div className="rounded-xl bg-white/90 border border-black/5 px-2.5 py-1.5">
                  <div className="text-[10px] font-bold text-[#102848]/55">
                    Bụi mịn PM10
                  </div>
                  <div className="text-xs font-black text-[#102848] mt-0.5">
                    {data.air.pm10}{" "}
                    <span className="text-[9.5px] font-semibold text-[#102848]/55">
                      µg/m³
                    </span>
                  </div>
                </div>
                <div className="rounded-xl bg-white/90 border border-black/5 px-2.5 py-1.5">
                  <div className="text-[10px] font-bold text-[#102848]/55">
                    Khí O₃ / NO₂
                  </div>
                  <div className="text-xs font-black text-[#102848] mt-0.5">
                    {Math.round(data.air.o3)} / {Math.round(data.air.no2)}
                  </div>
                </div>
              </div>

              <p className={`text-[11px] leading-relaxed font-medium ${pal.sub}`}>
                {data.air.advice}
              </p>
            </div>

            {/* Cột phải (5/12): Thông số khí tượng bổ sung & Dự báo các giờ tới */}
            <div className="md:col-span-5 flex flex-col justify-between gap-2.5">
              <div className="grid grid-cols-3 gap-1.5">
                <div className="rounded-xl bg-[#F4FAFA] border border-[#E2F2F3] p-2 text-center">
                  <div className="text-[9.5px] font-bold text-[#102848]/55">
                    Cảm giác
                  </div>
                  <div className="text-xs font-extrabold text-[#102848] mt-0.5">
                    {data.weather.feelsLike}°C
                  </div>
                </div>
                <div className="rounded-xl bg-[#F4FAFA] border border-[#E2F2F3] p-2 text-center">
                  <div className="text-[9.5px] font-bold text-[#102848]/55">
                    Cao / Thấp
                  </div>
                  <div className="text-xs font-extrabold text-[#102848] mt-0.5">
                    {data.weather.tempMax}° / {data.weather.tempMin}°
                  </div>
                </div>
                <div className="rounded-xl bg-[#F4FAFA] border border-[#E2F2F3] p-2 text-center">
                  <div className="text-[9.5px] font-bold text-[#102848]/55 flex items-center justify-center gap-0.5">
                    <Thermometer className="w-2.5 h-2.5 text-amber-500" />
                    Tia UV
                  </div>
                  <div className="text-xs font-extrabold text-[#102848] mt-0.5">
                    {data.weather.uvIndex}
                  </div>
                </div>
              </div>

              {data.hourly.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[#102848]/50">
                    <span>Dự báo giờ tới</span>
                    <span>Cập nhật {formatSyncClock(data.updatedAt)}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {data.hourly.map((h) => (
                      <div
                        key={h.timeLabel}
                        className="rounded-xl bg-[#F4FAFA] hover:bg-[#E8F6F7] border border-[#E2F2F3] py-2 px-1 text-center transition"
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
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Popover chi tiết khi bấm huy hiệu Thời tiết trên Header (dùng ở mọi tab)
 */
export function HanoiWeatherWidget({ onClose }: { onClose?: () => void }) {
  const { data, refreshing, refreshNow } = useHanoiEnvironment();

  if (!data) {
    return (
      <div className="bento-card rounded-3xl p-5 space-y-3 animate-pulse shrink-0">
        <div className="h-24 rounded-2xl bg-[#E6F4F5]" />
        <div className="h-20 rounded-2xl bg-[#EFF8F9]" />
      </div>
    );
  }

  const pal = getAqiPalette(data.air.levelKey);
  const aqiPercent = Math.min(
    98,
    Math.max(3, Math.round((data.air.aqi / 250) * 100))
  );

  return (
    <section className="bento-card rounded-3xl overflow-hidden shrink-0 max-h-[82vh] overflow-y-auto">
      <div
        className={`relative p-4 pt-5 bg-gradient-to-br ${getSkyGradient(
          data.weather.skyTheme
        )} text-white`}
      >
        <NoelSnowCap variant="darkGlass" />
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/20 border border-white/15 text-[10.5px] font-extrabold uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>Hà Nội • Realtime</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-white/75">
              {formatSyncClock(data.updatedAt)}
            </span>
            <button
              type="button"
              onClick={refreshNow}
              disabled={refreshing}
              className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <RefreshCw
                className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <div>
            <div className="text-3xl font-black leading-none">
              {data.weather.temp}°C
            </div>
            <div className="text-xs font-bold mt-1">
              {data.weather.conditionLabel}
            </div>
            <div className="text-[11px] text-white/80 mt-0.5">
              Cảm giác {data.weather.feelsLike}° • Cao {data.weather.tempMax}° /
              Thấp {data.weather.tempMin}°
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
            <WeatherSkyIcon
              skyTheme={data.weather.skyTheme}
              className="w-7 h-7"
            />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
          <div className="rounded-xl bg-black/20 py-1.5 px-2">
            <div className="text-[9.5px] text-white/70">Độ ẩm</div>
            <div className="text-xs font-extrabold">
              {data.weather.humidity}%
            </div>
          </div>
          <div className="rounded-xl bg-black/20 py-1.5 px-2">
            <div className="text-[9.5px] text-white/70">Sức gió</div>
            <div className="text-xs font-extrabold">
              {data.weather.windKmh} km/h
            </div>
          </div>
          <div className="rounded-xl bg-black/20 py-1.5 px-2">
            <div className="text-[9.5px] text-white/70">Tia UV</div>
            <div className="text-xs font-extrabold">{data.weather.uvIndex}</div>
          </div>
        </div>
      </div>

      <div className="p-3.5 space-y-3 bg-white">
        <div
          className={`rounded-2xl bg-gradient-to-br ${pal.cardBg} border p-3 space-y-2`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className={`text-xs font-extrabold ${pal.text}`}>
              {data.air.levelLabel}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10.5px] font-black ${pal.badge}`}
            >
              AQI {data.air.aqi}
            </span>
          </div>
          <div className="relative h-2 rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-600">
            <span
              style={{ left: `${aqiPercent}%` }}
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-white border-2 border-[#102848]"
            />
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-lg bg-white/85 p-1.5">
              <div className="text-[9px] text-[#102848]/55 font-bold">PM2.5</div>
              <div className="text-[11px] font-black text-[#102848]">
                {data.air.pm25}
              </div>
            </div>
            <div className="rounded-lg bg-white/85 p-1.5">
              <div className="text-[9px] text-[#102848]/55 font-bold">PM10</div>
              <div className="text-[11px] font-black text-[#102848]">
                {data.air.pm10}
              </div>
            </div>
            <div className="rounded-lg bg-white/85 p-1.5">
              <div className="text-[9px] text-[#102848]/55 font-bold">O₃/NO₂</div>
              <div className="text-[11px] font-black text-[#102848]">
                {Math.round(data.air.o3)}/{Math.round(data.air.no2)}
              </div>
            </div>
          </div>
          <p className={`text-[10.5px] leading-relaxed ${pal.sub}`}>
            {data.air.advice}
          </p>
        </div>
      </div>
    </section>
  );
}
