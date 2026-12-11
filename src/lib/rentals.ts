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

/** The first booking of the list that holds the boat on one of the days (or half day) asked for, if any. */
export function clash<T extends { start: string; end: string; status: string; slot?: string }>(range: { start: string; end: string; slot?: string }, bookings: T[]): T | undefined {
  return bookings.find((b) => HOLDING.includes(b.status as RentalStatus) && slotsClash(range, b));
}

/** Money as the rental screens show it: "$1,250", "$84.70", "−$84.70". */
export function rentalUsd(n: number) {
  const a = Math.round(Math.abs(n) * 100) / 100;
  return `${n < 0 ? "−" : ""}$${a.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(a) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

// ── Half days (D-085) ──

export const SLOTS = { DAY: "Full day", AM: "Morning", PM: "Afternoon" } as const;
export type Slot = keyof typeof SLOTS;
export const isSlot = (v: unknown): v is Slot => v === "DAY" || v === "AM" || v === "PM";

/** Two rentals need the boat at the same time: they share a day, unless both are one-day rentals of opposite halves. */
export function slotsClash(a: { start: string; end: string; slot?: string }, b: { start: string; end: string; slot?: string }): boolean {
  if (!overlaps(a, b)) return false;
  const half = (r: { start: string; end: string; slot?: string }) => r.start === r.end && (r.slot === "AM" || r.slot === "PM");
  return !(half(a) && half(b) && a.slot !== b.slot);
}

// ── Prices (D-085): weekend price, seasons, longer-rental discount, half-day price, extras ──

export type Season = { name: string; from: string; to: string; percent: number }; // from/to "MM-DD", may run over the new year
export type Discount = { minDays: number; percent: number };
export type PriceLine = { label: string; amount: number };
export type ExtraPick = { id?: string; name: string; price: number; per: "BOOKING" | "DAY"; quantity: number };

const r2 = (n: number) => Math.round(n * 100) / 100;
const plusDays = (s: string, n: number) => new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const usd = (n: number) => rentalUsd(n);

/** Saturday or Sunday (the Lebanese weekend). */
export const isWeekend = (day: string) => [0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay());

/** The season a day falls in, if any (the first that matches). */
export function seasonOf(day: string, seasons: Season[]): Season | undefined {
  const md = day.slice(5);
  return seasons.find((s) => (s.from <= s.to ? md >= s.from && md <= s.to : md >= s.from || md <= s.to));
}

/** The best longer-rental discount for this many days. */
export const discountFor = (days: number, discounts: Discount[]) => discounts.filter((d) => days >= d.minDays && d.percent > 0).sort((a, b) => b.percent - a.percent)[0];

export type Quote = { days: number; lines: PriceLine[]; rental: number; extras: (ExtraPick & { amount: number })[]; extrasTotal: number; total: number };

/**
 * The price of a rental, line by line. Each day costs the weekend price on Saturday and Sunday (when the boat has one),
 * the day price otherwise, moved by the season's percent; then the longer-rental discount. A half day costs the half-day price.
 * Extras are per booking or per day (× days; a half day counts as one).
 */
export function quote(input: {
  start: string;
  end: string;
  slot?: Slot;
  boat: { dayPrice: number; halfDayPrice?: number | null; weekendPrice?: number | null };
  seasons?: Season[];
  discounts?: Discount[];
  extras?: ExtraPick[];
}): Quote {
  const days = rentalDays(input.start, input.end);
  const seasons = input.seasons ?? [];
  const half = days === 1 && (input.slot === "AM" || input.slot === "PM") && input.boat.halfDayPrice != null;
  const groups = new Map<string, { n: number; each: number }>();
  for (let i = 0; i < days; i++) {
    const day = plusDays(input.start, i);
    const season = seasonOf(day, seasons);
    const weekend = !half && isWeekend(day) && input.boat.weekendPrice != null;
    const base = half ? input.boat.halfDayPrice! : weekend ? input.boat.weekendPrice! : input.boat.dayPrice;
    const each = r2(base * (1 + (season?.percent ?? 0) / 100));
    const what = half ? `Half day (${SLOTS[input.slot!].toLowerCase()})` : weekend ? "weekend day" : "day";
    const key = `${what}|${season ? `${season.name} ${season.percent > 0 ? "+" : ""}${season.percent}%` : ""}|${each}`;
    const g = groups.get(key) ?? { n: 0, each };
    g.n += 1;
    groups.set(key, g);
  }
  const lines: PriceLine[] = [...groups].map(([key, g]) => {
    const [what, season] = key.split("|");
    const label = half ? what : `${g.n} ${what}${g.n === 1 ? "" : "s"} × ${usd(g.each)}`;
    return { label: season ? `${label} · ${season}` : label, amount: r2(g.n * g.each) };
  });
  const gross = r2(lines.reduce((s, l) => s + l.amount, 0));
  const disc = half ? undefined : discountFor(days, input.discounts ?? []);
  if (disc) lines.push({ label: `${disc.minDays}+ days, ${disc.percent}% off`, amount: -r2((gross * disc.percent) / 100) });
  const rental = r2(lines.reduce((s, l) => s + l.amount, 0));
  const extras = (input.extras ?? [])
    .filter((e) => e.quantity > 0)
    .map((e) => ({ ...e, amount: r2(e.price * e.quantity * (e.per === "DAY" ? Math.max(days, 1) : 1)) }));
  const extrasTotal = r2(extras.reduce((s, e) => s + e.amount, 0));
  return { days, lines, rental, extras, extrasTotal, total: r2(rental + extrasTotal) };
}

/** Fuel in eighths of a tank, as noted at pick-up and return. */
export const FUEL_LEVELS = ["Empty", "1/8", "1/4", "3/8", "1/2", "5/8", "3/4", "7/8", "Full"];

// ── Money at the desk (D-085) ──

export const PAYMENT_KIND = { PAYMENT: "Payment", REFUND: "Refund", DEPOSIT: "Deposit taken", DEPOSIT_BACK: "Deposit given back" } as const;
export const PAYMENT_METHOD = { CASH: "Cash", CARD: "Card", TRANSFER: "Bank transfer", DEPOSIT: "From the deposit" } as const;
export const CHARGE_KIND = { FUEL: "Fuel", DAMAGE: "Damage", LATE: "Late return", CLEANING: "Cleaning", OTHER: "Other" } as const;

/** What the customer owes and what deposit the desk holds, from the booking's lines and payments. */
export function balance(b: { total: number; extrasTotal: number; charges: { amount: number }[]; payments: { kind: string; method: string; amount: number }[] }) {
  const due = r2(b.total + b.extrasTotal + b.charges.reduce((s, c) => s + c.amount, 0));
  const sum = (f: (p: { kind: string; method: string }) => boolean) => r2(b.payments.filter(f).reduce((s, p) => s + p.amount, 0));
  const paid = r2(sum((p) => p.kind === "PAYMENT") - sum((p) => p.kind === "REFUND"));
  const depositHeld = r2(sum((p) => p.kind === "DEPOSIT") - sum((p) => p.kind === "DEPOSIT_BACK") - sum((p) => p.kind === "PAYMENT" && p.method === "DEPOSIT"));
  return { due, paid, left: r2(due - paid), depositHeld };
}

/** Days late at the return: days after the last day (0 when on time). */
export function lateDays(end: string, returnedOn: string) {
  const d = rentalDays(end, returnedOn);
  return d > 1 ? d - 1 : 0;
}

/** Share of the days in [from, to] each boat was held (confirmed, out or returned), 0-1. A half day counts as half. */
export function utilisation(bookings: { start: string; end: string; slot?: string; status: string }[], from: string, to: string) {
  const span = rentalDays(from, to);
  if (!span) return 0;
  let used = 0;
  for (const b of bookings) {
    if (!["CONFIRMED", "OUT", "RETURNED"].includes(b.status) || !overlaps(b, { start: from, end: to })) continue;
    const s = b.start < from ? from : b.start;
    const e = b.end > to ? to : b.end;
    used += b.start === b.end && (b.slot === "AM" || b.slot === "PM") ? 0.5 : rentalDays(s, e);
  }
  return Math.min(used / span, 1);
}

/** Longest rental taken from the website, in days. Longer ones are arranged by phone. */
export const MAX_RENTAL_DAYS = 30;

/** Badge colour of each status in the app. */
export const RENTAL_TONE = { REQUESTED: "amber", CONFIRMED: "blue", OUT: "green", RETURNED: "gray", DECLINED: "gray", CANCELLED: "gray" } as const;
