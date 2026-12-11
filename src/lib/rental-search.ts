import { byTheHour, freeStarts, hoursOn, timeOf, type OpenRules } from "@/lib/rentals";

// Finding a boat to rent (D-101), as boat-rental apps do it (Samboat, Click&Boat, Docklyne): a day, how many people,
// the price per hour, the kind of boat, and an order. Pure rules, shared by the website and the customer app.

type Taken = { start: string; end: string; startMinute: number | null; endMinute: number | null };
export type SearchBoat = { kind: string | null; guests: number | null; dayPrice: number; hourPrice: number | null; minHours: number | null; packages: { hours: number; price: number }[] | null; taken: Taken[] };
export type BoatSearch = { day?: string; guests?: number; maxHour?: number | null; kind?: string | null; order?: "suggested" | "price" | "hourPrice" | "guests" };
export type DayFree = "all-day" | "some-hours" | "taken" | "closed";

/** The lowest price of one hour: the hour price, or the cheapest package per hour; null when the boat is only rented by the day. */
export function hourRate(b: Pick<SearchBoat, "hourPrice" | "packages">): number | null {
  const rates = [...(b.hourPrice != null ? [b.hourPrice] : []), ...(b.packages ?? []).filter((p) => p.hours > 0).map((p) => p.price / p.hours)];
  return rates.length ? Math.round(Math.min(...rates) * 100) / 100 : null;
}

/** How free a boat is on one day: the whole day, only some hours (it can be rented by the hour), booked, or closed. */
export function freeOn(b: SearchBoat, day: string, rules: OpenRules): DayFree {
  const open = hoursOn(day, rules);
  if (!open) return "closed";
  const here = b.taken.filter((t) => t.start <= day && t.end >= day);
  if (!here.length) return "all-day";
  if (here.some((t) => !timeOf(t))) return "taken";
  const shortest = Math.max(b.minHours ?? 1, 1) * 60;
  const fits = byTheHour(b) && freeStarts(day, Math.min(shortest, ...(b.packages ?? []).map((p) => p.hours * 60)), here.map((t) => ({ ...t, status: "CONFIRMED" })), open).length > 0;
  return fits ? "some-hours" : "taken";
}

export function matches(b: SearchBoat, s: BoatSearch, rules: OpenRules) {
  if (s.guests && b.guests != null && b.guests < s.guests) return false;
  if (s.kind && b.kind !== s.kind) return false;
  if (s.maxHour != null) {
    const rate = hourRate(b);
    if (rate == null || rate > s.maxHour) return false;
  }
  if (s.day) {
    const f = freeOn(b, s.day, rules);
    if (f === "taken" || f === "closed") return false;
  }
  return true;
}

/** The boats that fit, in the chosen order (suggested keeps the company's own order). */
export function searchBoats<T extends SearchBoat>(boats: T[], s: BoatSearch, rules: OpenRules): T[] {
  const found = boats.filter((b) => matches(b, s, rules));
  const by: Record<string, (b: T) => number> = { price: (b) => b.dayPrice, hourPrice: (b) => hourRate(b) ?? Infinity, guests: (b) => -(b.guests ?? 0) };
  const key = s.order && by[s.order];
  return key ? [...found].sort((a, b) => key(a) - key(b)) : found;
}

/** Price steps for the "up to … an hour" filter, from the boats themselves (no invented prices). */
export function hourSteps(boats: SearchBoat[]): number[] {
  const rates = boats.map(hourRate).filter((r): r is number => r != null);
  if (!rates.length) return [];
  const top = Math.ceil(Math.max(...rates) / 10) * 10;
  const low = Math.max(10, Math.ceil(Math.min(...rates) / 10) * 10); // the first step always takes in the cheapest boat
  const step = Math.max(10, Math.round((top - low) / 4 / 10) * 10);
  const out: number[] = [];
  for (let v = low; v < top; v += step) out.push(v);
  return [...out, top];
}
