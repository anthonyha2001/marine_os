import { Suspense } from "react";
import { ClipboardList, Plus, PackagePlus } from "lucide-react";
import Link from "next/link";
import { requireModule } from "@/lib/auth";
import { listPurchaseOrders } from "@/lib/data/purchase-orders";
import { reorderLines } from "@/lib/data/reorder";
import { deletePurchaseOrder } from "@/lib/actions/purchase-orders";
import { businessToday } from "@/lib/dates";
import { addDays } from "@/lib/dashboard/compute";
import { formatMoney, round2 } from "@/lib/money";
import { COMPANIES, can, isAdmin } from "@/lib/permissions";
import { withParams } from "@/lib/url";
import { DeleteButton } from "@/components/delete-button";
import { OpenRow } from "@/components/open-row";
import { Badge, ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { IndexFrame, MetricStrip, ViewTab, table } from "@/components/kit";
import { PoStatusSelect } from "./po-status-select";

// Purchase orders with the views buyers work from (Business Central "Purchase Orders" with its overdue
// filter and report 709, Odoo RFQ / purchase order lists): what is still to come, what is late, what is due soon.

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const iso = (d: Date) => d.toISOString().slice(0, 10);
const VIEWS = { open: "Open", late: "Late", soon: "Due in 14 days", drafts: "Drafts", received: "Received", cancelled: "Cancelled", all: "All" } as const;
type View = keyof typeof VIEWS;

async function PurchaseOrdersContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<{ v?: string }> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { user, slug } = await requireModule(company, "purchases");
  const mayDelete = (status: string) => isAdmin(user) || (status === "DRAFT" && can(user, "deleteDrafts"));
  const [orders, suggestions] = await Promise.all([listPurchaseOrders(slug), reorderLines(slug)]);
  const base = `/c/${slug}/purchase-orders`;
  const today = businessToday();
  const soonEnd = addDays(today, 14);
  type Order = (typeof orders)[number];
  // Late: sent to the supplier and the expected date has passed without receiving.
  const test: Record<View, (o: Order) => boolean> = {
    open: (o) => o.status === "DRAFT" || o.status === "SENT",
    late: (o) => o.status === "SENT" && !!o.expectedDate && iso(o.expectedDate) < today,
    soon: (o) => o.status === "SENT" && !!o.expectedDate && iso(o.expectedDate) >= today && iso(o.expectedDate) <= soonEnd,
    drafts: (o) => o.status === "DRAFT",
    received: (o) => o.status === "RECEIVED",
    cancelled: (o) => o.status === "CANCELLED",
    all: () => true,
  };
  const view: View = search.v && search.v in VIEWS ? (search.v as View) : "open";
  const shown = orders.filter(test[view]);
  // Orders still to come read best by delivery date; the rest newest first.
  if (view === "late" || view === "soon") shown.sort((a, b) => (a.expectedDate?.getTime() ?? 0) - (b.expectedDate?.getTime() ?? 0));
  const open = orders.filter(test.open);
  const late = orders.filter(test.late);
  const toOrder = suggestions.filter((l) => l.suggest > 0).length;

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Purchase orders"
        description="Orders sent to suppliers. Receive one when the goods arrive to add them to stock."
        action={
          <div className="flex flex-wrap gap-2">
            <ButtonLink variant="secondary" icon={PackagePlus} href={`${base}/reorder`}>
              Reorder suggestions{toOrder ? ` (${toOrder})` : ""}
            </ButtonLink>
            <ButtonLink icon={Plus} href={`${base}/new`}>New purchase order</ButtonLink>
          </div>
        }
      />
      <div className="mt-5 space-y-4">
        <MetricStrip
          metrics={[
            { label: "Open orders", value: String(open.length), hint: `${formatMoney(round2(open.reduce((s, o) => s + o.totalTTC, 0)))} incl. VAT`, href: withParams(base, { v: null }) },
            { label: "Late", value: String(late.length), hint: "sent, past the expected date", tone: late.length ? "danger" : "default", href: withParams(base, { v: "late" }) },
            { label: "Due in 14 days", value: String(orders.filter(test.soon).length), hint: "sent, expected soon", href: withParams(base, { v: "soon" }) },
            { label: "To reorder", value: String(toOrder), hint: "products running short", href: `${base}/reorder` },
          ]}
        />
        <IndexFrame
          views={(Object.keys(VIEWS) as View[]).map((k) => (
            <ViewTab key={k} href={withParams(base, { v: k === "open" ? null : k })} active={view === k} label={VIEWS[k]} count={orders.filter(test[k]).length} tone={k === "late" ? "red" : undefined} />
          ))}
        >
          {shown.length === 0 ? (
            <EmptyState icon={ClipboardList} title={orders.length === 0 ? "No purchase orders yet" : "No order here"} description="Create one by hand, or start from the reorder suggestions." />
          ) : (
            <div className="relative overflow-x-auto">
              <table className={`${table.table} min-w-[58rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Number</th>
                    <th scope="col" className={table.th}>Date</th>
                    <th scope="col" className={table.th}>Supplier</th>
                    <th scope="col" className={table.th}>Expected</th>
                    <th scope="col" className={table.thNum}>Lines</th>
                    <th scope="col" className={table.th}>Status</th>
                    <th scope="col" className={table.thNum}>Total</th>
                    <th scope="col" className={`${table.th} w-14`}><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((o) => {
                    const isLate = test.late(o);
                    const days = o.expectedDate ? Math.round((Date.parse(`${today}T00:00:00Z`) - o.expectedDate.getTime()) / 86_400_000) : 0;
                    return (
                      <OpenRow key={o.id} href={`${base}/${o.id}`} className={`${table.tr} ${o.status === "CANCELLED" ? "opacity-60" : ""}`}>
                        <td className={`${table.td} whitespace-nowrap`}>
                          <Link href={`${base}/${o.id}`} className="font-mono text-[12.5px] font-semibold text-brand hover:underline">
                            {o.number}
                          </Link>
                        </td>
                        <td className={`${table.td} whitespace-nowrap text-muted`}>{dateFormat.format(o.orderDate)}</td>
                        <td className={`${table.td} font-medium text-foreground`}>{o.supplierName}</td>
                        <td className={`${table.td} whitespace-nowrap`}>
                          <span className={isLate ? "text-danger" : "text-muted"}>{o.expectedDate ? dateFormat.format(o.expectedDate) : "—"}</span>
                          {isLate && (
                            <span className="ml-2">
                              <Badge tone="red">{days} day{days === 1 ? "" : "s"} late</Badge>
                            </span>
                          )}
                        </td>
                        <td className={table.tdNum}>{o.lineCount}</td>
                        <td className={table.td}>
                          <PoStatusSelect companySlug={slug} orderId={o.id} status={o.status} />
                        </td>
                        <td className={`${table.tdNum} font-semibold`}>{formatMoney(o.totalTTC)}</td>
                        <td className={`${table.td} text-right`}>
                          {o.status !== "RECEIVED" && mayDelete(o.status) && (
                            <DeleteButton
                              action={deletePurchaseOrder.bind(null, slug, o.id)}
                              confirmText={`Delete purchase order ${o.number}? It goes to the recycle bin and can be restored.`}
                              title="Delete purchase order"
                            />
                          )}
                        </td>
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

export default function PurchaseOrdersPage({ params, searchParams }: PageProps<"/c/[company]/purchase-orders">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading purchase orders…</p>}>
      <PurchaseOrdersContent params={params} searchParams={searchParams as Promise<{ v?: string }>} />
    </Suspense>
  );
}
