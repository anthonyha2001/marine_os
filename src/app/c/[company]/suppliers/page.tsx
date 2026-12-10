import { Suspense } from "react";
import Link from "next/link";
import { Paperclip, Plus, Truck } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { getCatalogue, listSupplierDocuments, listSuppliers } from "@/lib/data/inventory";
import { listBills } from "@/lib/data/accounting";
import { listPurchaseOrders } from "@/lib/data/purchase-orders";
import { supplierLeadDays } from "@/lib/data/reorder";
import { businessToday } from "@/lib/dates";
import { addDays } from "@/lib/dashboard/compute";
import { formatMoney, round2 } from "@/lib/money";
import { withParams } from "@/lib/url";
import { OpenRow } from "@/components/open-row";
import { ButtonLink, EmptyState, PageHeader, cardClass } from "@/components/ui";
import { IndexFrame, MetricStrip, ViewTab, table } from "@/components/kit";
import { SupplierForm } from "./supplier-form";

// Suppliers with this company's figures per supplier (Business Central vendor list: balance, balance due;
// Odoo vendors: purchases and open orders). Each opens its own record page.

const VIEWS = { all: "All", owed: "To pay", overdue: "Overdue", orders: "Open orders" } as const;
type View = keyof typeof VIEWS;

async function SuppliersContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<{ v?: string; new?: string; q?: string }> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "suppliers");
  const base = `/c/${slug}/suppliers`;
  const [suppliers, documents, bills, orders, catalogue, lead] = await Promise.all([
    listSuppliers(),
    listSupplierDocuments(),
    listBills(slug),
    listPurchaseOrders(slug),
    getCatalogue(),
    supplierLeadDays(slug),
  ]);
  const today = businessToday();
  const yearAgo = addDays(today, -365);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const rows = suppliers.map((s) => {
    const own = bills.filter((b) => b.supplierId === s.id);
    const open = orders.filter((o) => o.supplierId === s.id && (o.status === "DRAFT" || o.status === "SENT"));
    return {
      ...s,
      bought: round2(own.filter((b) => iso(b.purchaseDate) > yearAgo).reduce((n, b) => n + b.total, 0)),
      owed: round2(own.reduce((n, b) => n + Math.max(0, b.balance), 0)),
      overdue: round2(own.filter((b) => b.balance > 0 && iso(b.dueDate) < today).reduce((n, b) => n + b.balance, 0)),
      openOrders: open.length,
      products: catalogue.filter((p) => p.supplierId === s.id && p.active).length,
      docs: documents.filter((d) => d.supplierId === s.id).length,
      lead: lead[s.id] ?? null,
    };
  });
  type Row = (typeof rows)[number];
  const test: Record<View, (r: Row) => boolean> = {
    all: () => true,
    owed: (r) => r.owed > 0,
    overdue: (r) => r.overdue > 0,
    orders: (r) => r.openOrders > 0,
  };
  const view: View = search.v && search.v in VIEWS ? (search.v as View) : "all";
  const q = (search.q ?? "").trim().toLowerCase();
  const shown = rows
    .filter(test[view])
    .filter((r) => !q || [r.name, r.accountNumber, r.phone, r.email].some((x) => x?.toLowerCase().includes(q)));
  if (view === "owed" || view === "overdue") shown.sort((a, b) => b.owed - a.owed);
  const total = (k: "owed" | "overdue") => round2(rows.reduce((n, r) => n + r[k], 0));

  return (
    <>
      <PageHeader
        title="Suppliers"
        description="Suppliers are shared by both companies; the figures are this company's."
        action={<ButtonLink icon={Plus} href={withParams(base, { new: "1" })}>New supplier</ButtonLink>}
      />
      <div className="mt-5 space-y-4">
        {search.new && (
          <section className={`${cardClass} p-5`}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-semibold text-navy">New supplier</h2>
              <Link href={base} className="text-sm font-medium text-muted hover:text-foreground">Close</Link>
            </div>
            <SupplierForm companySlug={slug} />
          </section>
        )}
        <MetricStrip
          metrics={[
            { label: "Suppliers", value: String(rows.length), hint: `${rows.filter((r) => r.bought > 0).length} bought from in 12 months` },
            { label: "To pay", value: formatMoney(total("owed")), hint: `${rows.filter(test.owed).length} supplier(s)`, href: withParams(base, { v: "owed" }) },
            { label: "Overdue", value: formatMoney(total("overdue")), hint: "past the due date", tone: total("overdue") > 0 ? "danger" : "default", href: withParams(base, { v: "overdue" }) },
            { label: "Open orders", value: String(orders.filter((o) => o.status === "DRAFT" || o.status === "SENT").length), hint: "draft or sent", href: withParams(base, { v: "orders" }) },
          ]}
        />
        <IndexFrame
          views={(Object.keys(VIEWS) as View[]).map((k) => (
            <ViewTab key={k} href={withParams(base, { v: k === "all" ? null : k, q: q || null })} active={view === k} label={VIEWS[k]} count={rows.filter(test[k]).length} tone={k === "overdue" ? "red" : undefined} />
          ))}
          toolbar={
            <form action={base} className="flex items-center gap-2">
              {view !== "all" && <input type="hidden" name="v" value={view} />}
              <input name="q" defaultValue={search.q ?? ""} placeholder="Search name, account, phone…" aria-label="Search suppliers" className="h-8 w-64 max-w-full rounded-md border border-border bg-surface px-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
            </form>
          }
        >
          {shown.length === 0 ? (
            <EmptyState icon={Truck} title={rows.length === 0 ? "No suppliers yet" : "No supplier here"} description="Add the companies you buy from; products, orders and invoices link to them." />
          ) : (
            <div className="relative overflow-x-auto">
              <table className={`${table.table} min-w-[60rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Supplier</th>
                    <th scope="col" className={table.thNum}>Products</th>
                    <th scope="col" className={table.thNum}>Delivers in</th>
                    <th scope="col" className={table.thNum}>Open orders</th>
                    <th scope="col" className={table.thNum}>Bought, 12 months</th>
                    <th scope="col" className={table.thNum}>To pay</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <OpenRow key={r.id} href={`${base}/${r.id}`} className={table.tr}>
                      <td className={table.td}>
                        <Link href={`${base}/${r.id}`} className="font-medium text-foreground hover:text-brand hover:underline">
                          {r.name}
                        </Link>
                        {r.docs > 0 && (
                          <span className="ml-2 inline-flex items-center gap-0.5 text-xs text-muted" title={`${r.docs} documents`}>
                            <Paperclip className="size-3" aria-hidden /> {r.docs}
                          </span>
                        )}
                        <span className="block text-xs text-muted">{[r.accountNumber && `Account ${r.accountNumber}`, r.phone, r.email].filter(Boolean).join(" · ") || "No contact details"}</span>
                      </td>
                      <td className={table.tdNum}>{r.products || "—"}</td>
                      <td className={`${table.tdNum} text-muted`}>{r.lead === null ? "—" : `${r.lead} day${r.lead === 1 ? "" : "s"}`}</td>
                      <td className={table.tdNum}>{r.openOrders || "—"}</td>
                      <td className={table.tdNum}>{r.bought ? formatMoney(r.bought) : "—"}</td>
                      <td className={`${table.tdNum} font-semibold ${r.overdue > 0 ? "text-danger" : ""}`}>
                        {r.owed ? formatMoney(r.owed) : <span className="font-normal text-muted">—</span>}
                        {r.overdue > 0 && <span className="block text-xs font-normal">{formatMoney(r.overdue)} overdue</span>}
                      </td>
                    </OpenRow>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </IndexFrame>
      </div>
    </>
  );
}

export default function SuppliersPage({ params, searchParams }: PageProps<"/c/[company]/suppliers">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <SuppliersContent params={params} searchParams={searchParams as Promise<{ v?: string; new?: string; q?: string }>} />
    </Suspense>
  );
}
