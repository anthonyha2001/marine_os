import { test } from "node:test";
import assert from "node:assert/strict";
import { monthlySummary, serviceLength, totalOf } from "./payroll-summary";

const D = (s: string) => new Date(`${s}T00:00:00Z`);
const line = (employeeId: string, gross: number, net: number, extra: Partial<{ nssfEmployee: number; incomeTax: number; advance: number; nssfEmployer: number }> = {}) => ({
  employeeId, gross, net, nssfEmployee: 0, incomeTax: 0, advance: 0, nssfEmployer: 0, ...extra,
});

test("monthlySummary: drafts left out, weekly runs grouped by month, approved counted as unpaid", () => {
  const rows = monthlySummary([
    { status: "PAID", periodStart: D("2026-11-01"), lines: [line("a", 1000, 900, { nssfEmployee: 30, incomeTax: 20, advance: 50, nssfEmployer: 225 })] },
    { status: "PAID", periodStart: D("2026-11-02"), lines: [line("b", 200, 200)] },
    { status: "APPROVED", periodStart: D("2026-11-09"), lines: [line("b", 200, 190)] },
    { status: "DRAFT", periodStart: D("2026-12-01"), lines: [line("a", 1000, 900)] },
  ]);
  assert.equal(rows.length, 1);
  const n = rows[0];
  assert.equal(n.month, "2026-11");
  assert.equal(n.runs, 3);
  assert.equal(n.people, 2);
  assert.equal(n.gross, 1400);
  assert.equal(n.net, 1290);
  assert.equal(n.cost, 1625);
  assert.equal(n.unpaid, 190);
});

test("monthlySummary: newest month first; totalOf adds the months", () => {
  const rows = monthlySummary([
    { status: "PAID", periodStart: D("2026-10-01"), lines: [line("a", 100.1, 90.05)] },
    { status: "PAID", periodStart: D("2026-11-01"), lines: [line("a", 100.2, 90.1)] },
  ]);
  assert.deepEqual(rows.map((r) => r.month), ["2026-11", "2026-10"]);
  assert.equal(totalOf(rows).gross, 200.3);
  assert.equal(totalOf(rows).net, 180.15);
});

test("serviceLength: counts whole months up to the day", () => {
  assert.equal(serviceLength(D("2023-10-15"), "2026-12-10"), "3 years 1 month");
  assert.equal(serviceLength(D("2026-12-01"), "2026-12-10"), "Less than a month");
  assert.equal(serviceLength(D("2025-12-10"), "2026-12-10"), "1 year");
  assert.equal(serviceLength(D("2027-01-01"), "2026-12-10"), "Not started yet");
});
