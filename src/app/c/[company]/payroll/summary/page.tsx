import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarRange } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { listPayrollRuns } from "@/lib/data/payroll";
import { businessToday } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { monthlySummary, totalOf } from "@/lib/payroll-summary";
import { withParams } from "@/lib/url";
import { COMPANIES } from "@/lib/permissions";
import { EmptyState, PageHeader } from "@/components/ui";
import { IndexFrame, MetricStrip, ViewTab, table } from "@/components/kit";

// Payroll summary by month (D-069): Gusto Payroll journal / QuickBooks Payroll Summary columns.

const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

async function Summary({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<{ year?: string }> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "payroll");
  const base = `/c/${slug}/payroll/summary`;
  const runs = await listPayrollRuns(slug);
  const all = monthlySummary(runs);
  const years = [...new Set([businessToday().slice(0, 4), ...all.map((r) => r.month.slice(0, 4))])].sort().reverse();
  const year = search.year && years.includes(search.year) ? search.year : years[0];
  const rows = all.filter((r) => r.month.startsWith(year));
  const t = totalOf(rows);
  const drafts = runs.filter((r) => r.status === "DRAFT" && r.periodStart.toISOString().startsWith(year)).length;

  return (
    <>
      <Link href={`/c/${slug}/payroll`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Payroll
      </Link>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Payroll summary"
        description="Each month: salaries, what was withheld, what was paid out and what the staff cost the company. Approved and paid payrolls only."
      />

      <div className="mt-6">
        <MetricStrip
          metrics={[
            { label: `Gross salaries ${year}`, value: formatMoney(t.gross) },
            { label: "Withheld", value: formatMoney(t.nssfEmployee + t.incomeTax), hint: "employee NSSF and income tax" },
            { label: "Net paid or owed", value: formatMoney(t.net), hint: t.unpaid ? `${formatMoney(t.unpaid)} approved, not paid yet` : "all paid" },
            { label: "Employer NSSF", value: formatMoney(t.nssfEmployer) },
            { label: "Staff cost", value: formatMoney(t.cost), hint: "gross + employer NSSF" },
          ]}
        />
      </div>

      <div className="mt-5">
        <IndexFrame
          views={years.map((y) => (
            <ViewTab key={y} href={withParams(base, { year: y === years[0] ? null : y })} active={y === year} label={y} />
          ))}
          footer={drafts > 0 ? <p className="text-xs text-muted">{drafts} draft payroll{drafts === 1 ? " is" : "s are"} not counted until approved.</p> : undefined}
        >
          <div className="overflow-x-auto">
            {rows.length === 0 ? (
              <EmptyState icon={CalendarRange} title={`No approved payroll in ${year}`} description="Months appear here once their payroll is approved." />
            ) : (
              <table className={`${table.table} min-w-[60rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Month</th>
                    <th scope="col" className={table.thNum}>Staff</th>
                    <th scope="col" className={table.thNum}>Gross</th>
                    <th scope="col" className={table.thNum}>Employee NSSF</th>
                    <th scope="col" className={table.thNum}>Income tax</th>
                    <th scope="col" className={table.thNum}>Advances back</th>
                    <th scope="col" className={table.thNum}>Net</th>
                    <th scope="col" className={table.thNum}>Employer NSSF</th>
                    <th scope="col" className={table.thNum}>Staff cost</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.month} className="border-b border-border last:border-b-0">
                      <td className={table.td}>
                        <span className="font-medium text-foreground">{monthName.format(new Date(`${r.month}-01T00:00:00Z`))}</span>
                        <span className="block text-xs text-muted">
                          {r.runs} payroll{r.runs === 1 ? "" : "s"}
                          {r.unpaid > 0 && <span className="text-amber-700"> · {formatMoney(r.unpaid)} not paid yet</span>}
                        </span>
                      </td>
                      <td className={table.tdNum}>{r.people}</td>
                      <td className={table.tdNum}>{formatMoney(r.gross)}</td>
                      <td className={table.tdNum}>{formatMoney(r.nssfEmployee)}</td>
                      <td className={table.tdNum}>{formatMoney(r.incomeTax)}</td>
                      <td className={table.tdNum}>{formatMoney(r.advance)}</td>
                      <td className={`${table.tdNum} font-semibold`}>{formatMoney(r.net)}</td>
                      <td className={table.tdNum}>{formatMoney(r.nssfEmployer)}</td>
                      <td className={`${table.tdNum} font-semibold`}>{formatMoney(r.cost)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-surface-2 font-semibold">
                    <td className={table.td}>Total {year}</td>
                    <td className={table.tdNum} />
                    <td className={table.tdNum}>{formatMoney(t.gross)}</td>
                    <td className={table.tdNum}>{formatMoney(t.nssfEmployee)}</td>
                    <td className={table.tdNum}>{formatMoney(t.incomeTax)}</td>
                    <td className={table.tdNum}>{formatMoney(t.advance)}</td>
                    <td className={table.tdNum}>{formatMoney(t.net)}</td>
                    <td className={table.tdNum}>{formatMoney(t.nssfEmployer)}</td>
                    <td className={table.tdNum}>{formatMoney(t.cost)}</td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        </IndexFrame>
      </div>
    </>
  );
}

export default function PayrollSummaryPage({ params, searchParams }: PageProps<"/c/[company]/payroll/summary">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Summary params={params} searchParams={searchParams as Promise<{ year?: string }>} />
    </Suspense>
  );
}
