import { test } from "node:test";
import assert from "node:assert/strict";
import { dailyLevels, isDead, withBalance } from "./stock";

const D = (s: string) => new Date(`${s}T10:00:00Z`);

test("withBalance: running quantity after each movement, newest first", () => {
  const rows = withBalance([
    { quantity: -2, createdAt: D("2026-03-02") },
    { quantity: 10, createdAt: D("2026-03-01") },
    { quantity: -1.5, createdAt: D("2026-03-05") },
  ]);
  assert.deepEqual(rows.map((r) => r.balance), [6.5, 8, 10]);
});

test("dailyLevels: starts from earlier movements and steps on each day", () => {
  const levels = dailyLevels(
    [
      { quantity: 5, createdAt: D("2026-02-20") },
      { quantity: -2, createdAt: D("2026-03-02") },
      { quantity: 4, createdAt: D("2026-03-04") },
    ],
    "2026-03-01",
    "2026-03-04",
  );
  assert.deepEqual(levels.map((l) => l.level), [5, 3, 3, 7]);
});

test("isDead: stock on the shelf with no movement for more than 90 days", () => {
  assert.equal(isDead(3, D("2026-08-01"), "2026-12-10"), true);
  assert.equal(isDead(3, D("2026-11-01"), "2026-12-10"), false);
  assert.equal(isDead(0, D("2026-01-01"), "2026-12-10"), false);
});
