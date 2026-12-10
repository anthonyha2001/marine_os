import { test } from "node:test";
import assert from "node:assert/strict";
import { ageBucket, ageing, cashForecast, linesForDifference, periodPresets } from "./finance";

const D = (s: string) => new Date(`${s}T00:00:00Z`);

test("ageBucket: due today is not late; 30 / 31 / 90 / 91 days fall in the right bucket", () => {
  const t = "2026-12-10";
  assert.equal(ageBucket(D("2026-12-10"), t), 0);
  assert.equal(ageBucket(D("2026-11-10"), t), 1);
  assert.equal(ageBucket(D("2026-11-09"), t), 2);
  assert.equal(ageBucket(D("2026-09-11"), t), 3);
  assert.equal(ageBucket(D("2026-09-10"), t), 4);
});

test("ageing: one row per party, biggest first, column totals", () => {
  const r = ageing(
    [
      { partyKey: "a", partyName: "A", dueDate: D("2026-12-20"), amount: 100 },
      { partyKey: "a", partyName: "A", dueDate: D("2026-10-01"), amount: 50 },
      { partyKey: "b", partyName: "B", dueDate: D("2026-12-01"), amount: 400 },
      { partyKey: "c", partyName: "C", dueDate: D("2026-12-01"), amount: 0 },
    ],
    "2026-12-10",
  );
  assert.deepEqual(r.rows.map((x) => x.partyKey), ["b", "a"]);
  assert.deepEqual(r.rows[1].buckets, [100, 0, 0, 50, 0]);
  assert.deepEqual(r.totals, [100, 400, 0, 50, 0]);
  assert.equal(r.total, 550);
});

test("cashForecast: weeks from today, running balance, overdue kept apart", () => {
  // 2026-12-10 is a Thursday: week 1 runs to Sunday 13th, week 2 is 14th–20th.
  const f = cashForecast(
    1000,
    [
      { date: D("2026-12-12"), amount: 300, label: "inv", kind: "invoice" },
      { date: D("2026-12-01"), amount: 99, label: "late", kind: "invoice" },
    ],
    [{ date: D("2026-12-15"), amount: 500, label: "bill", kind: "bill" }],
    "2026-12-10",
    2,
  );
  assert.deepEqual(f.weeks.map((w) => [w.start, w.end]), [["2026-12-10", "2026-12-13"], ["2026-12-14", "2026-12-20"]]);
  assert.deepEqual(f.weeks.map((w) => w.closing), [1300, 800]);
  assert.equal(f.overdueIn, 99);
  assert.equal(f.overdueInCount, 1);
});

test("linesForDifference: one line, then a pair, then three; null when nothing fits", () => {
  const L = (id: string, amount: number) => ({ id, amount });
  assert.deepEqual(linesForDifference([L("a", 10), L("b", 25.5)], 25.5), ["b"]);
  assert.deepEqual(linesForDifference([L("a", 10), L("b", -4), L("c", 7)], 6), ["a", "b"]);
  assert.deepEqual(linesForDifference([L("a", 1), L("b", 2), L("c", 4)], 7), ["a", "b", "c"]);
  assert.equal(linesForDifference([L("a", 1), L("b", 2)], 10), null);
  assert.equal(linesForDifference([L("a", 1)], 0), null);
});

test("periodPresets: quarters, including the year boundary", () => {
  const p = Object.fromEntries(periodPresets("2026-12-10").map((x) => [x.key, x]));
  assert.deepEqual([p.quarter.from, p.quarter.to], ["2026-10-01", "2026-12-10"]);
  assert.deepEqual([p.lastQuarter.from, p.lastQuarter.to, p.lastQuarter.label], ["2026-07-01", "2026-09-30", "Q3 2026"]);
  const jan = Object.fromEntries(periodPresets("2027-02-03").map((x) => [x.key, x]));
  assert.deepEqual([jan.lastQuarter.from, jan.lastQuarter.to], ["2026-10-01", "2026-12-31"]);
});
