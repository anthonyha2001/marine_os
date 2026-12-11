// The pitch check of the propeller guide (D-097). Rule of thumb published by Mercury Marine and West Marine:
// every 2 inches less pitch raises full-throttle engine speed by about 300 to 400 RPM, and the other way round.
// It is an estimate; the real answer comes from a sea trial.

export type PitchAdvice =
  | { kind: "ok" }
  | { kind: "lower" | "raise"; from: number; to: number; gap: number }
  | { kind: "invalid"; reason: string };

/** What to change, in whole inches of pitch, so the measured full-throttle RPM lands in the engine maker's range. */
export function pitchAdvice(rangeLow: number, rangeHigh: number, measured: number): PitchAdvice {
  if (![rangeLow, rangeHigh, measured].every((n) => Number.isFinite(n) && n > 0)) return { kind: "invalid", reason: "Enter the three engine speeds." };
  if (rangeLow >= rangeHigh) return { kind: "invalid", reason: "The lowest speed of the range must be below the highest." };
  if (rangeHigh > 12000 || measured > 12000) return { kind: "invalid", reason: "Engine speeds are in revolutions per minute (for example 5000 to 6000)." };
  if (measured >= rangeLow && measured <= rangeHigh) return { kind: "ok" };
  const gap = measured < rangeLow ? rangeLow - measured : measured - rangeHigh;
  // 300-400 RPM per 2 inches = 150-200 RPM per inch: the fewest and most inches that close the gap
  const from = Math.max(1, Math.ceil(gap / 200));
  const to = Math.max(from, Math.ceil(gap / 150));
  return { kind: measured < rangeLow ? "lower" : "raise", from, to, gap };
}
