import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import type { CompanySlug } from "@/lib/permissions";
import { DATA_TAG } from "@/lib/cache-tag";
import { companyIdFor, getCatalogue, listSuppliers, stockOnHand, tags } from "@/lib/data/inventory";
import { poTag } from "@/lib/data/purchase-orders";
import { isActiveJob, listJobCards } from "@/lib/data/workshop";
import { DEFAULT_LEAD_DAYS, USAGE_DAYS, learnedLeadDays, reorder } from "@/lib/reorder";

// Movements that take stock out for a customer (and their reversals). Counts, transfers and purchases are not use.
const USE_TYPES = ["POS_SALE", "POS_RETURN", "JOB_CARD", "INVOICE", "INVOICE_CANCEL"];

async function loadPurchasingFacts(companyId: string) {
  "use cache";
  cacheTag(DATA_TAG, tags.stock(companyId), tags.purchases(companyId), poTag(companyId));
  cacheLife("hours");
  const since = new Date(Date.now() - USAGE_DAYS * 86_400_000);
  const [used, onOrder, lastBought, received] = await Promise.all([
    prisma.stockMovement.groupBy({
      by: ["productId"],
      where: { companyId, type: { in: USE_TYPES }, createdAt: { gte: since } },
      _sum: { quantity: true },
    }),
    prisma.purchaseOrderLine.groupBy({
      by: ["productId"],
      where: { purchaseOrder: { companyId, status: { in: ["DRAFT", "SENT"] } } },
      _sum: { quantity: true },
    }),
    prisma.purchaseItem.findMany({
      where: { purchase: { companyId } },
      select: { productId: true, unitPriceHT: true, purchase: { select: { supplierId: true, purchaseDate: true } } },
      orderBy: [{ purchase: { purchaseDate: "desc" } }, { purchase: { createdAt: "desc" } }],
    }),
    prisma.purchaseOrder.findMany({
      where: { companyId, status: "RECEIVED", purchaseId: { not: null } },
      select: { supplierId: true, orderDate: true, purchase: { select: { purchaseDate: true } } },
    }),
  ]);
  const last: Record<string, { price: number; supplierId: string; date: Date }> = {};
  for (const i of lastBought) {
    if (last[i.productId]) continue;
    last[i.productId] = { price: Number(i.unitPriceHT), supplierId: i.purchase.supplierId, date: i.purchase.purchaseDate };
  }
  return {
    // Use is stored as negative stock; flip it so pieces used are positive.
    used: Object.fromEntries(used.map((u) => [u.productId, -Number(u._sum.quantity ?? 0)])),
    onOrder: Object.fromEntries(onOrder.map((o) => [o.productId, Number(o._sum.quantity ?? 0)])),
    last,
    lead: Object.fromEntries(
      learnedLeadDays(
        received.filter((r) => r.purchase).map((r) => ({ supplierId: r.supplierId, orderDate: r.orderDate, receivedDate: r.purchase!.purchaseDate })),
      ),
    ),
  };
}

export type ReorderLine = {
  productId: string;
  code: string;
  name: string;
  supplierId: string | null;
  supplierName: string | null;
  onHand: number;
  onOrder: number;
  reserved: number;
  used: number;
  min: number;
  leadDays: number;
  leadLearned: boolean;
  forecast: number;
  reorderPoint: number;
  suggest: number;
  lastPrice: number | null;
};

/** Every stocked, active product with its reorder figures; `suggest` > 0 means it should be ordered. */
export async function reorderLines(slug: CompanySlug): Promise<ReorderLine[]> {
  const companyId = await companyIdFor(slug);
  const [catalogue, stock, jobs, facts, suppliers] = await Promise.all([
    getCatalogue(),
    stockOnHand(slug),
    listJobCards(slug),
    loadPurchasingFacts(companyId),
    listSuppliers(),
  ]);
  const supplierName = new Map(suppliers.map((s) => [s.id, s.name]));
  const reserved: Record<string, number> = {};
  for (const j of jobs) {
    if (!isActiveJob(j.status)) continue;
    for (const l of j.lines) if (l.kind === "PART" && l.productId) reserved[l.productId] = (reserved[l.productId] ?? 0) + l.quantity;
  }
  return catalogue
    .filter((p) => p.type === "PRODUCT" && p.active)
    .map((p) => {
      const last = facts.last[p.id];
      // The product's own supplier first, else whoever we last bought it from.
      const supplierId = p.supplierId ?? last?.supplierId ?? null;
      const learned = supplierId ? facts.lead[supplierId] : undefined;
      const input = {
        onHand: stock[p.id] ?? 0,
        onOrder: facts.onOrder[p.id] ?? 0,
        reserved: reserved[p.id] ?? 0,
        used: facts.used[p.id] ?? 0,
        min: p.minQuantity,
        leadDays: learned ?? DEFAULT_LEAD_DAYS,
      };
      return {
        productId: p.id,
        code: p.code,
        name: p.name,
        supplierId,
        supplierName: supplierId ? (supplierName.get(supplierId) ?? null) : null,
        ...input,
        leadLearned: learned !== undefined,
        ...reorder(input),
        lastPrice: last?.price ?? null,
      };
    });
}

/** Days from order to receipt per supplier id, learned from received purchase orders (absent when none). */
export async function supplierLeadDays(slug: CompanySlug): Promise<Record<string, number>> {
  return (await loadPurchasingFacts(await companyIdFor(slug))).lead;
}

async function loadBoughtFrom(companyId: string, supplierId: string) {
  "use cache";
  cacheTag(DATA_TAG, tags.purchases(companyId));
  cacheLife("hours");
  const items = await prisma.purchaseItem.findMany({
    where: { purchase: { companyId, supplierId } },
    select: { productId: true, quantity: true, unitPriceHT: true, product: { select: { code: true, name: true } }, purchase: { select: { purchaseDate: true } } },
  });
  return items.map((i) => ({
    productId: i.productId,
    code: i.product.code,
    name: i.product.name,
    date: i.purchase.purchaseDate,
    unitPriceHT: Number(i.unitPriceHT),
    quantity: Number(i.quantity),
  }));
}

/** Every line bought from one supplier by this company, for its price history. */
export async function boughtFrom(slug: CompanySlug, supplierId: string) {
  return loadBoughtFrom(await companyIdFor(slug), supplierId);
}
