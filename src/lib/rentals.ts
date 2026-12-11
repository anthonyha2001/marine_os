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

/** The first booking of the list that holds the boat on one of the days (or hours) asked for, if any. */
export function clash<T extends Range & { status: string }>(range: Range, bookings: T[]): T | undefined {
  return bookings.find((b) => HOLDING.includes(b.status as RentalStatus) && timesClash(range, b));
}

/** Money as the rental screens show it: "$1,250", "$84.70", "−$84.70". */
export function rentalUsd(n: number) {
  const a = Math.round(Math.abs(n) * 100) / 100;
  return `${n < 0 ? "−" : ""}$${a.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(a) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

// ── Rentals by the hour (D-086) ──

/** A rental: whole days, or hours on one day (minutes after midnight). */
export type Range = { start: string; end: string; startMinute?: number | null; endMinute?: number | null };
export type HourPackage = { hours: number; price: number };

/** "09:30" from 570. */
export const hm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
/** 570 from "09:30"; null when the text is not a time. */
export function minutesOf(text: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const v = Number(m[1]) * 60 + Number(m[2]);
  return Number(m[2]) < 60 && v >= 0 && v <= 24 * 60 ? v : null;
}

/** The hours of a one-day rental by the hour, or null for whole days. */
export function timeOf(r: Range): [number, number] | null {
  return r.start === r.end && r.startMinute != null && r.endMinute != null ? [r.startMinute, r.endMinute] : null;
}

/** Two rentals need the boat at the same time: they share a day, unless both are by the hour on that day and the hours don't meet. */
export function timesClash(a: Range, b: Range): boolean {
  if (!overlaps(a, b)) return false;
  const ta = timeOf(a);
  const tb = timeOf(b);
  if (!ta || !tb) return true;
  return ta[0] < tb[1] && tb[0] < ta[1];
}

type HourBoat = { hourPrice?: number | null; minHours?: number | null; packages?: HourPackage[] | null };
export const byTheHour = (boat: HourBoat) => boat.hourPrice != null || (boat.packages?.length ?? 0) > 0;

/** The price of so many hours: the package of that length if there is one, else hours × the hour price; null when not offered. */
export function hoursPrice(boat: HourBoat, hours: number): number | null {
  const p = boat.packages?.find((x) => x.hours === hours);
  if (p) return p.price;
  if (boat.hourPrice == null || hours < (boat.minHours ?? 1)) return null;
  return r2(boat.hourPrice * hours);
}

/** The lengths (in hours) a boat can be taken for on one day: its packages, and every whole hour from the minimum when it has an hour price. */
export function hourChoices(boat: HourBoat, maxHours: number): number[] {
  const set = new Set((boat.packages ?? []).map((p) => p.hours));
  if (boat.hourPrice != null) for (let h = Math.max(boat.minHours ?? 1, 1); h <= maxHours; h++) set.add(h);
  return [...set].filter((h) => h > 0 && h <= maxHours).sort((a, b) => a - b);
}

/** Start times (every half hour) when the boat is free for that long on that day, inside the opening hours. */
export function freeStarts(day: string, minutes: number, taken: (Range & { status?: string })[], open: { from: number; to: number }) {
  const starts: number[] = [];
  for (let t = open.from; t + minutes <= open.to; t += 30) {
    const want = { start: day, end: day, startMinute: t, endMinute: t + minutes };
    if (!taken.some((x) => timesClash(want, x))) starts.push(t);
  }
  return starts;
}

/** A boat whose name reads as test data ("example", "test boat", "demo"): kept in the app, never shown on the website. */
export const looksLikeTest = (name: string) => /^\s*(example|test|testing|demo|sample|placeholder|dummy|xxx+|asdf)\b/i.test(name) || name.trim().length < 2;

// ── Opening hours (D-087): a week of hours, and other hours on single dates ──

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export type DayHours = { open: boolean; from: number; to: number };
export type OpenRules = { openFrom: number; openTo: number; week?: DayHours[] | null; dates?: Record<string, { from: number; to: number }> | null };

/** The seven days, Monday first; missing days take the usual hours. */
export function weekOf(r: OpenRules): DayHours[] {
  return WEEKDAYS.map((_, i) => r.week?.[i] ?? { open: true, from: r.openFrom, to: r.openTo });
}
/** Monday = 0 … Sunday = 6. */
export const weekdayOf = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

/** The hours on a date, or null when the business is closed that day. A date's own hours win over its weekday. */
export function hoursOn(day: string, r: OpenRules): { from: number; to: number } | null {
  const own = r.dates?.[day];
  if (own) return { from: own.from, to: own.to };
  const w = weekOf(r)[weekdayOf(day)];
  return w.open ? { from: w.from, to: w.to } : null;
}

/** Why a rental cannot start or end on these days, or null: pick-up and return happen on open days. */
export function closedDayProblem(start: string, end: string, r: OpenRules, day: (iso: string) => string = (d) => d): string | null {
  for (const [d, what] of [[start, "pick-up"], [end, "return"]] as const) {
    if (!hoursOn(d, r)) return `We are closed on ${day(d)}: choose another day for the ${what}.`;
    if (start === end) break;
  }
  return null;
}

/** When a rental is, in words: "Sat 19 Dec, 10:00 - 14:00" or "Sat 19 Dec - Mon 21 Dec". */
export function rentalWhen(r: Range, day: (iso: string) => string) {
  const t = timeOf(r);
  if (t) return `${day(r.start)}, ${hm(t[0])} - ${hm(t[1])}`;
  return r.start === r.end ? day(r.start) : `${day(r.start)} - ${day(r.end)}`;
}

// ── Prices (D-085, D-086): weekend price, seasons, longer-rental discount, hours, extras ──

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
const seasonText = (s: Season) => `${s.name} ${s.percent > 0 ? "+" : ""}${s.percent}%`;

/**
 * The price of a rental, line by line. By the hour (one day): the package of that length or hours × the hour price.
 * By the day: the weekend price on Saturday and Sunday (when the boat has one), the day price otherwise; then the
 * longer-rental discount. The season's percent moves both. Extras are per booking or per day (× days; hours count as one day).
 */
export function quote(input: {
  start: string;
  end: string;
  time?: { start: number; end: number } | null;
  boat: { dayPrice: number; weekendPrice?: number | null } & HourBoat;
  seasons?: Season[];
  discounts?: Discount[];
  extras?: ExtraPick[];
}): Quote {
  const days = rentalDays(input.start, input.end);
  const seasons = input.seasons ?? [];
  const lines: PriceLine[] = [];
  const hours = days === 1 && input.time && input.time.end > input.time.start ? (input.time.end - input.time.start) / 60 : null;
  const hourly = hours != null ? hoursPrice(input.boat, hours) : null;
  if (hours != null && hourly != null) {
    const season = seasonOf(input.start, seasons);
    const pack = input.boat.packages?.some((p) => p.hours === hours);
    const label = `${pack ? `${hours}-hour package` : `${hours} hour${hours === 1 ? "" : "s"} × ${usd(input.boat.hourPrice!)}`}, ${hm(input.time!.start)} - ${hm(input.time!.end)}`;
    lines.push({ label: season ? `${label} · ${seasonText(season)}` : label, amount: r2(hourly * (1 + (season?.percent ?? 0) / 100)) });
  } else {
    const groups = new Map<string, { n: number; each: number }>();
    for (let i = 0; i < days; i++) {
      const day = plusDays(input.start, i);
      const season = seasonOf(day, seasons);
      const weekend = isWeekend(day) && input.boat.weekendPrice != null;
      const each = r2((weekend ? input.boat.weekendPrice! : input.boat.dayPrice) * (1 + (season?.percent ?? 0) / 100));
      const key = `${weekend ? "weekend day" : "day"}|${season ? seasonText(season) : ""}|${each}`;
      const g = groups.get(key) ?? { n: 0, each };
      g.n += 1;
      groups.set(key, g);
    }
    for (const [key, g] of groups) {
      const [what, season] = key.split("|");
      const label = `${g.n} ${what}${g.n === 1 ? "" : "s"} × ${usd(g.each)}`;
      lines.push({ label: season ? `${label} · ${season}` : label, amount: r2(g.n * g.each) });
    }
    const gross = r2(lines.reduce((s, l) => s + l.amount, 0));
    const disc = discountFor(days, input.discounts ?? []);
    if (disc) lines.push({ label: `${disc.minDays}+ days, ${disc.percent}% off`, amount: -r2((gross * disc.percent) / 100) });
  }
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

/** Share of the days in [from, to] each boat was held (confirmed, out or returned), 0-1. Hours count as a share of a 10-hour day. */
export function utilisation(bookings: (Range & { status: string })[], from: string, to: string) {
  const span = rentalDays(from, to);
  if (!span) return 0;
  let used = 0;
  for (const b of bookings) {
    if (!["CONFIRMED", "OUT", "RETURNED"].includes(b.status) || !overlaps(b, { start: from, end: to })) continue;
    const s = b.start < from ? from : b.start;
    const e = b.end > to ? to : b.end;
    const t = timeOf(b);
    used += t ? Math.min((t[1] - t[0]) / 600, 1) : rentalDays(s, e);
  }
  return Math.min(used / span, 1);
}

/** Longest rental taken from the website, in days. Longer ones are arranged by phone. */
export const MAX_RENTAL_DAYS = 30;

/** Badge colour of each status in the app. */
export const RENTAL_TONE = { REQUESTED: "amber", CONFIRMED: "blue", OUT: "green", RETURNED: "gray", DECLINED: "gray", CANCELLED: "gray" } as const;

/** D-091: check-in in the customer app opens three days before the first day and closes at the end of it. */
export const CHECKIN_DAYS_BEFORE = 3;
export function checkinWindow(start: string, today: string): "early" | "open" | "closed" {
  const before = (Date.parse(`${start}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  return before > CHECKIN_DAYS_BEFORE ? "early" : before < 0 ? "closed" : "open";
}

/** D-091: a calendar file (.ics) for a trip, so the customer can add it to their phone's calendar. Times are Beirut. */
export function tripIcs(t: { uid: string; title: string; start: string; end: string; startMinute: number | null; endMinute: number | null; location?: string | null; url: string }) {
  const esc = (s: string) => s.replace(/[\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  const ymd = (s: string) => s.replace(/-/g, "");
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}${String(m % 60).padStart(2, "0")}00`;
  const plusDay = (s: string) => new Date(Date.parse(`${s}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const when =
    t.startMinute != null && t.endMinute != null
      ? [`DTSTART;TZID=Asia/Beirut:${ymd(t.start)}T${hhmm(t.startMinute)}`, `DTEND;TZID=Asia/Beirut:${ymd(t.start)}T${hhmm(t.endMinute)}`]
      : [`DTSTART;VALUE=DATE:${ymd(t.start)}`, `DTEND;VALUE=DATE:${ymd(plusDay(t.end))}`];
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Marine OS//Customer app//EN",
    "BEGIN:VEVENT",
    `UID:${t.uid}@marine-os`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    ...when,
    `SUMMARY:${esc(t.title)}`,
    ...(t.location ? [`LOCATION:${esc(t.location)}`] : []),
    `URL:${t.url}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
