// Boat rental rules shared by the app, the website and the tests (D-083). No database access here.

export const RENTAL_STATUS = {
  REQUESTED: "Request",
  CONFIRMED: "Confirmed",
  OUT: "Out",
  RETURNED: "Returned",
  DECLINED: "Declined",
  CANCELLED: "Cancelled",
} as const;
export type RentalStatus = keyof typeof RENTAL_STATUS;

/** Bookings that hold the boat: two of these may never overlap. A request does not hold it yet. */
export const HOLDING: RentalStatus[] = ["CONFIRMED", "OUT"];

/** Days of a rental, first and last day included ("2026-07-01" to "2026-07-03" = 3 days). 0 when the dates are wrong. */
export function rentalDays(start: string, end: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return 0;
  const d = (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000;
  return Number.isFinite(d) && d >= 0 ? d + 1 : 0;
}

/** The price of a rental: days × day price, rounded to the cent. */
export function rentalTotal(days: number, dayPrice: number): number {
  return Math.round(days * dayPrice * 100) / 100;
}

/** Two day ranges (both ends included, "YYYY-MM-DD") share at least one day. */
export function overlaps(a: { start: string; end: string }, b: { start: string; end: string }): boolean {
  return a.start <= b.end && b.start <= a.end;
}

/** The first booking of the list that holds the boat on one of the days asked for, if any. */
export function clash<T extends { start: string; end: string; status: string }>(range: { start: string; end: string }, bookings: T[]): T | undefined {
  return bookings.find((b) => HOLDING.includes(b.status as RentalStatus) && overlaps(range, b));
}

/** Longest rental taken from the website, in days. Longer ones are arranged by phone. */
export const MAX_RENTAL_DAYS = 30;
