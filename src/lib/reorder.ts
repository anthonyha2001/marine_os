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
