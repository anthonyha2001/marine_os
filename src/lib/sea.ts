// Plain words for a sea forecast (D-105). Wave heights use the WMO / Douglas sea state names, wind the Beaufort
// names, the sky the WMO weather codes Open-Meteo returns. Only words for numbers: no advice is made up here.

export type SeaDay = {
  date: string; // yyyy-mm-dd, local to the marina
  code: number | null; // WMO weather code
  tempMax: number | null; // °C
  windMax: number | null; // knots
  gustMax: number | null; // knots
  windDir: number | null; // degrees the wind comes from
  waveMax: number | null; // metres
};

/** WMO sea state (Douglas): the name for the largest waves of the day. */
export function seaState(m: number | null): string | null {
  if (m == null || !Number.isFinite(m)) return null;
  if (m < 0.1) return "calm";
  if (m <= 0.5) return "smooth";
  if (m <= 1.25) return "slight";
  if (m <= 2.5) return "moderate";
  if (m <= 4) return "rough";
  if (m <= 6) return "very rough";
  return "high";
}

/** Beaufort name for a wind speed in knots. */
export function windWord(kn: number | null): string | null {
  if (kn == null || !Number.isFinite(kn)) return null;
  const limits: [number, string][] = [
    [1, "calm"],
    [4, "light air"],
    [7, "light breeze"],
    [11, "gentle breeze"],
    [17, "moderate breeze"],
    [22, "fresh breeze"],
    [28, "strong breeze"],
    [34, "near gale"],
    [41, "gale"],
    [48, "strong gale"],
  ];
  for (const [max, word] of limits) if (kn < max) return word;
  return "storm";
}

const POINTS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
/** "NW" for 315: where the wind comes from, on 8 points. */
export function compass(deg: number | null): string | null {
  if (deg == null || !Number.isFinite(deg)) return null;
  return POINTS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

/** WMO weather code in a few words. */
export function skyWord(code: number | null): string | null {
  if (code == null) return null;
  if (code === 0) return "Clear sky";
  if (code <= 2) return "Partly cloudy";
  if (code === 3) return "Cloudy";
  if (code === 45 || code === 48) return "Fog";
  if (code >= 51 && code <= 57) return "Drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "Rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "Snow";
  if (code >= 95) return "Thunderstorms";
  return null;
}

/** The kind of sky, for a small drawing: sun, cloud, rain or storm. */
export function skyKind(code: number | null): "sun" | "part" | "cloud" | "rain" | "storm" | null {
  if (code == null) return null;
  if (code === 0) return "sun";
  if (code <= 2) return "part";
  if (code === 3 || code === 45 || code === 48) return "cloud";
  if (code >= 95) return "storm";
  return "rain";
}

/** A day the numbers alone call rough: strong breeze or more, gusts from 28 knots, or waves over 2.5 m. */
export function roughDay(d: Pick<SeaDay, "windMax" | "gustMax" | "waveMax">): boolean {
  return (d.windMax ?? 0) >= 22 || (d.gustMax ?? 0) >= 28 || (d.waveMax ?? 0) > 2.5;
}

/** "33.8938, 35.5018" (as Google Maps copies it) into a latitude and longitude; null when it is not one. */
export function parseCoordinates(text: string): { lat: number; lng: number } | null {
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(text);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
