import { test } from "node:test";
import assert from "node:assert/strict";
import { byDay, recordHref } from "./activity";

test("recordHref: link for records with a page, none for deleted or page-less ones", () => {
  assert.equal(recordHref("xpert-marine", "Invoice", "abc"), "/c/xpert-marine/invoices/abc");
  assert.equal(recordHref("xpert-marine", "PosSale", "s1"), "/c/xpert-marine/pos/sales/s1");
  assert.equal(recordHref("xpert-marine", "Invoice", "abc", "DELETE"), null);
  assert.equal(recordHref("xpert-marine", "ExchangeRate", "r1"), null);
  assert.equal(recordHref("xpert-marine", "Invoice", null), null);
});

test("byDay: groups by Beirut day, keeps order", () => {
  const rows = [
    { id: 1, createdAt: new Date("2026-12-10T21:30:00Z") }, // 23:30 Beirut, 10 Dec
    { id: 2, createdAt: new Date("2026-12-10T08:00:00Z") },
    { id: 3, createdAt: new Date("2026-12-09T22:30:00Z") }, // 00:30 Beirut, 10 Dec
    { id: 4, createdAt: new Date("2026-12-09T20:00:00Z") }, // 22:00 Beirut, 9 Dec
  ];
  const days = byDay(rows);
  assert.deepEqual(days.map((d) => [d.day, d.rows.map((r) => r.id)]), [["2026-12-10", [1, 2, 3]], ["2026-12-09", [4]]]);
});
