// Money reports computed from open documents (no posting):
// - ageing of what customers owe and what we owe suppliers, by days past the due date
//   (Odoo aged receivable / payable: current, 1-30, 31-60, 61-90, older);
// - a weekly cash forecast from due dates (Business Central cash flow forecast: receivables and
//   payables by due date, plus cheques on their cheque date).

const DAY = 86_400_000;
const dayMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const r2 = (n: number) => Math.round(n * 100) / 100;

export const AGE_BUCKETS = ["Not due yet", "1–30 days", "31–60 days", "61–90 days", "Over 90 days"] as const;

/** 0 = not due yet (or due today), 1 = 1–30 days late … 4 = over 90 days late. */
export function ageBucket(due: Date, todayIso: string) {
  const late = Math.round((dayMs(todayIso) - dayMs(iso(due))) / DAY);
  return late <= 0 ? 0 : late <= 30 ? 1 : late <= 60 ? 2 : late <= 90 ? 3 : 4;
}

export type OpenItem = { partyKey: string; partyName: string; href?: string; dueDate: Date; amount: number };
export type AgeRow = { partyKey: string; partyName: string; href?: string; buckets: number[]; total: number; items: number; oldestDue: Date };

/** One row per party with its open amounts spread over the buckets, biggest total first, and the column totals. */
export function ageing(items: OpenItem[], todayIso: string) {
  const rows = new Map<string, AgeRow>();
  for (const it of items) {
    if (it.amount <= 0) continue;
    const row = rows.get(it.partyKey) ?? { partyKey: it.partyKey, partyName: it.partyName, href: it.href, buckets: [0, 0, 0, 0, 0], total: 0, items: 0, oldestDue: it.dueDate };
    row.buckets[ageBucket(it.dueDate, todayIso)] += it.amount;
    row.total += it.amount;
    row.items += 1;
    if (it.dueDate < row.oldestDue) row.oldestDue = it.dueDate;
    rows.set(it.partyKey, row);
  }
  const list = [...rows.values()].map((r) => ({ ...r, buckets: r.buckets.map(r2), total: r2(r.total) })).sort((a, b) => b.total - a.total);
  const totals = [0, 1, 2, 3, 4].map((i) => r2(list.reduce((s, r) => s + r.buckets[i], 0)));
  return { rows: list, totals, total: r2(totals.reduce((s, n) => s + n, 0)) };
}

export type Flow = { date: Date; amount: number; label: string; kind: "invoice" | "bill" | "cheque-in" | "cheque-out"; href?: string };
export type ForecastWeek = { start: string; end: string; cashIn: number; cashOut: number; closing: number; flows: Flow[] };

/**
 * Weeks from today (Monday-to-Sunday after the first, which runs from today), each with money expected in and
 * out by due date and the balance carried forward from `opening`. Items already past due are not placed in a
 * week: they are returned apart, because nobody knows when a late payer pays.
 */
export function cashForecast(opening: number, flowsIn: Flow[], flowsOut: Flow[], todayIso: string, weeks = 8) {
  const today = dayMs(todayIso);
  const dow = (new Date(today).getUTCDay() + 6) % 7; // Monday = 0
  const out: ForecastWeek[] = [];
  let start = today;
  let end = today + (6 - dow) * DAY;
  for (let i = 0; i < weeks; i++) {
    out.push({ start: iso(new Date(start)), end: iso(new Date(end)), cashIn: 0, cashOut: 0, closing: 0, flows: [] });
    start = end + DAY;
    end = start + 6 * DAY;
  }
  const overdueIn: Flow[] = [];
  const overdueOut: Flow[] = [];
  const place = (f: Flow, sign: 1 | -1) => {
    const d = iso(f.date);
    if (d < todayIso) return void (sign > 0 ? overdueIn : overdueOut).push(f);
    const w = out.find((x) => d >= x.start && d <= x.end);
    if (!w) return;
    if (sign > 0) w.cashIn += f.amount;
    else w.cashOut += f.amount;
    w.flows.push(f);
  };
  flowsIn.forEach((f) => place(f, 1));
  flowsOut.forEach((f) => place(f, -1));
  let balance = opening;
  for (const w of out) {
    w.cashIn = r2(w.cashIn);
    w.cashOut = r2(w.cashOut);
    balance = r2(balance + w.cashIn - w.cashOut);
    w.closing = balance;
    w.flows.sort((a, b) => a.date.getTime() - b.date.getTime());
  }
  return {
    weeks: out,
    overdueIn: r2(overdueIn.reduce((s, f) => s + f.amount, 0)),
    overdueOut: r2(overdueOut.reduce((s, f) => s + f.amount, 0)),
    overdueInCount: overdueIn.length,
    overdueOutCount: overdueOut.length,
  };
}

/**
 * Up to `maxSize` lines whose amounts add up exactly to `target` (to the cent): the reconciliation
 * suggestion "these movements explain the difference" (Business Central "Match automatically" matches by
 * amount). Fewer lines first, then the oldest; null when nothing fits.
 */
export function linesForDifference(lines: { id: string; amount: number }[], target: number, maxSize = 3): string[] | null {
  const cents = (n: number) => Math.round(n * 100);
  const t = cents(target);
  if (t === 0) return null;
  const xs = lines.map((l) => ({ id: l.id, c: cents(l.amount) })).filter((l) => l.c !== 0).slice(0, 300);
  const n = xs.length;
  for (let i = 0; i < n; i++) if (xs[i].c === t) return [xs[i].id];
  if (maxSize < 2) return null;
  const seen = new Map<number, number>();
  for (let j = 0; j < n; j++) {
    const k = seen.get(t - xs[j].c);
    if (k !== undefined) return [xs[k].id, xs[j].id];
    if (!seen.has(xs[j].c)) seen.set(xs[j].c, j);
  }
  if (maxSize < 3 || n > 120) return null;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++)
      for (let k = j + 1; k < n; k++) if (xs[i].c + xs[j].c + xs[k].c === t) return [xs[i].id, xs[j].id, xs[k].id];
  return null;
}

/** Ready-made periods for reports; Lebanese VAT is declared per calendar quarter. */
export function periodPresets(todayIso: string) {
  const y = Number(todayIso.slice(0, 4));
  const m = Number(todayIso.slice(5, 7)); // 1–12
  const last = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10); // last day of month mm
  const pad = (n: number) => String(n).padStart(2, "0");
  const q = Math.floor((m - 1) / 3); // 0–3
  const qStart = (yy: number, qq: number) => `${yy}-${pad(qq * 3 + 1)}-01`;
  const prevQ = q === 0 ? { y: y - 1, q: 3 } : { y, q: q - 1 };
  return [
    { key: "month", label: "This month", from: `${y}-${pad(m)}-01`, to: todayIso },
    { key: "quarter", label: `Q${q + 1} ${y}`, from: qStart(y, q), to: todayIso },
    { key: "lastQuarter", label: `Q${prevQ.q + 1} ${prevQ.y}`, from: qStart(prevQ.y, prevQ.q), to: last(prevQ.y, prevQ.q * 3 + 3) },
    { key: "year", label: `${y}`, from: `${y}-01-01`, to: todayIso },
    { key: "lastYear", label: `${y - 1}`, from: `${y - 1}-01-01`, to: `${y - 1}-12-31` },
  ];
}
