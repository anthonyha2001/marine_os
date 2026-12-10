import { Suspense } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { businessToday } from "@/lib/dates";
import { listBills } from "@/lib/data/accounting";
import { isOpenCheque, listCheques } from "@/lib/data/cheques";
import { getAccountTotals, invoicesWithBalance } from "@/lib/data/ledger";
import { moneyBalances } from "@/lib/ledger/reports";
import { cashForecast, type Flow } from "@/lib/finance";
import { formatMoney, round2 } from "@/lib/money";
import { COMPANIES } from "@/lib/permissions";
import { PageHeader } from "@/components/ui";
import { Card, MetricStrip, table } from "@/components/kit";

// Cash forecast for the next 8 weeks (Business Central cash flow forecast: open receivables and payables by
// due date, starting from cash and bank). Cheques count on their cheque date, when the bank moves the money.

const WEEKS = 8;
const short = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const range = (a: string, b: string) => `${short.format(new Date(`${a}T00:00:00Z`))} – ${short.format(new Date(`${b}T00:00:00Z`))}`;
const KIND = { invoice: "Invoice", bill: "Bill", "cheque-in": "Cheque in", "cheque-out": "Cheque out" } as const;

async function ForecastContent({ params }: { params: Promise<{ company: string }> }) {
  const { company } = await params;
  const { slug } = await requireModule(company, "accounting");
  const today = businessToday();
  const [totals, invoices, bills, cheques] = await Promise.all([getAccountTotals(slug), invoicesWithBalance(slug), listBills(slug), listCheques(slug)]);
  const accounts = moneyBalances(totals);
  const opening = round2(accounts.reduce((s, a) => s + a.balance, 0));
  const flowsIn: Flow[] = [
    ...invoices.filter((i) => i.balance > 0).map((i) => ({ date: i.dueDate, amount: i.balance, label: `${i.number} · ${i.customerName}`, kind: "invoice" as const, href: `/c/${slug}/invoices/${i.id}` })),
    ...cheques.filter((c) => c.direction === "RECEIVED" && isOpenCheque(c)).map((c) => ({ date: c.dueDate, amount: c.amount, label: `Cheque ${c.chequeNumber} · ${c.partyName}`, kind: "cheque-in" as const, href: `/c/${slug}/finance/cheques` })),
  ];
  const flowsOut: Flow[] = [
    ...bills.filter((b) => b.balance > 0).map((b) => ({ date: b.dueDate, amount: b.balance, label: `${b.invoiceNumber} · ${b.supplierName}`, kind: "bill" as const, href: `/c/${slug}/purchases/${b.id}` })),
    ...cheques.filter((c) => c.direction === "ISSUED" && isOpenCheque(c)).map((c) => ({ date: c.dueDate, amount: c.amount, label: `Cheque ${c.chequeNumber} · ${c.partyName}`, kind: "cheque-out" as const, href: `/c/${slug}/finance/cheques?view=issued` })),
  ];
  const f = cashForecast(opening, flowsIn, flowsOut, today, WEEKS);
  const low = f.weeks.reduce((m, w) => (w.closing < m.closing ? w : m), f.weeks[0]);
  const top = Math.max(1, ...f.weeks.map((w) => Math.abs(w.closing)), Math.abs(opening));

  return (
    <>
      <PageHeader
        eyebrow={`${COMPANIES[slug].name} · Accounting`}
        title="Cash forecast"
        description={`Cash and bank today, plus what customers should pay and what we should pay over the next ${WEEKS} weeks, by due date. Cheques count on their cheque date.`}
      />
      <div className="mt-5 space-y-4">
        <MetricStrip
          metrics={[
            { label: "Cash and bank now", value: formatMoney(opening), hint: `${accounts.length} account(s)`, tone: opening < 0 ? "danger" : "default", href: `/c/${slug}/finance/cash` },
            { label: `Coming in, ${WEEKS} weeks`, value: formatMoney(round2(f.weeks.reduce((s, w) => s + w.cashIn, 0))), hint: "invoices and cheques due" },
            { label: `Going out, ${WEEKS} weeks`, value: formatMoney(round2(f.weeks.reduce((s, w) => s + w.cashOut, 0))), hint: "supplier bills and cheques due" },
            { label: "Lowest point", value: formatMoney(low.closing), hint: `week of ${range(low.start, low.end)}`, tone: low.closing < 0 ? "danger" : "default" },
          ]}
        />

        {(f.overdueIn > 0 || f.overdueOut > 0) && (
          <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              Already past due and not in the weeks below, because nobody knows when it will be paid: {formatMoney(f.overdueIn)} from customers ({f.overdueInCount}) and {formatMoney(f.overdueOut)} to suppliers ({f.overdueOutCount}).{" "}
              <Link href={`/c/${slug}/finance/ageing`} className="font-medium underline">See the ageing</Link>.
            </span>
          </p>
        )}

        <Card title="Week by week" flush>
          <div className="overflow-x-auto">
            <table className={`${table.table} min-w-[52rem]`}>
              <thead>
                <tr>
                  <th scope="col" className={table.th}>Week</th>
                  <th scope="col" className={table.thNum}>In</th>
                  <th scope="col" className={table.thNum}>Out</th>
                  <th scope="col" className={table.thNum}>Cash at the end</th>
                  <th scope="col" className={`${table.th} w-[30%]`}><span className="sr-only">Balance bar</span></th>
                </tr>
              </thead>
              <tbody>
                {f.weeks.map((w) => (
                  <tr key={w.start} className={`${table.tr} align-top`}>
                    <td className={table.td}>
                      <span className="font-medium text-foreground">{range(w.start, w.end)}</span>
                      {w.flows.length > 0 ? (
                        <details className="mt-1 text-xs">
                          <summary className="cursor-pointer text-brand">{w.flows.length} item{w.flows.length === 1 ? "" : "s"}</summary>
                          <ul className="mt-1 space-y-0.5">
                            {w.flows.map((fl, i) => (
                              <li key={i} className="flex gap-2">
                                <span className="w-12 shrink-0 text-muted">{short.format(fl.date)}</span>
                                <span className="w-20 shrink-0 text-muted">{KIND[fl.kind]}</span>
                                {fl.href ? <Link href={fl.href} className="min-w-0 truncate hover:text-brand hover:underline">{fl.label}</Link> : <span className="truncate">{fl.label}</span>}
                                <span className={`ml-auto pl-2 tabular-nums ${fl.kind === "invoice" || fl.kind === "cheque-in" ? "text-success" : "text-danger"}`}>{fl.kind === "invoice" || fl.kind === "cheque-in" ? "+" : "−"}{formatMoney(fl.amount)}</span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : (
                        <span className="block text-xs text-muted">nothing due</span>
                      )}
                    </td>
                    <td className={`${table.tdNum} ${w.cashIn ? "text-success" : "text-subtle"}`}>{w.cashIn ? `+${formatMoney(w.cashIn)}` : "—"}</td>
                    <td className={`${table.tdNum} ${w.cashOut ? "text-danger" : "text-subtle"}`}>{w.cashOut ? `−${formatMoney(w.cashOut)}` : "—"}</td>
                    <td className={`${table.tdNum} font-semibold ${w.closing < 0 ? "text-danger" : ""}`}>{formatMoney(w.closing)}</td>
                    <td className={table.td}>
                      <div className="h-2 rounded bg-surface-2" aria-hidden>
                        <div className={`h-2 rounded ${w.closing < 0 ? "bg-danger" : "bg-brand"}`} style={{ width: `${Math.round((Math.abs(w.closing) / top) * 100)}%` }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <p className="text-xs text-muted">
          Only documents in the system are counted: open invoices, supplier bills and cheques. Salaries, rent and other regular costs are not, unless they are recorded as bills. Amounts include VAT.
        </p>
      </div>
    </>
  );
}

export default function ForecastPage({ params }: PageProps<"/c/[company]/finance/forecast">) {
  return (
    <Suspense fallback={<p className="text-muted">Working out the forecast…</p>}>
      <ForecastContent params={params} />
    </Suspense>
  );
}
