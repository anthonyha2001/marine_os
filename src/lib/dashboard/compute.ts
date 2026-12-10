// Dashboard figures: pure functions over rows the data layer already loads, so they can be unit-tested
// and reused by the Today page and the owner view. Dates are compared as "YYYY-MM-DD" business days.
// Ideas and sources: ~/.claude/skills/erp-design-reference/marine-erp-references.md.

const DAY = 86_400_000;
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => iso(new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY));
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
const r2 = (n: number) => Math.round(n * 100) / 100;
const sum = <T>(rows: T[], f: (r: T) => number) => r2(rows.reduce((s, r) => s + f(r), 0));

// ---------------------------------------------------------------- month to date

/**
 * This month so far against the same days of last month (1–10 Dec vs 1–10 Nov), which is fairer
 * than comparing a part month with a whole one. Short months are capped (31 Mar → 28 Feb).
 */
export function monthToDate<T>(rows: T[], date: (r: T) => Date, amount: (r: T) => number, today: string) {
  const [y, m, d] = today.split("-").map(Number);
  const thisStart = `${today.slice(0, 7)}-01`;
  const prev = new Date(Date.UTC(y, m - 2, 1));
  const prevDays = new Date(Date.UTC(y, m - 1, 0)).getUTCDate();
  const prevStart = iso(prev);
  const prevEnd = `${prevStart.slice(0, 7)}-${String(Math.min(d, prevDays)).padStart(2, "0")}`;
  const inRange = (from: string, to: string) => sum(rows.filter((r) => iso(date(r)) >= from && iso(date(r)) <= to), amount);
  const now = inRange(thisStart, today);
  const before = inRange(prevStart, prevEnd);
  return { now, before, change: before > 0 ? Math.round(((now - before) / before) * 100) : null };
}

// ---------------------------------------------------------------- receivables

/** Days sales outstanding: what customers owe, in days of the last 90 days' invoicing. */
export function daysToGetPaid(invoices: { invoiceDate: Date; totalTTC: number; balance: number }[], today: string) {
  const from = addDays(today, -90);
  const sales = sum(invoices.filter((i) => iso(i.invoiceDate) > from && iso(i.invoiceDate) <= today), (i) => i.totalTTC);
  const owed = sum(invoices, (i) => i.balance);
  if (sales <= 0) return null;
  return Math.round((owed / sales) * 90);
}

export const AGEING = ["Not due", "1–30 days", "31–60 days", "61–90 days", "Over 90"] as const;

/** What is owed, split by how many days past the due date. */
export function ageing(invoices: { dueDate: Date; balance: number }[], today: string) {
  const out = AGEING.map((label) => ({ label, amount: 0 }));
  for (const i of invoices) {
    if (i.balance <= 0) continue;
    const late = daysBetween(iso(i.dueDate), today);
    const k = late <= 0 ? 0 : late <= 30 ? 1 : late <= 60 ? 2 : late <= 90 ? 3 : 4;
    out[k].amount = r2(out[k].amount + i.balance);
  }
  return out;
}

// ---------------------------------------------------------------- cash outlook

export type OutlookWeek = { label: string; from: string; to: string; in: number; out: number };

/**
 * Money expected in and out over the next weeks, from what is already on the books:
 * in  = unpaid invoice balances (by due date) + cheques received not yet cleared (by cheque date);
 * out = unpaid supplier bills (by due date) + cheques we issued not yet cleared.
 * Anything already late lands in the first week: it is what should come in (or go out) now.
 */
export function cashOutlook(
  input: {
    invoices: { dueDate: Date; balance: number }[];
    bills: { dueDate: Date; balance: number }[];
    chequesIn: { dueDate: Date; amount: number }[];
    chequesOut: { dueDate: Date; amount: number }[];
  },
  today: string,
  weeks = 8,
) {
  const label = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const out: OutlookWeek[] = Array.from({ length: weeks }, (_, w) => {
    const from = addDays(today, w * 7);
    return { label: w === 0 ? "This week" : label.format(new Date(`${from}T00:00:00Z`)), from, to: addDays(from, 6), in: 0, out: 0 };
  });
  const place = (day: string, amount: number, side: "in" | "out") => {
    if (amount <= 0) return;
    const w = Math.max(0, Math.floor(daysBetween(today, day) / 7));
    if (w < weeks) out[w][side] = r2(out[w][side] + amount);
  };
  for (const i of input.invoices) place(iso(i.dueDate), i.balance, "in");
  for (const c of input.chequesIn) place(iso(c.dueDate), c.amount, "in");
  for (const b of input.bills) place(iso(b.dueDate), b.balance, "out");
  for (const c of input.chequesOut) place(iso(c.dueDate), c.amount, "out");
  return out;
}

// ---------------------------------------------------------------- workshop

type JobLike = { id: string; status: string; openedAt: Date; dueDate: Date | null; completedAt: Date | null };

/**
 * Boats in the workshop, longest first, and how long a job usually takes from opening to done
 * over the last 90 days (the "repair event cycle time" marine dealer systems report).
 */
export function workshopFloor<T extends JobLike>(jobs: T[], today: string) {
  const open = jobs
    .filter((j) => j.status === "OPEN" || j.status === "IN_PROGRESS" || j.status === "ON_HOLD")
    .map((j) => ({ job: j, days: Math.max(0, daysBetween(iso(j.openedAt), today)), late: !!j.dueDate && iso(j.dueDate) < today }))
    .sort((a, b) => b.days - a.days);
  const from = addDays(today, -90);
  const done = jobs.filter((j) => j.status === "DONE" && j.completedAt && iso(j.completedAt) > from);
  const cycle = done.length ? Math.round(done.reduce((s, j) => s + Math.max(0, daysBetween(iso(j.openedAt), iso(j.completedAt!))), 0) / done.length) : null;
  return { open, late: open.filter((o) => o.late).length, cycleDays: cycle, doneCount: done.length };
}

// ---------------------------------------------------------------- service reminders

// ---------------------------------------------------------------- offers

/** Share of offers decided in the last `days` (by offer date) that were accepted. */
export function winRate(offers: { status: string; offerDate: Date }[], today: string, days = 90) {
  const from = addDays(today, -days);
  const decided = offers.filter((o) => (o.status === "ACCEPTED" || o.status === "REJECTED") && iso(o.offerDate) > from);
  if (decided.length === 0) return null;
  return { rate: Math.round((decided.filter((o) => o.status === "ACCEPTED").length / decided.length) * 100), decided: decided.length };
}

// ---------------------------------------------------------------- agenda

export type AgendaKind = "visit" | "job" | "offer" | "cheque-in" | "cheque-out" | "bill";
export type AgendaItem = { key: string; day: string; time?: string | null; kind: AgendaKind; title: string; detail: string; amount?: number; href: string };

/** Groups agenda items by day (today first), times before untimed items. */
export function groupAgenda(items: AgendaItem[], today: string, days = 7) {
  const end = addDays(today, days - 1);
  const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
  const groups = new Map<string, AgendaItem[]>();
  for (const it of items.filter((i) => i.day >= today && i.day <= end).sort((a, b) => a.day.localeCompare(b.day) || (a.time ?? "99").localeCompare(b.time ?? "99"))) {
    groups.set(it.day, [...(groups.get(it.day) ?? []), it]);
  }
  return [...groups.entries()].map(([day, list]) => ({
    day,
    label: day === today ? "Today" : day === addDays(today, 1) ? "Tomorrow" : weekday.format(new Date(`${day}T00:00:00Z`)),
    items: list,
  }));
}

/**
 * Payment reminder stage by days past the due date, after Xero's guide (first reminder a few
 * days after the due date, a firmer one at about 14 days, a final notice at 30) and the
 * reminder levels of Business Central and Odoo. Before the due date: a courtesy notice (Zoho).
 */
export type ReminderStage = "upcoming" | "first" | "second" | "final";
export const REMINDER_LABEL: Record<ReminderStage, string> = { upcoming: "Before it falls due", first: "First reminder", second: "Second reminder", final: "Final notice" };
export function reminderStage(daysLate: number): ReminderStage {
  if (daysLate <= 0) return "upcoming";
  if (daysLate < 14) return "first";
  if (daysLate < 30) return "second";
  return "final";
}

// ---------------------------------------------------------------- engine service

/**
 * Service interval for marine engines: 100 running hours or 12 months since the last service,
 * whichever comes first (Yamaha and Mercury owner guidance). The next interval counts from the
 * date and hours of the last service (YachtWave). "Soon" = within 30 days or 10 hours.
 */
export const SERVICE_HOURS = 100;
export const SERVICE_MONTHS = 12;
export type ServiceState = "unknown" | "ok" | "soon" | "due";

export type EngineService = {
  state: ServiceState;
  /** Last completed job card on the boat: its date and the engine hours written on it. */
  last: { date: string; hours: number | null; jobId?: string; number?: string } | null;
  nextDate: string | null;
  daysLeft: number | null;
  hoursSince: number | null;
  /** What makes it due or soon: the calendar, the hours, or both. */
  by: ("date" | "hours")[];
};

export function engineService(hours: number | null, last: EngineService["last"], today: string): EngineService {
  if (!last) return { state: "unknown", last: null, nextDate: null, daysLeft: null, hoursSince: null, by: [] };
  const [y, m, d] = last.date.split("-").map(Number);
  const nextDate = iso(new Date(Date.UTC(y, m - 1 + SERVICE_MONTHS, d)));
  const daysLeft = daysBetween(today, nextDate);
  const hoursSince = hours !== null && last.hours !== null && hours >= last.hours ? hours - last.hours : null;
  const by: ("date" | "hours")[] = [];
  let state: ServiceState = "ok";
  if (daysLeft <= 0 || (hoursSince !== null && hoursSince >= SERVICE_HOURS)) {
    state = "due";
    if (daysLeft <= 0) by.push("date");
    if (hoursSince !== null && hoursSince >= SERVICE_HOURS) by.push("hours");
  } else if (daysLeft <= 30 || (hoursSince !== null && hoursSince >= SERVICE_HOURS - 10)) {
    state = "soon";
    if (daysLeft <= 30) by.push("date");
    if (hoursSince !== null && hoursSince >= SERVICE_HOURS - 10) by.push("hours");
  }
  return { state, last, nextDate, daysLeft, hoursSince, by };
}

/** The last completed (DONE) job card per boat: when, and the engine hours noted on it. */
export function lastServices(jobs: { id: string; number: string; vessel: { id: string } | null; status: string; openedAt: Date; completedAt: Date | null; engineHours: number | null }[]) {
  const map = new Map<string, NonNullable<EngineService["last"]>>();
  for (const j of jobs) {
    if (!j.vessel || j.status !== "DONE") continue;
    const date = iso(j.completedAt ?? j.openedAt);
    const prev = map.get(j.vessel.id);
    if (!prev || prev.date < date) map.set(j.vessel.id, { date, hours: j.engineHours, jobId: j.id, number: j.number });
  }
  return map;
}

const RANK: Record<ServiceState, number> = { due: 3, soon: 2, ok: 1, unknown: 0 };
/** A boat's state is its worst engine (a boat without engines uses the calendar alone). */
export function vesselService(engines: { hours: number | null }[], last: EngineService["last"], today: string) {
  const list = (engines.length ? engines : [{ hours: null }]).map((e) => engineService(e.hours, last, today));
  return list.reduce((worst, e) => (RANK[e.state] > RANK[worst.state] ? e : worst), list[0]);
}

/**
 * Active boats whose service is due or coming up (100 hours or 12 months, see engineService),
 * due first, then the soonest. Boats never serviced here are left out (nothing to count from).
 */
export function servicesDue<V extends { id: string; active?: boolean; engines: { hours: number | null }[] }>(
  vessels: V[],
  jobs: Parameters<typeof lastServices>[0],
  today: string,
) {
  const last = lastServices(jobs);
  return vessels
    .filter((v) => v.active !== false && last.has(v.id))
    .map((v) => ({ vessel: v, service: vesselService(v.engines, last.get(v.id)!, today) }))
    .filter((s) => s.service.state === "due" || s.service.state === "soon")
    .sort((x, y) => (x.service.state === y.service.state ? (x.service.daysLeft ?? 0) - (y.service.daysLeft ?? 0) : x.service.state === "due" ? -1 : 1));
}


// ---------------------------------------------------------------- parts for open jobs

export type PartNeed = { productId: string; title: string; quantity: number };
export type PartShort = PartNeed & { onHand: number; missing: number };

/**
 * Which jobs still in the workshop are short of parts. Parts leave the stock only when a job is
 * done, so stock on hand is shared out to the jobs in the order they are due (then opened):
 * the first job gets the shelf first, as in a reservation (DockMaster "parts on order").
 * Returns, per job id, the parts it cannot be given.
 */
export function partsShortage(
  jobs: { id: string; dueDate: Date | null; openedAt: Date; parts: PartNeed[] }[],
  stock: Record<string, number>,
): Map<string, PartShort[]> {
  const left = { ...stock };
  const order = [...jobs].sort(
    (a, b) =>
      (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity) || a.openedAt.getTime() - b.openedAt.getTime(),
  );
  const out = new Map<string, PartShort[]>();
  for (const job of order) {
    const short: PartShort[] = [];
    for (const p of job.parts) {
      const have = Math.max(0, left[p.productId] ?? 0);
      if (p.quantity > have) short.push({ ...p, onHand: have, missing: p.quantity - have });
      left[p.productId] = have - Math.min(have, p.quantity);
    }
    if (short.length) out.set(job.id, short);
  }
  return out;
}
