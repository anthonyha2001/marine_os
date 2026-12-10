import { Suspense } from "react";
import Link from "next/link";
import { Boxes, Plus, Printer } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { listProductsWithStock, listSuppliers } from "@/lib/data/inventory";
import { stockFacts } from "@/lib/data/stock";
import { businessToday } from "@/lib/dates";
import { formatMoney, round2, withVat } from "@/lib/money";
import { DEAD_DAYS, isDead } from "@/lib/stock";
import { COMPANIES } from "@/lib/permissions";
import { Modal } from "@/components/modal";
import { OpenRow } from "@/components/open-row";
import { Pager, pageFrom } from "@/components/pager";
import { withParams } from "@/lib/url";
import { Badge, ButtonLink, EmptyState, PageHeader, SavedNotice, StockBadge, secondaryButton } from "@/components/ui";
import { IndexFrame, MetricStrip, PeekButton, ViewTab, table } from "@/components/kit";
import { ProductForm } from "./product-form";

// Stock list with its value (Odoo Stock Valuation: quantity × cost per product, and a total), the usual
// stock filters, and dead stock: on the shelf with no movement for 90 days (Finale, NetSuite, Tally).

const VIEWS = { all: "All", instock: "In stock", low: "Low", out: "Out of stock", dead: "Dead stock" } as const;
type View = keyof typeof VIEWS;
const ago = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const qty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

type Search = { q?: string; v?: string; status?: string; saved?: string; new?: string; page?: string };
// Rows drawn per page (phase 13 timing: 2,000 products in one table took 3.6 s). Totals still use every product.
const PAGE_SIZE = 100;

async function InventoryContent({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "inventory");
  const q = search.q ?? "";
  const [all, facts, suppliers] = await Promise.all([listProductsWithStock(slug, q), stockFacts(slug), search.new ? listSuppliers() : []]);
  const today = businessToday();
  const rows = all.map((p) => {
    const cost = facts.avgCost[p.id] ?? 0;
    const last = facts.lastMove[p.id] ?? null;
    return { ...p, cost, value: round2(Math.max(0, p.stock) * cost), last, dead: isDead(p.stock, last, today) };
  });
  type Row = (typeof rows)[number];
  const test: Record<View, (r: Row) => boolean> = {
    all: () => true,
    instock: (r) => r.stock > 0,
    low: (r) => r.status === "low",
    out: (r) => r.status === "out",
    dead: (r) => r.dead,
  };
  // Old links (dashboard notices) use ?status=low|out.
  const asked = search.v ?? search.status ?? "";
  const view: View = asked in VIEWS ? (asked as View) : "all";
  const shown = rows.filter(test[view]);
  if (view === "dead") shown.sort((a, b) => b.value - a.value);
  const base = `/c/${slug}/inventory`;
  const here = withParams(base, { q: q || null, v: view === "all" ? null : view });
  const page = Math.min(pageFrom(search.page), Math.max(1, Math.ceil(shown.length / PAGE_SIZE)));
  const pageRows = shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const total = round2(rows.reduce((s, r) => s + r.value, 0));
  const dead = rows.filter(test.dead);
  const unvalued = rows.filter((r) => r.stock > 0 && r.cost === 0).length;
  const days = (d: Date) => Math.round((d.getTime() - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="Inventory"
        description="Products are shared by both companies. Stock, value and movements shown here are this company's."
        action={<ButtonLink icon={Plus} href={withParams(here, { new: "1" })}>New product</ButtonLink>}
      />

      {search.saved && !search.new && <SavedNotice code={search.saved} />}

      {search.new && (
        <Modal title="New product" closeHref={here} size="xl">
          {search.saved && <SavedNotice code={search.saved} />}
          {/* New key per open: an empty form every time, including after "save & add another". */}
          <ProductForm key={crypto.randomUUID()} companySlug={slug} suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))} />
        </Modal>
      )}

      <div className="mt-5 space-y-4">
        <MetricStrip
          metrics={[
            { label: "Stock value", value: formatMoney(total), hint: unvalued ? `at average cost · ${unvalued} never bought, at 0` : "at average purchase cost" },
            { label: "In stock", value: String(rows.filter(test.instock).length), hint: `of ${rows.length} products`, href: withParams(base, { v: "instock" }) },
            { label: "Low or out", value: String(rows.filter((r) => r.status !== "ok").length), hint: `${rows.filter(test.out).length} out of stock`, tone: rows.some(test.out) ? "danger" : "default", href: withParams(base, { v: "low" }) },
            { label: "Dead stock", value: formatMoney(round2(dead.reduce((s, r) => s + r.value, 0))), hint: `${dead.length} product(s), no movement in ${DEAD_DAYS} days`, href: withParams(base, { v: "dead" }) },
          ]}
        />
        <IndexFrame
          views={(Object.keys(VIEWS) as View[]).map((k) => (
            <ViewTab key={k} href={withParams(base, { v: k === "all" ? null : k, q: q || null })} active={view === k} label={VIEWS[k]} count={rows.filter(test[k]).length} tone={k === "out" ? "red" : k === "dead" || k === "low" ? "amber" : undefined} />
          ))}
          toolbar={
            <form action={base} className="flex items-center gap-2">
              {view !== "all" && <input type="hidden" name="v" value={view} />}
              <input name="q" defaultValue={q} placeholder="Name, 4-digit code or barcode" aria-label="Search products" className="h-8 w-64 max-w-full rounded-md border border-border bg-surface px-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20" />
            </form>
          }
          footer={
            shown.length > 0 && (
              <>
                {shown.length > PAGE_SIZE && (
                  <div className="border-b border-border px-4 pb-3">
                    <Pager href={here} page={page} pageSize={PAGE_SIZE} total={shown.length} />
                  </div>
                )}
              <form action={`${base}/labels`} target="_blank" className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm">
                <input type="hidden" name="ids" value={shown.map((r) => r.id).join(",")} />
                <input type="hidden" name="print" value="1" />
                <span className="text-muted">Shelf labels for the {shown.length} product{shown.length === 1 ? "" : "s"} in this view:</span>
                <select name="copies" aria-label="How many labels" className="h-8 rounded-md border border-border bg-surface px-2 text-sm">
                  <option value="1">One each</option>
                  <option value="stock">One per item in stock</option>
                </select>
                <select name="format" aria-label="Label format" className="h-8 rounded-md border border-border bg-surface px-2 text-sm">
                  <option value="roll">Label printer (50 × 30 mm)</option>
                  <option value="a4">A4 sheet (3 × 8)</option>
                </select>
                <button type="submit" className={secondaryButton}>
                  <Printer className="size-4" aria-hidden /> Print labels
                </button>
              </form>
              </>
            )
          }
        >
          {shown.length === 0 ? (
            <EmptyState icon={Boxes} title={rows.length === 0 && !q ? "No products yet" : "No product here"} description={view === "dead" ? `Nothing has sat on the shelf for more than ${DEAD_DAYS} days.` : "Try another view or search."} />
          ) : (
            <div className="relative overflow-x-auto">
              <table className={`${table.table} min-w-[66rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>Product</th>
                    <th scope="col" className={table.th}>Supplier</th>
                    <th scope="col" className={table.thNum}>Price incl. VAT</th>
                    <th scope="col" className={table.thNum}>On hand</th>
                    <th scope="col" className={table.thNum}>Avg cost</th>
                    <th scope="col" className={table.thNum}>Value</th>
                    <th scope="col" className={table.th}>Last moved</th>
                    <th scope="col" className={table.th}>Status</th>
                    <th scope="col" className={`${table.th} w-10`}><span className="sr-only">Preview</span></th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((r) => (
                    <OpenRow key={r.id} href={`${base}/${r.id}`} className={`${table.tr} group/row`}>
                      <td className={table.td}>
                        <Link href={`${base}/${r.id}`} className="flex items-center gap-3">
                          {r.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- product photos are stored as plain URLs
                            <img src={r.imageUrl} alt="" className="size-9 rounded-md border border-border object-cover" />
                          ) : (
                            <span className="flex size-9 items-center justify-center rounded-md bg-surface-2 text-xs text-subtle">—</span>
                          )}
                          <span className="min-w-0">
                            <span className="block font-medium text-foreground hover:text-brand hover:underline">{r.name}</span>
                            <span className="block font-mono text-xs text-muted">{r.code}{r.barcodes[0] ? ` · ${r.barcodes[0]}` : ""}</span>
                          </span>
                        </Link>
                      </td>
                      <td className={`${table.td} text-muted`}>{r.supplierName ?? "—"}</td>
                      <td className={table.tdNum}>{formatMoney(withVat(r.priceHT))}</td>
                      <td className={`${table.tdNum} font-semibold ${r.stock <= 0 ? "text-danger" : ""}`}>
                        {qty(r.stock)}
                        {r.minQuantity > 0 && <span className="block text-xs font-normal text-muted">min {r.minQuantity}</span>}
                      </td>
                      <td className={`${table.tdNum} text-muted`}>{r.cost ? formatMoney(r.cost) : "—"}</td>
                      <td className={table.tdNum}>{r.value ? formatMoney(r.value) : "—"}</td>
                      <td className={`${table.td} whitespace-nowrap text-muted`}>{r.last ? ago.format(days(r.last), "day") : "never"}</td>
                      <td className={table.td}>
                        {r.dead ? <Badge tone="amber">Dead stock</Badge> : <StockBadge status={r.status} />}
                      </td>
                      <td className={table.td}>
                        <PeekButton href={`${base}/${r.id}`} label={r.name} />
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

export default function InventoryPage({ params, searchParams }: PageProps<"/c/[company]/inventory">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading inventory…</p>}>
      <InventoryContent params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
