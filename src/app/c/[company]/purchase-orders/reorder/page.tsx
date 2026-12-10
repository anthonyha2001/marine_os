import { Suspense } from "react";
import Link from "next/link";
import { PackageCheck, PackagePlus } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { reorderLines, type ReorderLine } from "@/lib/data/reorder";
import { COVER_DAYS, DEFAULT_LEAD_DAYS, USAGE_DAYS } from "@/lib/reorder";
import { formatMoney, round2 } from "@/lib/money";
import { COMPANIES } from "@/lib/permissions";
import { withParams } from "@/lib/url";
import { Badge, ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { IndexFrame, MetricStrip, ViewTab, table } from "@/components/kit";

// Reorder suggestions, after Odoo's replenishment report (min/max reordering rules, "Order once")
// and Business Central's requisition worksheet: what to buy, from whom, how many, at the last price paid.

const VIEWS = { order: "To order", jobs: "Short for job cards", all: "All stocked products" } as const;
type View = keyof typeof VIEWS;
const qty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

async function ReorderContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<{ v?: string }> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "purchases");
  const base = `/c/${slug}/purchase-orders/reorder`;
  const lines = await reorderLines(slug);
  const view: View = search.v && search.v in VIEWS ? (search.v as View) : "order";
  const test: Record<View, (l: ReorderLine) => boolean> = {
    order: (l) => l.suggest > 0,
    jobs: (l) => l.reserved > 0 && l.onHand + l.onOrder < l.reserved,
    all: () => true,
  };
  const toOrder = lines.filter(test.order);
  const value = round2(toOrder.reduce((s, l) => s + l.suggest * (l.lastPrice ?? 0), 0));
  const unpriced = toOrder.filter((l) => l.lastPrice === null).length;
  const shown = lines.filter(test[view]).sort((a, b) => a.forecast - a.reorderPoint - (b.forecast - b.reorderPoint) || a.name.localeCompare(b.name));

  // One block per supplier, as one purchase order each.
  const groups = new Map<string, { supplierId: string | null; name: string; lines: ReorderLine[] }>();
  for (const l of shown) {
    const key = l.supplierId ?? "";
    const g = groups.get(key) ?? { supplierId: l.supplierId, name: l.supplierName ?? "No supplier set", lines: [] };
    g.lines.push(l);
    groups.set(key, g);
  }
  const ordered = [...groups.values()].sort((a, b) => (a.supplierId ? 0 : 1) - (b.supplierId ? 0 : 1) || a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader
        eyebrow={`${COMPANIES[slug].name} · Purchasing`}
        title="Reorder suggestions"
        description={`Products that will run short: what is on the shelf and on order, less what open job cards need, against the use of the last ${USAGE_DAYS} days and each supplier's delivery time.`}
        action={<ButtonLink variant="secondary" href={`/c/${slug}/purchase-orders`}>Purchase orders</ButtonLink>}
      />
      <div className="mt-5 space-y-4">
        <MetricStrip
          metrics={[
            { label: "Products to order", value: String(toOrder.length), hint: `${new Set(toOrder.map((l) => l.supplierId ?? "")).size} supplier(s)`, href: withParams(base, { v: null }) },
            {
              label: "Short for job cards",
              value: String(lines.filter(test.jobs).length),
              hint: "open jobs need more than you have and have ordered",
              tone: lines.some(test.jobs) ? "danger" : "default",
              href: withParams(base, { v: "jobs" }),
            },
            { label: "Estimated cost", value: formatMoney(value), hint: unpriced ? `excl. VAT · ${unpriced} never bought, not counted` : "excl. VAT, at the last price paid" },
          ]}
        />
        <IndexFrame
          views={(Object.keys(VIEWS) as View[]).map((k) => (
            <ViewTab key={k} href={withParams(base, { v: k === "order" ? null : k })} active={view === k} label={VIEWS[k]} count={lines.filter(test[k]).length} tone={k === "jobs" ? "red" : undefined} />
          ))}
          footer={
            <p className="px-4 py-3 text-xs text-muted">
              Reorder point = average daily use × delivery days + the product&apos;s minimum stock. A suggestion tops stock up to the reorder point plus {COVER_DAYS} days of use.
              Delivery days are learned from received orders; a supplier with none uses {DEFAULT_LEAD_DAYS} days. The {COVER_DAYS}-day cover and the {DEFAULT_LEAD_DAYS}-day default are our own settings.
            </p>
          }
        >
          {shown.length === 0 ? (
            <EmptyState icon={PackageCheck} title={view === "all" ? "No stocked products" : "Nothing to order"} description="Every product has enough on the shelf and on order for its use and its minimum." />
          ) : (
            <div className="divide-y divide-border">
              {ordered.map((g) => {
                const buy = g.lines.filter((l) => l.suggest > 0);
                const href = withParams(`/c/${slug}/purchase-orders/new`, {
                  supplier: g.supplierId,
                  lines: buy.map((l) => `${l.productId}:${l.suggest}`).join(","),
                });
                const lead = g.lines[0].leadDays;
                return (
                  <section key={g.supplierId ?? "none"}>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <h2 className="font-semibold text-foreground">{g.name}</h2>
                        <p className="text-xs text-muted">
                          {g.supplierId ? `Delivers in about ${lead} day${lead === 1 ? "" : "s"}${g.lines[0].leadLearned ? ", from past orders" : " (default, no received order yet)"}` : "Set a supplier on these products to order them together."}
                          {" · "}
                          {buy.length} to order · {formatMoney(round2(buy.reduce((s, l) => s + l.suggest * (l.lastPrice ?? 0), 0)))} excl. VAT
                        </p>
                      </div>
                      {buy.length > 0 && <ButtonLink icon={PackagePlus} href={href}>Create draft order</ButtonLink>}
                    </div>
                    <div className="relative overflow-x-auto">
                      <table className={`${table.table} min-w-[60rem]`}>
                        <thead>
                          <tr>
                            <th scope="col" className={table.th}>Product</th>
                            <th scope="col" className={table.thNum}>On hand</th>
                            <th scope="col" className={table.thNum}>On order</th>
                            <th scope="col" className={table.thNum}>For jobs</th>
                            <th scope="col" className={table.thNum}>Used {USAGE_DAYS}d</th>
                            <th scope="col" className={table.thNum}>Reorder point</th>
                            <th scope="col" className={table.thNum}>Forecast</th>
                            <th scope="col" className={table.thNum}>Order</th>
                            <th scope="col" className={table.thNum}>Last price</th>
                          </tr>
                        </thead>
                        <tbody>
                          {g.lines.map((l) => (
                            <tr key={l.productId} className={table.tr}>
                              <td className={table.td}>
                                <Link href={`/c/${slug}/inventory/${l.productId}`} className="font-medium text-foreground hover:text-brand hover:underline">
                                  {l.name}
                                </Link>
                                <span className="ml-2 font-mono text-xs text-muted">{l.code}</span>
                              </td>
                              <td className={table.tdNum}>{qty(l.onHand)}</td>
                              <td className={`${table.tdNum} text-muted`}>{l.onOrder ? qty(l.onOrder) : "—"}</td>
                              <td className={`${table.tdNum} text-muted`}>{l.reserved ? qty(l.reserved) : "—"}</td>
                              <td className={`${table.tdNum} text-muted`}>{l.used ? qty(l.used) : "—"}</td>
                              <td className={table.tdNum}>
                                {l.reorderPoint}
                                {l.min > 0 && <span className="block text-xs text-muted">min {l.min}</span>}
                              </td>
                              <td className={`${table.tdNum} font-semibold ${l.forecast < 0 ? "text-danger" : l.forecast <= l.reorderPoint ? "text-warning" : ""}`}>{qty(l.forecast)}</td>
                              <td className={table.tdNum}>{l.suggest > 0 ? <Badge tone="amber">{l.suggest}</Badge> : <span className="text-muted">—</span>}</td>
                              <td className={`${table.tdNum} text-muted`}>{l.lastPrice === null ? "never bought" : formatMoney(l.lastPrice)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </IndexFrame>
      </div>
    </>
  );
}

export default function ReorderPage({ params, searchParams }: PageProps<"/c/[company]/purchase-orders/reorder">) {
  return (
    <Suspense fallback={<p className="text-muted">Working out what to order…</p>}>
      <ReorderContent params={params} searchParams={searchParams as Promise<{ v?: string }>} />
    </Suspense>
  );
}
