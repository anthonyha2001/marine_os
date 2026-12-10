import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { History, LineChart, Pencil, Printer } from "lucide-react";
import { requireModule } from "@/lib/auth";
import { isAdmin } from "@/lib/permissions";
import { getProduct, listSuppliers, stockOnHand, stockStatus } from "@/lib/data/inventory";
import { MOVE_LABEL, productMovements, stockFacts } from "@/lib/data/stock";
import { deleteProduct } from "@/lib/actions/products";
import { businessToday } from "@/lib/dates";
import { addDays } from "@/lib/dashboard/compute";
import { formatMoney, round2, withVat } from "@/lib/money";
import { DEAD_DAYS, dailyLevels, isDead, withBalance } from "@/lib/stock";
import { DeleteButton } from "@/components/delete-button";
import { Modal } from "@/components/modal";
import { Badge, StockBadge, secondaryButton } from "@/components/ui";
import { Card, Facts, MetricStrip, RecordHeader, RecordLayout, table } from "@/components/kit";
import { ProductForm } from "../product-form";
import { StockChart } from "./stock-chart";
import { RecordHistory } from "@/components/record-history";

// Product record: what is on the shelf and what it is worth, its level over time, and every movement
// with the document behind it and the quantity after it (Odoo product form with "On hand",
// "Moves History" and stock valuation; Business Central item card with item ledger entries).

const stamp = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Beirut" });
const qty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
const USE = new Set(["POS_SALE", "POS_RETURN", "JOB_CARD", "INVOICE", "INVOICE_CANCEL"]);
const CHART_DAYS = 180;
const SHOWN = 50;

async function ProductContent({ params, searchParams }: { params: Promise<{ company: string; productId: string }>; searchParams: Promise<{ all?: string; edit?: string }> }) {
  const [{ company, productId }, search] = await Promise.all([params, searchParams]);
  const { user, slug } = await requireModule(company, "inventory");
  const [product, suppliers, stock, facts, moves] = await Promise.all([getProduct(productId), listSuppliers(), stockOnHand(slug), stockFacts(slug), productMovements(slug, productId)]);
  if (!product) notFound();
  const base = `/c/${slug}/inventory`;
  const today = businessToday();
  const onHand = stock[product.id] ?? 0;
  const cost = facts.avgCost[product.id] ?? 0;
  const last = facts.lastMove[product.id] ?? null;
  const dead = isDead(onHand, last, today);
  const since = Date.parse(`${addDays(today, -90)}T00:00:00Z`);
  const used = round2(-moves.filter((m) => USE.has(m.type) && m.createdAt.getTime() >= since).reduce((s, m) => s + m.quantity, 0));
  const history = withBalance(moves);
  const shownMoves = search.all ? history : history.slice(0, SHOWN);
  const levels = dailyLevels(moves, addDays(today, -CHART_DAYS), today);

  return (
    <>
      <RecordHeader
        back={{ href: base, label: "Inventory" }}
        title={product.name}
        badges={dead ? <Badge tone="amber">Dead stock</Badge> : <StockBadge status={stockStatus(onHand, product.minQuantity)} />}
        meta={
          <>
            <span className="font-mono">#{product.code}</span>
            {product.barcodes[0] && <span className="font-mono">· {product.barcodes.join(", ")}</span>}
            {product.supplierName && <span>· {product.supplierName}</span>}
          </>
        }
        actions={
          <>
            <a href={`${base}/labels?ids=${product.id}&print=1`} target="_blank" rel="noopener" className={secondaryButton}>
              <Printer className="size-4" aria-hidden /> Print label
            </a>
            <Link href="?edit=1" scroll={false} className={secondaryButton}>
              <Pencil className="size-4" aria-hidden /> Edit
            </Link>
            {isAdmin(user) && (
              <DeleteButton
                bordered
                action={deleteProduct.bind(null, slug, product.id)}
                confirmText={`Delete product #${product.code} “${product.name}”? It goes to the recycle bin and can be restored.`}
                title="Delete product"
              />
            )}
          </>
        }
      />
      <RecordLayout
        aside={
          <>
          <Card title="Details">
            <Facts
              items={[
                { label: "Price excl. VAT", value: formatMoney(product.priceHT) },
                { label: "Price incl. VAT", value: formatMoney(withVat(product.priceHT)) },
                { label: "Average purchase cost", value: cost ? formatMoney(cost) : "Never bought" },
                { label: "Margin on the price", value: cost && product.priceHT ? `${Math.round(((product.priceHT - cost) / product.priceHT) * 100)}%` : null },
                { label: "Minimum stock", value: product.minQuantity || "None set" },
                { label: "Supplier", value: product.supplierId ? <Link href={`/c/${slug}/suppliers/${product.supplierId}`} className="text-brand hover:underline">{product.supplierName}</Link> : "None set" },
                { label: "Serial numbers", value: product.trackSerials ? <Link href={`${base}/serials`} className="text-brand hover:underline">Tracked per unit</Link> : null },
                { label: "Description", value: product.description ? <span className="whitespace-pre-line">{product.description}</span> : null },
              ]}
            />
          </Card>
          <RecordHistory slug={slug} entity="Product" id={productId} />
          </>
        }
      >
        <MetricStrip
          metrics={[
            { label: "On hand", value: qty(onHand), hint: product.minQuantity ? `minimum ${product.minQuantity}` : "no minimum set", tone: onHand <= 0 ? "danger" : "default" },
            { label: "Value", value: formatMoney(round2(Math.max(0, onHand) * cost)), hint: cost ? `at ${formatMoney(cost)} average cost` : "never bought, no cost" },
            { label: "Used, 90 days", value: qty(used), hint: "sold, invoiced or fitted" },
            { label: "Last moved", value: last ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Beirut" }).format(last) : "Never", hint: dead ? `nothing for over ${DEAD_DAYS} days` : undefined },
          ]}
        />

        <Card title={`Stock level, last ${CHART_DAYS} days`} icon={LineChart}>
          {moves.length === 0 ? <p className="text-sm text-muted">No movement yet. The level appears once the product is bought, counted or sold.</p> : <StockChart points={levels} min={product.minQuantity} />}
        </Card>

        <Card
          title="Movements"
          icon={History}
          count={history.length}
          flush
          footer={history.length > SHOWN && !search.all ? <Link href="?all=1" scroll={false} className="font-medium text-brand hover:underline">Show all {history.length}</Link> : undefined}
        >
          {history.length === 0 ? (
            <p className="p-4 text-sm text-muted">No stock movement for this product in this company.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className={`${table.table} min-w-[36rem]`}>
                <thead>
                  <tr>
                    <th scope="col" className={table.th}>When</th>
                    <th scope="col" className={table.th}>What</th>
                    <th scope="col" className={table.thNum}>In / out</th>
                    <th scope="col" className={table.thNum}>On hand after</th>
                  </tr>
                </thead>
                <tbody>
                  {shownMoves.map((m) => (
                    <tr key={m.id} className={table.tr}>
                      <td className={`${table.td} whitespace-nowrap text-muted`}>{stamp.format(m.createdAt)}</td>
                      <td className={table.td}>
                        {MOVE_LABEL[m.type] ?? m.type}
                        {m.doc && (
                          <Link href={`/c/${slug}/${m.doc.path}`} className="ml-2 font-mono text-xs text-brand hover:underline">{m.doc.label}</Link>
                        )}
                      </td>
                      <td className={`${table.tdNum} font-semibold ${m.quantity < 0 ? "text-danger" : "text-success"}`}>{m.quantity > 0 ? "+" : ""}{qty(m.quantity)}</td>
                      <td className={table.tdNum}>{qty(m.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

      </RecordLayout>
      {search.edit && (
        <Modal title={`Edit ${product.name}`} closeHref={`${base}/${product.id}`} size="xl">
            <ProductForm
              companySlug={slug}
              suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))}
              product={{
                id: product.id,
                code: product.code,
                name: product.name,
                description: product.description,
                supplierId: product.supplierId,
                priceHT: product.priceHT,
                minQuantity: product.minQuantity,
                imageUrl: product.imageUrl,
                barcodes: product.barcodes,
              }}
            />
        </Modal>
      )}
    </>
  );
}

export default function ProductPage({ params, searchParams }: PageProps<"/c/[company]/inventory/[productId]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <ProductContent params={params} searchParams={searchParams as Promise<{ all?: string; edit?: string }>} />
    </Suspense>
  );
}
