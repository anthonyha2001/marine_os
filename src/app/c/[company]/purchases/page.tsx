import { Suspense } from "react";
import { Plus, ReceiptText } from "lucide-react";
import Link from "next/link";
import { requireModule } from "@/lib/auth";
import { listPurchases } from "@/lib/data/inventory";
import { listBills } from "@/lib/data/accounting";
import { businessToday } from "@/lib/dates";
import { addDays } from "@/lib/dashboard/compute";
import { formatMoney, round2 } from "@/lib/money";
import { COMPANIES, canAccessModule } from "@/lib/permissions";
import { payHref, withParams } from "@/lib/url";
import { OpenRow } from "@/components/open-row";
import { Badge, ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { IndexFrame, MetricStrip, ViewTab, table } from "@/components/kit";

// Supplier invoices with what is still owed on each (Business Central "Purchase Invoices" and vendor ledger
// remaining amount; Odoo vendor bills with "Not paid / Partially paid / Paid" and overdue filters).

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const iso = (d: Date) => d.toISOString().slice(0, 10);
const VIEWS = { all: "All", unpaid: "To pay", overdue: "Overdue", soon: "Due in 7 days", paid: "Paid" } as const;
type View = keyof typeof VIEWS;

async function PurchasesContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<{ v?: string }> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { user, slug } = await requireModule(company, "purchases");
  const [purchases, bills] = await Promise.all([listPurchases(slug), listBills(slug)]);
  const base = `/c/${slug}/purchases`;
  const mayPay = canAccessModule(user, slug, "accounting");
  const today = businessToday();
  const weekEnd = addDays(today, 7);
  const owed = new Map(bills.map((b) => [b.id, b]));
  const rows = purchases.map((p) => {
    const b = owed.get(p.id);
    return { ...p, dueDate: b?.dueDate ?? p.purchaseDate, paid: b?.paid ?? 0, balance: b?.balance ?? p.totalTTC };
  });
  type Row = (typeof rows)[number];
  const test: Record<View, (r: Row) => boolean> = {
    all: () => true,
    unpaid: (r) => r.balance > 0,
    overdue: (r) => r.balance > 0 && iso(r.dueDate) < today,
    soon: (r) => r.balance > 0 && iso(r.dueDate) >= today && iso(r.dueDate) <= weekEnd,
    paid: (r) => r.balance <= 0,
  };
  const view: View = search.v && search.v in VIEWS ? (search.v as View) : "all";
  const shown = rows.filter(test[view]);
  if (view !== "all" && view !== "paid") shown.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  const sumOf = (v: View) => round2(rows.filter(test[v]).reduce((s, r) => s + r.balance, 0));
  const month = today.slice(0, 7);
  const thisMonth = rows.filter((r) => iso(r.purchaseDate).slice(0, 7) === month);

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Purchases"
        description={`Supplier invoices recorded for ${COMPANIES[slug].name}, with what is still to pay on each.`}
        action={<ButtonLink icon={Plus} href={`${base}/new`}>New purchase</ButtonLink>}
      />
      <div className="mt-5 space-y-4">
        <MetricStrip
          metrics={[
            { label: "Bought this month", value: formatMoney(round2(thisMonth.reduce((s, r) => s + r.totalHT, 0))), hint: `excl. VAT · ${thisMonth.length} invoice${thisMonth.length === 1 ? "" : "s"}` },
            { label: "To pay", value: formatMoney(sumOf("unpaid")), hint: `${rows.filter(test.unpaid).length} open`, href: withParams(base, { v: "unpaid" }) },
            { label: "Overdue", value: formatMoney(sumOf("overdue")), hint: `${rows.filter(test.overdue).length} past the due date`, tone: sumOf("overdue") > 0 ? "danger" : "default", href: withParams(base, { v: "overdue" }) },
            { label: "Due in 7 days", value: formatMoney(sumOf("soon")), hint: "to plan cash", href: withParams(base, { v: "soon" }) },
          ]}
        />
        <IndexFrame
          views={(Object.keys(VIEWS) as View[]).map((k) => (
            <ViewTab key={k} href={withParams(base, { v: k === "all" ? null : k })} active={view === k} label={VIEWS[k]} count={rows.filter(test[k]).length} tone={k === "overdue" ? "red" : undefined} />
          ))}
        >
          {shown.length === 0 ? (
            <EmptyState icon={ReceiptText} title={rows.length === 0 ? "No purchases recorded yet" : "Nothing here"} description="Record a supplier invoice, or receive a purchase order when the goods arrive." />
          ) : (
            <div className="relative overflow-x-auto">
              <table className={`${table.table} min-w-[62rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Invoice</th>
                    <th scope="col" className={table.th}>Date</th>
                    <th scope="col" className={table.th}>Supplier</th>
                    <th scope="col" className={table.th}>Due</th>
                    <th scope="col" className={table.thNum}>Lines</th>
                    <th scope="col" className={table.thNum}>Total incl. VAT</th>
                    <th scope="col" className={table.thNum}>To pay</th>
                    {mayPay && <th scope="col" className={`${table.th} w-16`}><span className="sr-only">Pay</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => {
                    const late = test.overdue(r);
                    const days = Math.round((Date.parse(`${today}T00:00:00Z`) - r.dueDate.getTime()) / 86_400_000);
                    return (
                      <OpenRow key={r.id} href={`${base}/${r.id}`} className={table.tr}>
                        <td className={`${table.td} whitespace-nowrap`}>
                          <Link href={`${base}/${r.id}`} className="font-medium text-brand hover:underline">
                            {r.invoiceNumber}
                          </Link>
                          {r.reference && <span className="block text-xs text-muted">{r.reference}</span>}
                        </td>
                        <td className={`${table.td} whitespace-nowrap text-muted`}>{dateFormat.format(r.purchaseDate)}</td>
                        <td className={`${table.td} font-medium text-foreground`}>{r.supplierName}</td>
                        <td className={`${table.td} whitespace-nowrap`}>
                          {r.balance <= 0 ? (
                            <Badge tone="green">Paid</Badge>
                          ) : (
                            <>
                              <span className={late ? "text-danger" : "text-muted"}>{dateFormat.format(r.dueDate)}</span>
                              {late && (
                                <span className="ml-2">
                                  <Badge tone="red">{days} day{days === 1 ? "" : "s"} late</Badge>
                                </span>
                              )}
                            </>
                          )}
                        </td>
                        <td className={table.tdNum}>{r.itemCount}</td>
                        <td className={table.tdNum}>{formatMoney(r.totalTTC)}</td>
                        <td className={`${table.tdNum} font-semibold`}>
                          {r.balance > 0 ? formatMoney(r.balance) : <span className="font-normal text-muted">—</span>}
                          {r.paid > 0 && r.balance > 0 && <span className="block text-xs font-normal text-muted">{formatMoney(r.paid)} paid</span>}
                        </td>
                        {mayPay && (
                          <td className={`${table.td} text-right`}>
                            {r.balance > 0 && (
                              <Link href={payHref(withParams(base, { v: view === "all" ? null : view }), "SUPPLIER", { bill: r.id })} scroll={false} className="text-xs font-semibold text-brand hover:underline">
                                Pay
                              </Link>
                            )}
                          </td>
                        )}
                      </OpenRow>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </IndexFrame>
      </div>
    </>
  );
}

export default function PurchasesPage({ params, searchParams }: PageProps<"/c/[company]/purchases">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading purchases…</p>}>
      <PurchasesContent params={params} searchParams={searchParams as Promise<{ v?: string }>} />
    </Suspense>
  );
}
