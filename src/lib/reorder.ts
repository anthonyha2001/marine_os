// Reorder suggestions (after Odoo's replenishment report and the standard reorder-point formula):
//   forecast      = on hand + on order − needed by open job cards
//   reorder point = average daily use × lead time (days) + minimum stock (the safety stock)
// A product is suggested when the forecast is at or below its reorder point. The quantity tops it up
// to the reorder point plus COVER_DAYS of use, so the order lasts a while after it arrives
// (COVER_DAYS is our own choice, not from a reference).

export const USAGE_DAYS = 90;
export const COVER_DAYS = 30;
/** Lead time used when a supplier has no received order to learn from (our own choice). */
export const DEFAULT_LEAD_DAYS = 14;

export type ReorderInput = {
  onHand: number;
  onOrder: number;
  reserved: number;
  /** Pieces used (sold, fitted) in the last USAGE_DAYS days, net of returns. */
  used: number;
  min: number;
  leadDays: number;
};

export type ReorderResult = { daily: number; forecast: number; reorderPoint: number; suggest: number };

export function reorder(i: ReorderInput): ReorderResult {
  const daily = Math.max(0, i.used) / USAGE_DAYS;
  const forecast = i.onHand + i.onOrder - i.reserved;
  const reorderPoint = Math.ceil(daily * i.leadDays) + Math.max(0, i.min);
  // At or below the reorder point, order what is missing; a product exactly at its minimum with no use needs nothing.
  const suggest = forecast <= reorderPoint ? Math.max(0, Math.ceil(reorderPoint + daily * COVER_DAYS - forecast)) : 0;
  return { daily, forecast, reorderPoint, suggest };
}

/**
 * Days from ordering to receiving, per supplier, from purchase orders that were received
 * (order date to the date of the supplier invoice that received them). Average, rounded up.
 */
export function learnedLeadDays(received: { supplierId: string; orderDate: Date; receivedDate: Date }[]) {
  const sums = new Map<string, { days: number; n: number }>();
  for (const r of received) {
    const days = Math.max(0, Math.round((r.receivedDate.getTime() - r.orderDate.getTime()) / 86_400_000));
    const s = sums.get(r.supplierId) ?? { days: 0, n: 0 };
    sums.set(r.supplierId, { days: s.days + days, n: s.n + 1 });
  }
  return new Map([...sums].map(([id, s]) => [id, Math.max(1, Math.ceil(s.days / s.n))]));
}

export type BoughtLine = { productId: string; code: string; name: string; date: Date; unitPriceHT: number; quantity: number };
export type PriceHistory = {
  productId: string;
  code: string;
  name: string;
  lastPrice: number;
  lastDate: Date;
  previousPrice: number | null;
  /** Change from the previous different purchase, in percent (null when bought once or never changed). */
  change: number | null;
  times: number;
  quantity: number;
};

/** Price paid per product from one supplier: last price, the one before, and how it moved (vendor price history). */
export function priceHistory(lines: BoughtLine[]): PriceHistory[] {
  const byProduct = new Map<string, BoughtLine[]>();
  for (const l of lines) byProduct.set(l.productId, [...(byProduct.get(l.productId) ?? []), l]);
  return [...byProduct.values()]
    .map((rows) => {
      const sorted = [...rows].sort((a, b) => b.date.getTime() - a.date.getTime());
      const last = sorted[0];
      const previous = sorted.find((r) => r.date.getTime() < last.date.getTime() && r.unitPriceHT !== last.unitPriceHT) ?? null;
      return {
        productId: last.productId,
        code: last.code,
        name: last.name,
        lastPrice: last.unitPriceHT,
        lastDate: last.date,
        previousPrice: previous?.unitPriceHT ?? null,
        change: previous && previous.unitPriceHT > 0 ? Math.round(((last.unitPriceHT - previous.unitPriceHT) / previous.unitPriceHT) * 1000) / 10 : null,
        times: rows.length,
        quantity: rows.reduce((s, r) => s + r.quantity, 0),
      };
    })
    .sort((a, b) => b.lastDate.getTime() - a.lastDate.getTime() || a.name.localeCompare(b.name));
}
