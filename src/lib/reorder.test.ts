import { test } from "node:test";
import assert from "node:assert/strict";
import { learnedLeadDays, priceHistory, reorder } from "./reorder";

test("reorder: below the reorder point tops up to it plus 30 days of use", () => {
  // 90 used in 90 days = 1 a day; 14 days lead + 5 minimum = reorder point 19.
  const r = reorder({ onHand: 10, onOrder: 4, reserved: 2, used: 90, min: 5, leadDays: 14 });
  assert.equal(r.forecast, 12);
  assert.equal(r.reorderPoint, 19);
  assert.equal(r.suggest, 19 + 30 - 12);
});

test("reorder: enough stock, nothing suggested; no use and no minimum, nothing unless short", () => {
  assert.equal(reorder({ onHand: 50, onOrder: 0, reserved: 0, used: 90, min: 5, leadDays: 14 }).suggest, 0);
  assert.equal(reorder({ onHand: 0, onOrder: 0, reserved: 0, used: 0, min: 0, leadDays: 14 }).suggest, 0);
  assert.equal(reorder({ onHand: 0, onOrder: 0, reserved: 2, used: 0, min: 0, leadDays: 14 }).suggest, 2);
  // Covered exactly to the minimum by an open order, no use: nothing more to buy.
  assert.equal(reorder({ onHand: 0, onOrder: 4, reserved: 0, used: 0, min: 4, leadDays: 14 }).suggest, 0);
  // At the reorder point but selling: buy the 30 days of cover.
  assert.equal(reorder({ onHand: 19, onOrder: 0, reserved: 0, used: 90, min: 5, leadDays: 14 }).suggest, 30);
});

test("learnedLeadDays: average days from order to receipt per supplier", () => {
  const D = (s: string) => new Date(`${s}T00:00:00Z`);
  const m = learnedLeadDays([
    { supplierId: "a", orderDate: D("2026-10-01"), receivedDate: D("2026-10-11") },
    { supplierId: "a", orderDate: D("2026-11-01"), receivedDate: D("2026-11-16") },
    { supplierId: "b", orderDate: D("2026-11-01"), receivedDate: D("2026-11-01") },
  ]);
  assert.equal(m.get("a"), 13);
  assert.equal(m.get("b"), 1);
});

test("priceHistory: last price, previous different price and change", () => {
  const D = (s: string) => new Date(`${s}T00:00:00Z`);
  const line = (date: string, price: number, productId = "p") => ({ productId, code: "1", name: productId, date: D(date), unitPriceHT: price, quantity: 2 });
  const [p, q] = priceHistory([line("2026-01-10", 100), line("2026-03-10", 100), line("2026-06-10", 110), line("2026-02-01", 50, "q")]);
  assert.equal(p.lastPrice, 110);
  assert.equal(p.previousPrice, 100);
  assert.equal(p.change, 10);
  assert.equal(p.times, 3);
  assert.equal(p.quantity, 6);
  assert.equal(q.change, null);
});
