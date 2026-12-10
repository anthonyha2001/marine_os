import { test } from "node:test";
import assert from "node:assert/strict";
import { learnedLeadDays, reorder } from "./reorder";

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
