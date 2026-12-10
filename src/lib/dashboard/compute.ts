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
    .filter((j) => j.status === "OPEN" || j.status === "IN_PROGRESS")
    .map((j) => ({ job: j, days: Math.max(0, daysBetween(iso(j.openedAt), today)), late: !!j.dueDate && iso(j.dueDate) < today }))
    .sort((a, b) => b.days - a.days);
  const from = addDays(today, -90);
  const done = jobs.filter((j) => j.status === "DONE" && j.completedAt && iso(j.completedAt) > from);
  const cycle = done.length ? Math.round(done.reduce((s, j) => s + Math.max(0, daysBetween(iso(j.openedAt), iso(j.completedAt!))), 0) / done.length) : null;
  return { open, late: open.filter((o) => o.late).length, cycleDays: cycle, doneCount: done.length };
}

// ---------------------------------------------------------------- service reminders

/**
 * Boats whose last job card was opened `months` or more ago: worth a call to book the yearly
 * service. Boats never serviced here are left out (nothing to base the date on).
 */
export function serviceDue<V extends { id: string; active?: boolean }>(vessels: V[], jobs: { vessel: { id: string } | null; openedAt: Date; status: string }[], today: string, months = 11) {
  const last = new Map<string, string>();
  for (const j of jobs) {
    if (!j.vessel || j.status === "CANCELLED") continue;
    const d = iso(j.openedAt);
    if ((last.get(j.vessel.id) ?? "") < d) last.set(j.vessel.id, d);
  }
  const [y, m, d] = today.split("-").map(Number);
  const cutoff = iso(new Date(Date.UTC(y, m - 1 - months, d)));
  return vessels
    .filter((v) => v.active !== false && last.has(v.id) && last.get(v.id)! <= cutoff)
    .map((v) => ({ vessel: v, lastService: last.get(v.id)!, months: Math.floor(daysBetween(last.get(v.id)!, today) / 30.44) }))
    .sort((a, b) => a.lastService.localeCompare(b.lastService));
}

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
