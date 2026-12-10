// Stock figures computed from movements (after Odoo's Moves History and Stock Valuation reports):
// running balance per movement, the stock level over time, and dead stock.

/** Days without any movement after which stock on the shelf counts as dead (Finale, NetSuite: 90 is the common choice). */
export const DEAD_DAYS = 90;

export type Move = { quantity: number; createdAt: Date };

/** Movements newest first, each with the quantity on hand right after it. */
export function withBalance<T extends Move>(moves: T[]): (T & { balance: number })[] {
  const asc = [...moves].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  let level = 0;
  const out = asc.map((m) => {
    level = Math.round((level + m.quantity) * 1000) / 1000;
    return { ...m, balance: level };
  });
  return out.reverse();
}

/**
 * Stock level at the end of each day from `fromIso` to `toIso` (inclusive), for a step chart.
 * Movements before the window set the starting level.
 */
export function dailyLevels(moves: Move[], fromIso: string, toIso: string): { day: string; level: number }[] {
  const byDay = new Map<string, number>();
  let start = 0;
  for (const m of moves) {
    const day = m.createdAt.toISOString().slice(0, 10);
    if (day < fromIso) start += m.quantity;
    else if (day <= toIso) byDay.set(day, (byDay.get(day) ?? 0) + m.quantity);
  }
  const out: { day: string; level: number }[] = [];
  let level = start;
  for (let t = Date.parse(`${fromIso}T00:00:00Z`); t <= Date.parse(`${toIso}T00:00:00Z`); t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10);
    level += byDay.get(day) ?? 0;
    out.push({ day, level: Math.round(level * 1000) / 1000 });
  }
  return out;
}

/** On the shelf and not moved for DEAD_DAYS days (any movement: sold, used, bought, counted, transferred). */
export function isDead(onHand: number, lastMoveAt: Date | null, todayIso: string, days = DEAD_DAYS) {
  if (onHand <= 0 || !lastMoveAt) return false;
  return Date.parse(`${todayIso}T00:00:00Z`) - lastMoveAt.getTime() > days * 86_400_000;
}
