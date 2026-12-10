import { Suspense } from "react";
import Link from "next/link";
import { Hourglass } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { businessToday } from "@/lib/dates";
import { listBills } from "@/lib/data/accounting";
import { invoicesWithBalance } from "@/lib/data/ledger";
import { AGE_BUCKETS, ageing } from "@/lib/finance";
import { formatMoney } from "@/lib/money";
import { COMPANIES } from "@/lib/permissions";
import { withParams } from "@/lib/url";
import { OpenRow } from "@/components/open-row";
import { EmptyState, PageHeader } from "@/components/ui";
import { IndexFrame, MetricStrip, ViewTab, table } from "@/components/kit";

// Aged receivables and payables (Odoo aged receivable / payable, Business Central aged accounts reports):
// what is still open per customer or supplier, spread by how many days it is past its due date.

const SIDES = { receivable: "Customers owe us", payable: "We owe suppliers" } as const;
type Side = keyof typeof SIDES;
const money = (n: number) => (n ? formatMoney(n) : "—");

async function AgeingContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<{ side?: string }> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "accounting");
  const base = `/c/${slug}/finance/ageing`;
  const side: Side = search.side === "payable" ? "payable" : "receivable";
  const today = businessToday();
  const [invoices, bills] = await Promise.all([invoicesWithBalance(slug), listBills(slug)]);
  const receivable = ageing(
    invoices.map((i) => ({
      partyKey: i.customerId ?? `name:${i.customerName.trim().toLowerCase()}`,
      partyName: i.customerName,
      href: i.customerId ? `/c/${slug}/customers/${i.customerId}` : undefined,
      dueDate: i.dueDate,
      amount: i.balance,
    })),
    today,
  );
  const payable = ageing(
    bills.map((b) => ({ partyKey: b.supplierId, partyName: b.supplierName, href: `/c/${slug}/suppliers/${b.supplierId}`, dueDate: b.dueDate, amount: Math.max(0, b.balance) })),
    today,
  );
  const data = side === "receivable" ? receivable : payable;
  const late = data.total - data.totals[0];
  const statement = side === "receivable" ? `/c/${slug}/finance/statements` : `/c/${slug}/suppliers/statements`;

  return (
    <>
      <PageHeader
        eyebrow={`${COMPANIES[slug].name} · Accounting`}
        title="Ageing"
        description="Open invoices and supplier bills per customer and supplier, by how many days they are past their due date. Amounts include VAT, after payments and credit notes."
      />
      <div className="mt-5 space-y-4">
        <MetricStrip
          metrics={[
            { label: side === "receivable" ? "Customers owe" : "We owe", value: formatMoney(data.total), hint: `${data.rows.length} ${side === "receivable" ? "customer" : "supplier"}(s)` },
            { label: "Past due", value: formatMoney(late), hint: data.total ? `${Math.round((late / data.total) * 100)}% of the total` : "nothing open", tone: late > 0 ? "danger" : "default" },
            { label: "Over 60 days", value: formatMoney(data.totals[3] + data.totals[4]), hint: side === "receivable" ? "call these first" : "suppliers may stop credit", tone: data.totals[3] + data.totals[4] > 0 ? "danger" : "default" },
            { label: side === "receivable" ? "We owe suppliers" : "Customers owe us", value: formatMoney(side === "receivable" ? payable.total : receivable.total), hint: "the other side", href: withParams(base, { side: side === "receivable" ? "payable" : null }) },
          ]}
        />
        <IndexFrame
          views={(Object.keys(SIDES) as Side[]).map((k) => (
            <ViewTab key={k} href={withParams(base, { side: k === "receivable" ? null : k })} active={side === k} label={SIDES[k]} count={(k === "receivable" ? receivable : payable).rows.length} />
          ))}
          footer={
            <p className="px-4 py-3 text-xs text-muted">
              Days are counted from each document&apos;s due date to today. For one {side === "receivable" ? "customer" : "supplier"}&apos;s documents and payments, open their{" "}
              <Link href={statement} className="text-brand underline underline-offset-2">statement</Link>.
            </p>
          }
        >
          {data.rows.length === 0 ? (
            <EmptyState icon={Hourglass} title="Nothing open" description={side === "receivable" ? "Every invoice is paid." : "Every supplier bill is paid."} />
          ) : (
            <div className="relative overflow-x-auto">
              <table className={`${table.table} min-w-[60rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>{side === "receivable" ? "Customer" : "Supplier"}</th>
                    {AGE_BUCKETS.map((b) => (
                      <th key={b} scope="col" className={table.thNum}>{b}</th>
                    ))}
                    <th scope="col" className={table.thNum}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r) => {
                    const cells = (
                      <>
                        <td className={table.td}>
                          {r.href ? <Link href={r.href} className="font-medium text-foreground hover:text-brand hover:underline">{r.partyName}</Link> : <span className="font-medium text-foreground">{r.partyName}</span>}
                          <span className="block text-xs text-muted">{r.items} open</span>
                        </td>
                        {r.buckets.map((v, i) => (
                          <td key={i} className={`${table.tdNum} ${v && i >= 3 ? "font-semibold text-danger" : v && i >= 1 ? "text-warning" : v ? "" : "text-subtle"}`}>{money(v)}</td>
                        ))}
                        <td className={`${table.tdNum} font-semibold`}>{formatMoney(r.total)}</td>
                      </>
                    );
                    return r.href ? (
                      <OpenRow key={r.partyKey} href={r.href} className={table.tr}>{cells}</OpenRow>
                    ) : (
                      <tr key={r.partyKey} className={table.tr}>{cells}</tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-border">
                    <th scope="row" className={`${table.td} text-left font-semibold`}>Total</th>
                    {data.totals.map((v, i) => (
                      <td key={i} className={`${table.tdNum} font-semibold`}>{money(v)}</td>
                    ))}
                    <td className={`${table.tdNum} font-semibold`}>{formatMoney(data.total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </IndexFrame>
      </div>
    </>
  );
}

export default function AgeingPage({ params, searchParams }: PageProps<"/c/[company]/finance/ageing">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <AgeingContent params={params} searchParams={searchParams as Promise<{ side?: string }>} />
    </Suspense>
  );
}
