import { test } from "node:test";
import assert from "node:assert/strict";
import { LBP_NOTES, USD_NOTES, countTotal, topSellers } from "./pos";

test("topSellers: most pieces sold since the date, net of refunds", () => {
  const D = (s: string) => new Date(`${s}T00:00:00Z`);
  const sales = [
    { saleDate: D("2026-09-01"), lines: [{ productId: "old", quantity: 50, refunded: 0 }] },
    { saleDate: D("2026-12-01"), lines: [{ productId: "a", quantity: 3, refunded: 0 }, { productId: "b", quantity: 5, refunded: 4 }] },
    { saleDate: D("2026-12-05"), lines: [{ productId: "b", quantity: 1, refunded: 0 }, { productId: "c", quantity: 2, refunded: 2 }] },
  ];
  assert.deepEqual(topSellers(sales, "2026-11-01"), ["a", "b"]);
  assert.deepEqual(topSellers(sales, "2026-11-01", 1), ["a"]);
});

test("countTotal: notes times pieces plus loose amount", () => {
  assert.equal(countTotal(USD_NOTES, [1, 0, 2, 0, 1, 3], 0.75), 148.75);
  assert.equal(countTotal(LBP_NOTES, [2, 1]), 250000);
  assert.equal(countTotal(USD_NOTES, [-1, 1.7]), 50);
});
