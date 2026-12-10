import { round2 } from "@/lib/money";

// Payroll summary by month (D-069), after Gusto's Payroll journal grouped by month and QuickBooks'
// Payroll Summary: gross, what was withheld, net paid, what the employer adds, total cost.
// Drafts are left out (Gusto shows only processed payrolls); approved runs count as owed.

export type SummaryLine = { employeeId: string; gross: number; nssfEmployee: number; incomeTax: number; advance: number; net: number; nssfEmployer: number };
export type SummaryRun = { status: string; periodStart: Date; lines: SummaryLine[] };
export type MonthRow = {
  month: string; // YYYY-MM
  runs: number;
  people: number;
  gross: number;
  nssfEmployee: number;
  incomeTax: number;
  advance: number;
  net: number;
  nssfEmployer: number;
  cost: number;
  unpaid: number; // net of approved runs not paid yet
};

/** One row per month (newest first), by the month each pay period starts in. */
export function monthlySummary(runs: SummaryRun[]): MonthRow[] {
  const byMonth = new Map<string, { runs: number; people: Set<string>; rows: SummaryLine[]; unpaid: number }>();
  for (const r of runs) {
    if (r.status === "DRAFT") continue;
    const month = r.periodStart.toISOString().slice(0, 7);
    const m = byMonth.get(month) ?? { runs: 0, people: new Set<string>(), rows: [], unpaid: 0 };
    m.runs += 1;
    for (const l of r.lines) {
      m.people.add(l.employeeId);
      m.rows.push(l);
      if (r.status !== "PAID") m.unpaid += l.net;
    }
    byMonth.set(month, m);
  }
  const sum = (rows: SummaryLine[], k: keyof Omit<SummaryLine, "employeeId">) => round2(rows.reduce((s, l) => s + l[k], 0));
  return [...byMonth.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([month, m]) => {
      const gross = sum(m.rows, "gross");
      const nssfEmployer = sum(m.rows, "nssfEmployer");
      return {
        month,
        runs: m.runs,
        people: m.people.size,
        gross,
        nssfEmployee: sum(m.rows, "nssfEmployee"),
        incomeTax: sum(m.rows, "incomeTax"),
        advance: sum(m.rows, "advance"),
        net: sum(m.rows, "net"),
        nssfEmployer,
        cost: round2(gross + nssfEmployer),
        unpaid: round2(m.unpaid),
      };
    });
}

/** Totals of a set of month rows (a year). */
export function totalOf(rows: MonthRow[]) {
  const t = (k: keyof Omit<MonthRow, "month" | "runs" | "people">) => round2(rows.reduce((s, r) => s + r[k], 0));
  return { gross: t("gross"), nssfEmployee: t("nssfEmployee"), incomeTax: t("incomeTax"), advance: t("advance"), net: t("net"), nssfEmployer: t("nssfEmployer"), cost: t("cost"), unpaid: t("unpaid") };
}

/** Whole years and months since the start date, e.g. "3 years 2 months". */
export function serviceLength(start: Date, todayIso: string) {
  const [y, m, d] = todayIso.split("-").map(Number);
  let months = (y - start.getUTCFullYear()) * 12 + (m - 1 - start.getUTCMonth());
  if (d < start.getUTCDate()) months -= 1;
  if (months < 0) return "Not started yet";
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const part = (n: number, w: string) => (n ? `${n} ${w}${n === 1 ? "" : "s"}` : "");
  return [part(years, "year"), part(rest, "month")].filter(Boolean).join(" ") || "Less than a month";
}
