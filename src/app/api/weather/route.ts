import { NextResponse } from "next/server";
import { HanoiEnvironmentData, HanoiHourlyPoint } from "@/types";

export const dynamic = "force-dynamic";

// Tọa độ trung tâm Thủ đô Hà Nội (Hoàn Kiếm / Ba Đình)
const HANOI_LAT = 21.0285;
const HANOI_LON = 105.8542;
const CACHE_TTL_MS = 45_000;

let cachedSnapshot: { data: HanoiEnvironmentData; fetchedAt: number } | null =
  null;

function pm25ToUsAqi(pm25: number): number {
  const c = Math.max(0, pm25);
  if (c <= 12.0) return Math.round((50 / 12.0) * c);
  if (c <= 35.4) return Math.round(((100 - 51) / (35.4 - 12.1)) * (c - 12.1) + 51);
  if (c <= 55.4)
    return Math.round(((150 - 101) / (55.4 - 35.5)) * (c - 35.5) + 101);
  if (c <= 150.4)
    return Math.round(((200 - 151) / (150.4 - 55.5)) * (c - 55.5) + 151);
  if (c <= 250.4)
    return Math.round(((300 - 201) / (250.4 - 150.5)) * (c - 150.5) + 201);
  return Math.min(500, Math.round(((500 - 301) / (500.4 - 250.5)) * (c - 250.5) + 301));
}

function classifyAqi(aqi: number): {
  levelKey: HanoiEnvironmentData["air"]["levelKey"];
  levelLabel: string;
  advice: string;
} {
  if (aqi <= 50) {
    return {
      levelKey: "good",
      levelLabel: "Trong lành • Tốt",
      advice:
        "Không khí Hà Nội đang thoáng sạch, rất lý tưởng để di chuyển, mở cửa đón gió và quay chụp ngoại cảnh.",
    };
  }
  if (aqi <= 100) {
    return {
      levelKey: "moderate",
      levelLabel: "Trung bình • Ổn định",
      advice:
        "Chất lượng không khí ở ngưỡng chấp nhận được; người có cơ địa nhạy cảm hô hấp nên mang khẩu trang nhẹ khi đi đường đông.",
    };
  }
  if (aqi <= 150) {
    return {
      levelKey: "sensitive",
      levelLabel: "Kém • Bụi mịn tăng",
      advice:
        "Mật độ bụi mịn PM2.5 đang cao — mọi người nhớ đeo khẩu trang lọc bụi mịn khi di chuyển ngoài trời nhé!",
    };
  }
  if (aqi <= 200) {
    return {
      levelKey: "unhealthy",
      levelLabel: "Ô nhiễm • Xấu",
      advice:
        "Không khí Hà Nội đang ô nhiễm rõ rệt. Hạn chế ở ngoài trời lâu, bắt buộc đeo khẩu trang chống bụi PM2.5 và nhỏ nước muối sinh lý.",
    };
  }
  return {
    levelKey: "very_unhealthy",
    levelLabel: "Rất xấu • Cảnh báo bụi dày",
    advice:
      "Cảnh báo mật độ bụi siêu mịn rất đặc! Nên đóng kín cửa kính, bật máy lọc không khí và hạn chế tối đa hoạt động ngoài trời.",
  };
}

function mapWmoWeather(
  code: number,
  isDay: boolean
): {
  label: string;
  skyTheme: HanoiEnvironmentData["weather"]["skyTheme"];
} {
  if (code === 0) {
    return {
      label: isDay ? "Trời nắng quang đãng" : "Đêm quang mây",
      skyTheme: isDay ? "sunny" : "night",
    };
  }
  if (code === 1 || code === 2) {
    return {
      label: isDay ? "Nắng dịu, mây rải rác" : "Đêm ít mây",
      skyTheme: isDay ? "partly_cloudy" : "night",
    };
  }
  if (code === 3) {
    return {
      label: "Nhiều mây dịu mát",
      skyTheme: isDay ? "cloudy" : "night",
    };
  }
  if (code === 45 || code === 48) {
    return {
      label: "Sương mù nhẹ đặc trưng Hà Nội",
      skyTheme: "cloudy",
    };
  }
  if (code >= 51 && code <= 57) {
    return {
      label: "Mưa phùn lất phất",
      skyTheme: "rainy",
    };
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return {
      label: code >= 65 || code === 82 ? "Mưa rào nặng hạt" : "Mưa nhẹ rải rác",
      skyTheme: "rainy",
    };
  }
  if (code >= 95) {
    return {
      label: "Mưa dông nhiệt đới",
      skyTheme: "storm",
    };
  }
  return {
    label: isDay ? "Thời tiết dễ chịu" : "Đêm mát mẻ",
    skyTheme: isDay ? "partly_cloudy" : "night",
  };
}

function buildFallbackHanoiData(): HanoiEnvironmentData {
  const vnNow = new Date(Date.now() + 7 * 3600_000);
  const h = vnNow.getUTCHours();
  const isDay = h >= 6 && h < 18;
  const baseTemp = isDay ? 24 : 20;
  const pm25 = 34.5;
  const aqi = pm25ToUsAqi(pm25);
  const airMeta = classifyAqi(aqi);
  const sky = mapWmoWeather(2, isDay);

  const hourly: HanoiHourlyPoint[] = [1, 3, 5, 7].map((offset) => {
    const fh = (h + offset) % 24;
    return {
      timeLabel: `${String(fh).padStart(2, "0")}:00`,
      temp: fh >= 11 && fh <= 15 ? baseTemp + 2 : baseTemp - 1,
      weatherCode: 2,
      rainChance: 15,
    };
  });

  return {
    city: "Hà Nội",
    districtHint: "Trung tâm Nội thành • Realtime",
    updatedAt: new Date().toISOString(),
    source: "fallback",
    weather: {
      temp: baseTemp,
      feelsLike: baseTemp + 1,
      tempMin: 19,
      tempMax: 26,
      humidity: 72,
      windKmh: 9.5,
      cloudCover: 48,
      uvIndex: isDay ? 4.2 : 0,
      precipitation: 0,
      weatherCode: 2,
      conditionLabel: sky.label,
      skyTheme: sky.skyTheme,
      isDay,
    },
    air: {
      aqi,
      levelKey: airMeta.levelKey,
      levelLabel: airMeta.levelLabel,
      advice: airMeta.advice,
      pm25,
      pm10: 52.4,
      no2: 21.0,
      o3: 46.0,
      co: 410,
    },
    hourly,
  };
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const forceRefresh = url.searchParams.get("force") === "1";

  if (
    !forceRefresh &&
    cachedSnapshot &&
    Date.now() - cachedSnapshot.fetchedAt < CACHE_TTL_MS
  ) {
    return NextResponse.json({
      ...cachedSnapshot.data,
      source: "cache",
    });
  }

  try {
    const weatherUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${HANOI_LAT}&longitude=${HANOI_LON}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m` +
      `&hourly=temperature_2m,weather_code,precipitation_probability` +
      `&daily=temperature_2m_max,temperature_2m_min,uv_index_max` +
      `&timezone=Asia%2FBangkok&forecast_days=2`;

    const airUrl =
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${HANOI_LAT}&longitude=${HANOI_LON}` +
      `&current=us_aqi,european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone,uv_index` +
      `&timezone=Asia%2FBangkok`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);

    const [weatherRes, airRes] = await Promise.all([
      fetch(weatherUrl, { cache: "no-store", signal: controller.signal }),
      fetch(airUrl, { cache: "no-store", signal: controller.signal }),
    ]);

    clearTimeout(timer);

    if (!weatherRes.ok || !airRes.ok) {
      throw new Error(`Upstream status ${weatherRes.status}/${airRes.status}`);
    }

    const [wJson, aJson] = await Promise.all([
      weatherRes.json(),
      airRes.json(),
    ]);

    const curW = wJson.current || {};
    const curA = aJson.current || {};
    const dailyW = wJson.daily || {};
    const hourlyW = wJson.hourly || {};

    const isDay = Number(curW.is_day ?? 1) === 1;
    const weatherCode = Number(curW.weather_code ?? 1);
    const sky = mapWmoWeather(weatherCode, isDay);

    const pm25 = Math.round(Number(curA.pm2_5 ?? 25) * 10) / 10;
    const pm10 = Math.round(Number(curA.pm10 ?? pm25 * 1.5) * 10) / 10;
    const rawUsAqi = Number(curA.us_aqi);
    const aqi =
      Number.isFinite(rawUsAqi) && rawUsAqi > 0
        ? Math.round(rawUsAqi)
        : pm25ToUsAqi(pm25);
    const airMeta = classifyAqi(aqi);

    // Lấy 4 mốc giờ kế tiếp tính từ giờ hiện tại ở Hà Nội
    const vnNow = new Date(Date.now() + 7 * 3600_000);
    const currentHourIsoPrefix = `${vnNow.getUTCFullYear()}-${String(
      vnNow.getUTCMonth() + 1
    ).padStart(2, "0")}-${String(vnNow.getUTCDate()).padStart(2, "0")}T${String(
      vnNow.getUTCHours()
    ).padStart(2, "0")}`;

    const times: string[] = Array.isArray(hourlyW.time) ? hourlyW.time : [];
    const hTemps: number[] = Array.isArray(hourlyW.temperature_2m)
      ? hourlyW.temperature_2m
      : [];
    const hCodes: number[] = Array.isArray(hourlyW.weather_code)
      ? hourlyW.weather_code
      : [];
    const hRain: number[] = Array.isArray(hourlyW.precipitation_probability)
      ? hourlyW.precipitation_probability
      : [];

    let startIdx = times.findIndex((t) => t.startsWith(currentHourIsoPrefix));
    if (startIdx < 0) startIdx = 0;

    const hourly: HanoiHourlyPoint[] = [2, 4, 6, 8]
      .map((step) => {
        const idx = startIdx + step;
        if (idx >= times.length) return null;
        const timePart = times[idx].split("T")[1] || "00:00";
        return {
          timeLabel: timePart.slice(0, 5),
          temp: Math.round(Number(hTemps[idx] ?? curW.temperature_2m ?? 24)),
          weatherCode: Number(hCodes[idx] ?? weatherCode),
          rainChance: Math.round(Number(hRain[idx] ?? 0)),
        };
      })
      .filter((x): x is HanoiHourlyPoint => Boolean(x));

    const temp = Math.round(Number(curW.temperature_2m ?? 24) * 10) / 10;
    const snapshot: HanoiEnvironmentData = {
      city: "Hà Nội",
      districtHint: "Trạm quan trắc Thủ đô • Realtime",
      updatedAt: new Date().toISOString(),
      source: "live",
      weather: {
        temp,
        feelsLike:
          Math.round(Number(curW.apparent_temperature ?? temp) * 10) / 10,
        tempMin: Math.round(
          Number(dailyW.temperature_2m_min?.[0] ?? temp - 3)
        ),
        tempMax: Math.round(
          Number(dailyW.temperature_2m_max?.[0] ?? temp + 3)
        ),
        humidity: Math.round(Number(curW.relative_humidity_2m ?? 70)),
        windKmh: Math.round(Number(curW.wind_speed_10m ?? 8) * 10) / 10,
        cloudCover: Math.round(Number(curW.cloud_cover ?? 40)),
        uvIndex:
          Math.round(
            Number(curA.uv_index ?? (isDay ? dailyW.uv_index_max?.[0] ?? 4 : 0)) *
              10
          ) / 10,
        precipitation: Math.round(Number(curW.precipitation ?? 0) * 10) / 10,
        weatherCode,
        conditionLabel: sky.label,
        skyTheme: sky.skyTheme,
        isDay,
      },
      air: {
        aqi,
        levelKey: airMeta.levelKey,
        levelLabel: airMeta.levelLabel,
        advice: airMeta.advice,
        pm25,
        pm10,
        no2: Math.round(Number(curA.nitrogen_dioxide ?? 18) * 10) / 10,
        o3: Math.round(Number(curA.ozone ?? 42) * 10) / 10,
        co: Math.round(Number(curA.carbon_monoxide ?? 360)),
      },
      hourly,
    };

    cachedSnapshot = { data: snapshot, fetchedAt: Date.now() };
    return NextResponse.json(snapshot);
  } catch (err) {
    console.warn("[GET /api/weather fallback]", err);
    if (cachedSnapshot) {
      return NextResponse.json({
        ...cachedSnapshot.data,
        source: "cache",
      });
    }
    return NextResponse.json(buildFallbackHanoiData());
  }
}
