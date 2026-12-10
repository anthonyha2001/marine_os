import { cashForecast } from "@/lib/finance";
import { formatMoney } from "@/lib/money";
import type { ChequeRow } from "@/lib/data/cheques";

// Open cheques by week of their cheque date (the "cheques in wallet by maturity" list of post-dated cheque
// modules), with what comes in and goes out each week. Past their date and still open: listed first.

const short = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const range = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export function ChequeCalendar({ cheques, todayIso, weeks = 12 }: { cheques: ChequeRow[]; todayIso: string; weeks?: number }) {
  const flow = (c: ChequeRow) => ({ date: c.dueDate, amount: c.amount, label: c.id, kind: c.direction === "RECEIVED" ? ("cheque-in" as const) : ("cheque-out" as const) });
  const byId = new Map(cheques.map((c) => [c.id, c]));
  const f = cashForecast(0, cheques.filter((c) => c.direction === "RECEIVED").map(flow), cheques.filter((c) => c.direction === "ISSUED").map(flow), todayIso, weeks);
  const overdue = cheques.filter((c) => c.dueDate.toISOString().slice(0, 10) < todayIso).sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  const later = cheques.filter((c) => c.dueDate.toISOString().slice(0, 10) > f.weeks[f.weeks.length - 1].end);

  const Line = ({ c }: { c: ChequeRow }) => (
    <li className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-1.5 text-sm">
      <span className="w-28 shrink-0 text-muted">{short.format(c.dueDate)}</span>
      <span className="font-mono text-xs text-foreground">{c.chequeNumber}</span>
      <span className="min-w-0 flex-1 truncate">{c.direction === "RECEIVED" ? "From " : "To "}{c.partyName}{c.bank ? ` · ${c.bank}` : ""}</span>
      <span className={`tabular-nums font-semibold ${c.direction === "RECEIVED" ? "text-success" : "text-danger"}`}>{c.direction === "RECEIVED" ? "+" : "−"}{formatMoney(c.amount)}</span>
    </li>
  );

  return (
    <div className="divide-y divide-border">
      {overdue.length > 0 && (
        <section className="bg-red-50/60 px-4 py-3 dark:bg-red-950/20">
          <h3 className="text-sm font-semibold text-danger">Past the cheque date, still open ({overdue.length})</h3>
          <p className="text-xs text-muted">Deposit them, or mark them cleared or bounced.</p>
          <ul className="mt-1 divide-y divide-border/60">{overdue.map((c) => <Line key={c.id} c={c} />)}</ul>
        </section>
      )}
      {f.weeks.map((w) => (
        <section key={w.start} className="px-4 py-3">
          <div className="flex flex-wrap items-baseline gap-x-4">
            <h3 className="text-sm font-semibold text-foreground">
              {range.format(new Date(`${w.start}T00:00:00Z`))} – {range.format(new Date(`${w.end}T00:00:00Z`))}
            </h3>
            {w.flows.length === 0 ? (
              <span className="text-xs text-subtle">no cheque</span>
            ) : (
              <span className="text-xs text-muted">
                {w.cashIn > 0 && <span className="text-success">in {formatMoney(w.cashIn)}</span>}
                {w.cashIn > 0 && w.cashOut > 0 && " · "}
                {w.cashOut > 0 && <span className="text-danger">out {formatMoney(w.cashOut)}</span>}
              </span>
            )}
          </div>
          {w.flows.length > 0 && <ul className="mt-1 divide-y divide-border/60">{w.flows.map((fl) => <Line key={fl.label} c={byId.get(fl.label)!} />)}</ul>}
        </section>
      ))}
      {later.length > 0 && (
        <section className="px-4 py-3">
          <h3 className="text-sm font-semibold text-foreground">Later ({later.length})</h3>
          <ul className="mt-1 divide-y divide-border/60">{later.map((c) => <Line key={c.id} c={c} />)}</ul>
        </section>
      )}
    </div>
  );
}
