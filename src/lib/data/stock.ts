import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import type { CompanySlug } from "@/lib/permissions";
import { DATA_TAG } from "@/lib/cache-tag";
import { averageCosts } from "@/lib/costing";
import { companyIdFor, tags } from "@/lib/data/inventory";
import { salesTags } from "@/lib/data/sales";

async function loadStockFacts(companyId: string) {
  "use cache";
  cacheTag(DATA_TAG, tags.stock(companyId), tags.purchases(companyId));
  cacheLife("hours");
  const [last, costs] = await Promise.all([
    prisma.stockMovement.groupBy({ by: ["productId"], where: { companyId }, _max: { createdAt: true } }),
    averageCosts(companyId),
  ]);
  return {
    lastMove: Object.fromEntries(last.map((l) => [l.productId, l._max.createdAt])) as Record<string, Date | null>,
    avgCost: Object.fromEntries(costs) as Record<string, number>,
  };
}

/** Per product: when stock last moved, and the average purchase cost (what stock is valued at). */
export async function stockFacts(slug: CompanySlug) {
  return loadStockFacts(await companyIdFor(slug));
}

export const MOVE_LABEL: Record<string, string> = {
  PURCHASE: "Bought",
  POS_SALE: "Sold at the counter",
  POS_RETURN: "Counter return",
  JOB_CARD: "Used on a job",
  INVOICE: "Invoiced",
  INVOICE_CANCEL: "Invoice cancelled",
  COUNT: "Stock count",
  TRANSFER_OUT: "Sent to the other company",
  TRANSFER_IN: "Received from the other company",
};

async function loadMovements(companyId: string, productId: string) {
  "use cache";
  cacheTag(DATA_TAG, tags.stock(companyId));
  cacheLife("hours");
  const rows = await prisma.stockMovement.findMany({
    where: { companyId, productId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      type: true,
      quantity: true,
      createdAt: true,
      purchase: { select: { id: true, invoiceNumber: true } },
      posSale: { select: { id: true, number: true } },
      posRefund: { select: { number: true, saleId: true } },
      jobCard: { select: { id: true, number: true } },
      invoice: { select: { id: true, number: true } },
      stockCount: { select: { id: true, number: true } },
      transfer: { select: { number: true } },
    },
  });
  return rows.map((m) => {
    // The document behind each movement, with the page it opens (relative to the company).
    const doc = m.purchase
      ? { label: m.purchase.invoiceNumber, path: `purchases/${m.purchase.id}` }
      : m.posSale
        ? { label: m.posSale.number, path: `pos/sales/${m.posSale.id}` }
        : m.posRefund
          ? { label: m.posRefund.number, path: `pos/sales/${m.posRefund.saleId}` }
          : m.jobCard
            ? { label: m.jobCard.number, path: `workshop/${m.jobCard.id}` }
            : m.invoice
              ? { label: m.invoice.number, path: `invoices/${m.invoice.id}` }
              : m.stockCount
                ? { label: m.stockCount.number, path: `inventory/counts/${m.stockCount.id}` }
                : m.transfer
                  ? { label: m.transfer.number, path: "inventory/transfers" }
                  : null;
    return { id: m.id, type: m.type, quantity: Number(m.quantity), createdAt: m.createdAt, doc };
  });
}

/** Every stock movement of one product in this company, oldest first. */
export async function productMovements(slug: CompanySlug, productId: string) {
  return loadMovements(await companyIdFor(slug), productId);
}

async function loadServiceSales(companyId: string, sinceIso: string) {
  "use cache";
  cacheTag(DATA_TAG, salesTags.invoices(companyId));
  cacheLife("hours");
  // Invoice lines only: job card lines reach the customer through their invoice, so counting both would double.
  const rows = await prisma.invoiceLine.groupBy({
    by: ["productId"],
    where: { productId: { not: null }, invoice: { companyId, status: { not: "CANCELLED" }, invoiceDate: { gte: new Date(`${sinceIso}T00:00:00Z`) } } },
    _sum: { quantity: true, lineTotal: true },
    _count: { _all: true },
  });
  return Object.fromEntries(rows.map((r) => [r.productId!, { times: r._count._all, quantity: Number(r._sum.quantity ?? 0), revenue: Number(r._sum.lineTotal ?? 0) }]));
}

/** What each item was invoiced for since a day (times, quantity, revenue excl. VAT), this company only. */
export async function itemSales(slug: CompanySlug, sinceIso: string) {
  return loadServiceSales(await companyIdFor(slug), sinceIso);
}
