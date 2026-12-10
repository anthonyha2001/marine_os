import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClipboardList, FileText, History, Plus, ReceiptText } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { listSupplierDocuments, listSuppliers } from "@/lib/data/inventory";
import { listBills } from "@/lib/data/accounting";
import { PO_STATUSES, listPurchaseOrders } from "@/lib/data/purchase-orders";
import { boughtFrom, supplierLeadDays } from "@/lib/data/reorder";
import { DEFAULT_LEAD_DAYS, priceHistory } from "@/lib/reorder";
import { businessToday } from "@/lib/dates";
import { addDays } from "@/lib/dashboard/compute";
import { formatMoney, round2 } from "@/lib/money";
import { canAccessModule } from "@/lib/permissions";
import { Badge, ButtonLink } from "@/components/ui";
import { Card, CardLink, MetricStrip, RecordHeader, RecordLayout, table } from "@/components/kit";
import { SupplierForm } from "../supplier-form";
import { SupplierDocuments } from "../supplier-documents";
import { RecordHistory } from "@/components/record-history";

// Supplier record (Business Central vendor card: balance, balance due, open orders; Odoo vendor form with
// its purchase history and vendor prices): this company's dealings with one supplier.

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const iso = (d: Date) => d.toISOString().slice(0, 10);
const qty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

async function SupplierContent({ params }: { params: Promise<{ company: string; supplierId: string }> }) {
  const { company, supplierId } = await params;
  const { user, slug } = await requireModule(company, "suppliers");
  const [suppliers, documents, bills, orders, lead, lines] = await Promise.all([
    listSuppliers(),
    listSupplierDocuments(),
    listBills(slug),
    listPurchaseOrders(slug),
    supplierLeadDays(slug),
    boughtFrom(slug, supplierId),
  ]);
  const s = suppliers.find((x) => x.id === supplierId);
  if (!s) notFound();
  const mayBuy = canAccessModule(user, slug, "purchases");
  const mayAccount = canAccessModule(user, slug, "accounting");
  const today = businessToday();
  const own = bills.filter((b) => b.supplierId === s.id);
  const owed = round2(own.reduce((n, b) => n + Math.max(0, b.balance), 0));
  const overdue = round2(own.filter((b) => b.balance > 0 && iso(b.dueDate) < today).reduce((n, b) => n + b.balance, 0));
  const bought = round2(own.filter((b) => iso(b.purchaseDate) > addDays(today, -365)).reduce((n, b) => n + b.total, 0));
  const open = orders.filter((o) => o.supplierId === s.id && (o.status === "DRAFT" || o.status === "SENT"));
  const prices = priceHistory(lines);
  const rising = prices.filter((p) => (p.change ?? 0) > 0).length;
  const days = lead[s.id];

  return (
    <>
      <RecordHeader
        back={{ href: `/c/${slug}/suppliers`, label: "Suppliers" }}
        title={s.name}
        badges={overdue > 0 ? <Badge tone="red">Overdue</Badge> : undefined}
        meta={[s.accountNumber && `Account ${s.accountNumber}`, s.phone, s.email].filter(Boolean).join(" · ") || "No contact details"}
        actions={
          <>
            {mayAccount && <ButtonLink variant="secondary" icon={FileText} href={`/c/${slug}/suppliers/statements?party=${s.id}`}>Statement</ButtonLink>}
            {mayBuy && <ButtonLink icon={Plus} href={`/c/${slug}/purchase-orders/new?supplier=${s.id}`}>New purchase order</ButtonLink>}
          </>
        }
      />
      <RecordLayout
        aside={
          <>
            <Card title="Details">
              <SupplierForm companySlug={slug} supplier={s} />
            </Card>
            <section className="rounded-lg border border-border bg-surface p-4 shadow-card">
              <SupplierDocuments companySlug={slug} supplierId={s.id} docs={documents.filter((d) => d.supplierId === s.id)} />
            </section>
            <RecordHistory slug={slug} entity="Supplier" id={supplierId} />
          </>
        }
      >
        <MetricStrip
          metrics={[
            { label: "Bought, 12 months", value: formatMoney(bought), hint: "incl. VAT" },
            { label: "To pay", value: formatMoney(owed), hint: `${own.filter((b) => b.balance > 0).length} invoice(s) open` },
            { label: "Overdue", value: formatMoney(overdue), hint: "past the due date", tone: overdue > 0 ? "danger" : "default" },
            { label: "Delivers in", value: days ? `${days} day${days === 1 ? "" : "s"}` : "—", hint: days ? "average of received orders" : `none received yet (${DEFAULT_LEAD_DAYS} assumed)` },
          ]}
        />

        <Card title="Prices paid" icon={History} count={prices.length} footer={rising ? <span className="text-muted">{rising} product(s) cost more than the time before.</span> : undefined} flush>
          {prices.length === 0 ? (
            <p className="p-4 text-sm text-muted">Nothing bought from {s.name} yet. Prices appear here from recorded purchases.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className={`${table.table} min-w-[40rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Product</th>
                    <th scope="col" className={table.thNum}>Last price</th>
                    <th scope="col" className={table.thNum}>Before</th>
                    <th scope="col" className={table.thNum}>Change</th>
                    <th scope="col" className={table.th}>Last bought</th>
                    <th scope="col" className={table.thNum}>Bought</th>
                  </tr>
                </thead>
                <tbody>
                  {prices.map((p) => (
                    <tr key={p.productId} className={table.tr}>
                      <td className={table.td}>
                        <Link href={`/c/${slug}/inventory/${p.productId}`} className="font-medium text-foreground hover:text-brand hover:underline">{p.name}</Link>
                        <span className="ml-2 font-mono text-xs text-muted">{p.code}</span>
                      </td>
                      <td className={`${table.tdNum} font-semibold`}>{formatMoney(p.lastPrice)}</td>
                      <td className={`${table.tdNum} text-muted`}>{p.previousPrice === null ? "—" : formatMoney(p.previousPrice)}</td>
                      <td className={`${table.tdNum} ${p.change === null ? "text-muted" : p.change > 0 ? "text-danger" : "text-success"}`}>
                        {p.change === null ? "—" : `${p.change > 0 ? "+" : ""}${p.change}%`}
                      </td>
                      <td className={`${table.td} whitespace-nowrap text-muted`}>{dateFormat.format(p.lastDate)}</td>
                      <td className={`${table.tdNum} text-muted`}>{qty(p.quantity)} in {p.times} invoice{p.times === 1 ? "" : "s"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Open purchase orders" icon={ClipboardList} count={open.length} action={<CardLink href={`/c/${slug}/purchase-orders?v=all`}>All orders</CardLink>} flush>
          {open.length === 0 ? (
            <p className="p-4 text-sm text-muted">No open order with {s.name}.</p>
          ) : (
            <ul className="divide-y divide-border">
              {open.map((o) => {
                const late = o.status === "SENT" && o.expectedDate && iso(o.expectedDate) < today;
                return (
                  <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                    <Link href={`/c/${slug}/purchase-orders/${o.id}`} className="font-mono text-[12.5px] font-semibold text-brand hover:underline">{o.number}</Link>
                    <Badge tone={o.status === "SENT" ? "blue" : "gray"}>{PO_STATUSES[o.status]}</Badge>
                    <span className={`text-xs ${late ? "text-danger" : "text-muted"}`}>{o.expectedDate ? `expected ${dateFormat.format(o.expectedDate)}` : "no date"}</span>
                    <span className="ml-auto font-semibold">{formatMoney(o.totalTTC)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Supplier invoices" icon={ReceiptText} count={own.length} flush>
          {own.length === 0 ? (
            <p className="p-4 text-sm text-muted">No invoice recorded from {s.name}.</p>
          ) : (
            <ul className="divide-y divide-border">
              {own.slice(0, 12).map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                  <Link href={`/c/${slug}/purchases/${b.id}`} className="font-medium text-brand hover:underline">{b.invoiceNumber}</Link>
                  <span className="text-xs text-muted">{dateFormat.format(b.purchaseDate)}</span>
                  {b.balance <= 0 ? (
                    <Badge tone="green">Paid</Badge>
                  ) : (
                    <span className={`text-xs ${iso(b.dueDate) < today ? "text-danger" : "text-muted"}`}>{formatMoney(b.balance)} due {dateFormat.format(b.dueDate)}</span>
                  )}
                  <span className="ml-auto font-semibold">{formatMoney(b.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </RecordLayout>
    </>
  );
}

export default function SupplierPage({ params }: PageProps<"/c/[company]/suppliers/[supplierId]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading supplier…</p>}>
      <SupplierContent params={params} />
    </Suspense>
  );
}
