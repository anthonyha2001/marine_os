import { Suspense } from "react";
import Link from "next/link";
import { requireModule } from "@/lib/auth";
import { ownerSummary, type OwnerSummary } from "@/lib/data/owner";
import { formatMoney, round2 } from "@/lib/money";
import { COMPANIES, allowedCompanies } from "@/lib/permissions";
import { PageHeader } from "@/components/ui";
import { Card, MetricStrip, table, type Metric } from "@/components/kit";
import { MoneyChart } from "../dashboard/money-chart";

const money = formatMoney;
const pct = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);
const arrow = (p: number | null) => (p === null ? "" : `${p >= 0 ? "▲" : "▼"} ${Math.abs(p)}%`);
// Negative or zero cash has no runway: say so rather than print "-4 months".
const runway = (m: number | null) => (m === null ? "—" : m <= 0 ? "No cash left" : m >= 24 ? "2 years +" : `${m} months`);

type Row = {
  label: string;
  hint?: string;
  value: (s: OwnerSummary) => string;
  group?: (all: OwnerSummary[]) => string;
  tone?: (s: OwnerSummary) => "danger" | "success" | undefined;
  href?: (base: string) => string;
  note?: (s: OwnerSummary) => string | null;
};

const total = (all: OwnerSummary[], f: (s: OwnerSummary) => number) => round2(all.reduce((t, s) => t + f(s), 0));

/** The comparison table: one row per figure, one column per company (and the group). */
const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: "Sales and profit",
    rows: [
      {
        label: "Sales this month",
        hint: "excl. VAT, from the books",
        value: (s) => money(s.salesThisMonth),
        note: (s) => arrow(pct(s.salesThisMonth, s.salesLastMonth)) || null,
        group: (a) => money(total(a, (s) => s.salesThisMonth)),
        href: (b) => `${b}/finance/reports?r=pl`,
      },
      { label: "Sales this year", value: (s) => money(s.salesYear), group: (a) => money(total(a, (s) => s.salesYear)), href: (b) => `${b}/finance/reports?r=pl` },
      {
        label: "Net profit this year",
        value: (s) => money(s.profitYear),
        tone: (s) => (s.profitYear < 0 ? "danger" : undefined),
        group: (a) => money(total(a, (s) => s.profitYear)),
        href: (b) => `${b}/finance/reports?r=pl`,
      },
      { label: "Gross profit on jobs and sales", value: (s) => money(s.grossProfitYear), group: (a) => money(total(a, (s) => s.grossProfitYear)), href: (b) => `${b}/finance/profit` },
      { label: "Offers waiting for an answer", value: (s) => money(s.pipeline), group: (a) => money(total(a, (s) => s.pipeline)), href: (b) => `${b}/offers` },
    ],
  },
  {
    title: "Cash",
    rows: [
      { label: "Cash and bank", value: (s) => money(s.cash), tone: (s) => (s.cash < 0 ? "danger" : undefined), group: (a) => money(total(a, (s) => s.cash)), href: (b) => `${b}/finance/cash` },
      { label: "Average monthly expenses", hint: "last 3 full months", value: (s) => money(s.burn), group: (a) => money(total(a, (s) => s.burn)) },
      {
        label: "Cash runway",
        hint: "cash ÷ monthly expenses",
        value: (s) => runway(s.runwayMonths),
        tone: (s) => (s.runwayMonths !== null && s.runwayMonths < 2 ? "danger" : undefined),
        group: (a) => {
          const burn = total(a, (s) => s.burn);
          return burn > 0 ? runway(Math.round((total(a, (s) => s.cash) / burn) * 10) / 10) : "—";
        },
      },
      {
        label: "Next 8 weeks, net",
        hint: "due in minus due out",
        value: (s) => money(round2(s.outlook.reduce((t, w) => t + w.in - w.out, 0))),
        tone: (s) => (s.outlook.reduce((t, w) => t + w.in - w.out, 0) < 0 ? "danger" : "success"),
        group: (a) => money(total(a, (s) => s.outlook.reduce((t, w) => t + w.in - w.out, 0))),
      },
    ],
  },
  {
    title: "Who owes whom",
    rows: [
      { label: "Customers owe", value: (s) => money(s.toCollect), group: (a) => money(total(a, (s) => s.toCollect)), href: (b) => `${b}/customers?view=owing` },
      {
        label: "…of which overdue",
        value: (s) => money(s.overdue),
        tone: (s) => (s.overdue > 0 ? "danger" : undefined),
        group: (a) => money(total(a, (s) => s.overdue)),
        href: (b) => `${b}/customers?view=overdue`,
      },
      { label: "Days to get paid", hint: "owed vs. last 90 days' sales", value: (s) => (s.dso === null ? "—" : `${s.dso} days`) },
      { label: "We owe suppliers", value: (s) => money(s.toPay), group: (a) => money(total(a, (s) => s.toPay)), href: (b) => `${b}/accounting` },
      { label: "Cheques to collect", value: (s) => money(s.chequesIn), group: (a) => money(total(a, (s) => s.chequesIn)), href: (b) => `${b}/finance/cheques` },
      { label: "Our cheques not yet cashed", value: (s) => money(s.chequesOut), group: (a) => money(total(a, (s) => s.chequesOut)), href: (b) => `${b}/finance/cheques` },
    ],
  },
  {
    title: "Operations",
    rows: [
      { label: "Stock value at cost", value: (s) => money(s.stockValue), group: (a) => money(total(a, (s) => s.stockValue)), href: (b) => `${b}/inventory` },
      { label: "Open job cards", value: (s) => String(s.openJobs), group: (a) => String(a.reduce((t, s) => t + s.openJobs, 0)), href: (b) => `${b}/workshop` },
      { label: "Appointments next 7 days", value: (s) => String(s.appointmentsWeek), group: (a) => String(a.reduce((t, s) => t + s.appointmentsWeek, 0)), href: (b) => `${b}/appointments` },
      {
        label: "Cheques due within 7 days",
        value: (s) => String(s.chequesDueWeek),
        tone: (s) => (s.chequesDueWeek > 0 ? "danger" : undefined),
        group: (a) => String(a.reduce((t, s) => t + s.chequesDueWeek, 0)),
        href: (b) => `${b}/finance/cheques`,
      },
    ],
  },
];

const toneClass = (t?: "danger" | "success") => (t === "danger" ? "text-danger" : t === "success" ? "text-success" : "text-foreground");

function Compare({ all }: { all: OwnerSummary[] }) {
  const group = all.length > 1;
  return (
    <section className="overflow-hidden rounded-lg border border-border bg-surface shadow-card">
      <div className="overflow-x-auto">
        <table className={table.table}>
          <thead>
            <tr>
              <th scope="col" className={`${table.th} w-[40%]`}>
                Figure
              </th>
              {all.map((s) => (
                <th key={s.slug} scope="col" className={table.thNum}>
                  {COMPANIES[s.slug].name}
                </th>
              ))}
              {group && (
                <th scope="col" className={`${table.thNum} text-foreground`}>
                  Both
                </th>
              )}
            </tr>
          </thead>
          {SECTIONS.map((sec) => (
            <tbody key={sec.title}>
              <tr>
                <th scope="rowgroup" colSpan={all.length + (group ? 2 : 1)} className="border-b border-border bg-surface px-4 pb-1.5 pt-4 text-left text-[12px] font-semibold text-foreground">
                  {sec.title}
                </th>
              </tr>
              {sec.rows.map((row) => (
                <tr key={row.label} className="border-b border-border last:border-b-0">
                  <th scope="row" className={`${table.td} text-left font-normal`}>
                    <span className="text-[13px] text-foreground">{row.label}</span>
                    {row.hint && <span className="ml-2 text-xs text-subtle max-sm:hidden">{row.hint}</span>}
                  </th>
                  {all.map((s) => {
                    const v = <span className={`font-medium ${toneClass(row.tone?.(s))}`}>{row.value(s)}</span>;
                    const note = row.note?.(s);
                    return (
                      <td key={s.slug} className={`${table.tdNum} whitespace-nowrap`}>
                        {note && <span className={`mr-2 text-xs ${note.startsWith("▲") ? "text-success" : "text-danger"}`}>{note}</span>}
                        {row.href ? (
                          <Link href={row.href(`/c/${s.slug}`)} className="hover:underline">
                            {v}
                          </Link>
                        ) : (
                          v
                        )}
                      </td>
                    );
                  })}
                  {group && (() => {
                    const v = row.group ? row.group(all) : "—";
                    return <td className={`${table.tdNum} whitespace-nowrap font-semibold ${v.startsWith("-") || v === "No cash left" ? "text-danger" : "text-foreground"}`}>{v}</td>;
                  })()}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}

function CompanySection({ s, showName }: { s: OwnerSummary; showName: boolean }) {
  const base = `/c/${s.slug}`;
  return (
    <section className="flex flex-col gap-4">
      {showName && <h2 className="pt-2 text-[15px] font-semibold text-foreground">{COMPANIES[s.slug].name}</h2>}
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Card title="Sales vs expenses · last 12 months">
          <MoneyChart data={s.series} labels={{ invoiced: "Sales", purchases: "Expenses", empty: "No sales or expenses in the last 12 months" }} emptyHint="Figures come from the books once invoices and expenses are posted." />
        </Card>
        <Card title="Cash outlook · next 8 weeks">
          <MoneyChart
            data={s.outlook.map((w) => ({ label: w.label, invoiced: w.in, purchases: w.out }))}
            labels={{ invoiced: "Expected in", purchases: "Expected out", empty: "Nothing due in or out in the next 8 weeks" }}
            emptyHint="Fills in from invoices, supplier bills and cheques with due dates."
          />
        </Card>
      </div>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <Card title="Best customers this year" flush>
          {s.topCustomers.length === 0 ? (
            <p className="px-4 py-4 text-[13px] text-muted">No sales yet this year.</p>
          ) : (
            <ol className="py-1">
              {s.topCustomers.map((c, i) => (
                <li key={c.name} className="flex items-center gap-3 px-4 py-2 text-[13px]">
                  <span className="sounding w-4 text-subtle">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-foreground">{c.name}</span>
                  <span className="sounding text-foreground">{money(c.total)}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
        <Card title="Most profitable products" flush footer={<Link href={`${base}/finance/profit`} className="font-medium text-brand hover:underline">Profit report</Link>}>
          {s.topProducts.length === 0 ? (
            <p className="px-4 py-4 text-[13px] text-muted">No product sales yet this year.</p>
          ) : (
            <ol className="py-1">
              {s.topProducts.map((p, i) => (
                <li key={p.name} className="flex items-center gap-3 px-4 py-2 text-[13px]">
                  <span className="sounding w-4 text-subtle">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-foreground">
                    {p.name} <span className="text-muted">· {p.units} sold</span>
                  </span>
                  <span className="sounding text-foreground">{money(p.profit)}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </section>
  );
}

async function OwnerContent({ params }: { params: Promise<{ company: string }> }) {
  const { company } = await params;
  const { user, slug } = await requireModule(company, "owner");
  // The admin sees both companies side by side; a manager sees their own.
  const slugs = user.role === "ADMIN" ? allowedCompanies(user) : [slug];
  const all = await Promise.all(slugs.map((s) => ownerSummary(s)));
  const t = (f: (s: OwnerSummary) => number) => total(all, f);
  const salesNow = t((s) => s.salesThisMonth);
  const salesBefore = t((s) => s.salesLastMonth);
  const burn = t((s) => s.burn);
  const cash = t((s) => s.cash);

  const metrics: Metric[] = [
    { label: "Sales this month", value: money(salesNow), hint: pct(salesNow, salesBefore) === null ? "excl. VAT" : `${arrow(pct(salesNow, salesBefore))} vs last month` },
    { label: "Net profit this year", value: money(t((s) => s.profitYear)), tone: t((s) => s.profitYear) < 0 ? "danger" : "success" },
    { label: "Cash and bank", value: money(cash), hint: burn > 0 ? (cash > 0 ? `covers ${runway(Math.round((cash / burn) * 10) / 10)} of expenses` : `${money(burn)} a month in expenses`) : undefined, tone: cash < 0 ? "danger" : "default" },
    { label: "Customers owe", value: money(t((s) => s.toCollect)), hint: `${money(t((s) => s.overdue))} overdue`, tone: t((s) => s.overdue) > 0 ? "danger" : "default" },
    { label: "We owe suppliers", value: money(t((s) => s.toPay)) },
  ];

  return (
    <>
      <PageHeader
        eyebrow={slugs.length > 1 ? "Xpert Marine and Eliche Radice" : COMPANIES[slug].name}
        title="Owner view"
        description="The business at a glance. Figures come from the books, so they match the reports; every figure opens the page behind it."
      />
      <div className="flex flex-col gap-5">
        <MetricStrip metrics={metrics} />
        <Compare all={all} />
        {all.map((s) => (
          <CompanySection key={s.slug} s={s} showName={all.length > 1} />
        ))}
      </div>
    </>
  );
}

function OwnerSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the owner view" className="animate-pulse">
      <div className="h-3 w-48 rounded bg-surface-3" />
      <div className="mt-2 h-7 w-56 rounded bg-surface-3" />
      <div className="mt-6 h-[78px] rounded-lg bg-surface-3" />
      <div className="mt-5 h-96 rounded-lg bg-surface-3" />
    </div>
  );
}

export default function OwnerPage({ params }: PageProps<"/c/[company]/owner">) {
  return (
    <Suspense fallback={<OwnerSkeleton />}>
      <OwnerContent params={params} />
    </Suspense>
  );
}
