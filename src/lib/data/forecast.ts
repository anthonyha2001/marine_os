import "server-only";
import { cacheLife } from "next/cache";
import type { SeaDay } from "@/lib/sea";

// The sea forecast (D-105) from Open-Meteo (open-meteo.com, free, CC BY 4.0, attribution shown with it): wind and sky
// from the weather model, waves from the marine model, 7 days, for the company's own spot only. Kept for an hour.
// Nothing about a customer is sent. Any failure gives no forecast: the pages then show none, never a guess.

const DAYS = 7;

type Daily = Record<string, (number | null)[] | string[]>;

async function getJson(url: string): Promise<{ daily?: Daily } | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    return res.ok ? ((await res.json()) as { daily?: Daily }) : null;
  } catch {
    return null;
  }
}

export async function seaForecast(lat: number | null | undefined, lng: number | null | undefined): Promise<SeaDay[] | null> {
  "use cache";
  cacheLife("hours");
  if (lat == null || lng == null) return null;
  const at = `latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&timezone=Asia%2FBeirut&forecast_days=${DAYS}`;
  const [weather, marine] = await Promise.all([
    getJson(`https://api.open-meteo.com/v1/forecast?${at}&daily=weather_code,temperature_2m_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant&wind_speed_unit=kn`),
    getJson(`https://marine-api.open-meteo.com/v1/marine?${at}&daily=wave_height_max`),
  ]);
  const w = weather?.daily;
  if (!w || !Array.isArray(w.time)) return null;
  const num = (d: Daily | undefined, k: string, i: number) => {
    const v = d?.[k]?.[i];
    return typeof v === "number" && Number.isFinite(v) ? v : null;
  };
  const marineAt = (date: string) => (marine?.daily?.time as string[] | undefined)?.indexOf(date) ?? -1;
  return (w.time as string[]).map((date, i) => ({
    date,
    code: num(w, "weather_code", i),
    tempMax: num(w, "temperature_2m_max", i),
    windMax: num(w, "wind_speed_10m_max", i),
    gustMax: num(w, "wind_gusts_10m_max", i),
    windDir: num(w, "wind_direction_10m_dominant", i),
    waveMax: marineAt(date) >= 0 ? num(marine!.daily, "wave_height_max", marineAt(date)) : null,
  }));
}
