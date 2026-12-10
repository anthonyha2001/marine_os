import { Suspense } from "react";
import { requireModule } from "@/lib/auth";
import { listSuppliers, productCatalogue } from "@/lib/data/inventory";
import { reorderLines } from "@/lib/data/reorder";
import { businessToday } from "@/lib/dates";
import { addDays } from "@/lib/dashboard/compute";
import { COMPANIES } from "@/lib/permissions";
import { ButtonLink, PageHeader, cardClass } from "@/components/ui";
import { PurchaseOrderForm } from "../purchase-order-form";

type Search = { supplier?: string; lines?: string };

async function NewPurchaseOrder({ params, searchParams }: { params: Promise<{ company: string }>; searchParams: Promise<Search> }) {
  const [{ company }, search] = await Promise.all([params, searchParams]);
  const { slug } = await requireModule(company, "purchases");
  const [suppliers, catalogue] = await Promise.all([listSuppliers(), productCatalogue()]);
  // ?supplier= alone (from a supplier page) only chooses the supplier.
  const prefill = search.lines
    ? await fromSuggestions(slug, search, suppliers, catalogue)
    : suppliers.some((s) => s.id === search.supplier)
      ? { supplierId: search.supplier!, expectedDate: businessToday(), notes: "", rows: [] }
      : undefined;

  if (suppliers.length === 0) {
    return (
      <>
        <PageHeader eyebrow={COMPANIES[slug].name} title="New purchase order" />
        <div className={`${cardClass} mt-6 p-10 text-center`}>
          <p className="text-muted">Add a supplier first.</p>
          <div className="mt-4">
            <ButtonLink href={`/c/${slug}/suppliers`}>Add a supplier</ButtonLink>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow={COMPANIES[slug].name}
        title="New purchase order"
        description="The number is assigned when you save. New products can be created right from the lines."
      />
      {/* New key per visit: Next keeps visited pages alive, and a saved order must not reappear. */}
      <PurchaseOrderForm
        key={crypto.randomUUID()}
        companySlug={slug}
        companyName={COMPANIES[slug].name}
        suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))}
        catalogue={catalogue}
        prefill={prefill}
      />
    </>
  );
}

/**
 * ?supplier=id&lines=productId:qty,… from the reorder suggestions. Unknown products are dropped;
 * each line takes the price last paid, else the catalogue price; delivery is expected after the lead time.
 */
async function fromSuggestions(
  slug: Parameters<typeof reorderLines>[0],
  search: Search,
  suppliers: { id: string }[],
  catalogue: { id: string; priceHT: number }[],
) {
  const figures = new Map((await reorderLines(slug)).map((l) => [l.productId, l]));
  const price = new Map(catalogue.map((p) => [p.id, p.priceHT]));
  const rows = (search.lines ?? "")
    .split(",")
    .map((part) => part.split(":"))
    .map(([productId, qty]) => ({ productId, quantity: Number(qty) }))
    .filter((r) => price.has(r.productId) && Number.isFinite(r.quantity) && r.quantity > 0)
    .slice(0, 200)
    .map((r) => ({ ...r, unitPriceHT: figures.get(r.productId)?.lastPrice ?? price.get(r.productId)! }));
  if (rows.length === 0) return undefined;
  const supplierId = suppliers.some((s) => s.id === search.supplier) ? search.supplier! : "";
  const lead = Math.max(...rows.map((r) => figures.get(r.productId)?.leadDays ?? 0));
  return {
    supplierId,
    expectedDate: addDays(businessToday(), lead),
    notes: "Started from the reorder suggestions.",
    rows,
  };
}

export default function NewPurchaseOrderPage({ params, searchParams }: PageProps<"/c/[company]/purchase-orders/new">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <NewPurchaseOrder params={params} searchParams={searchParams as Promise<Search>} />
    </Suspense>
  );
}
