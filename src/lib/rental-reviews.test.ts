import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewOpen, reviewUntil, shownName, starsOf, summarize } from "./rental-reviews";

test("names are shown as first name and initial", () => {
  assert.equal(shownName("anthony hasrouny"), "Anthony H.");
  assert.equal(shownName("  Maya  "), "Maya");
  assert.equal(shownName("Jean Paul de la Tour"), "Jean T.");
  assert.equal(shownName(""), "A renter");
});

test("a review is open from the return until 30 days after the last day", () => {
  assert.equal(reviewOpen({ status: "RETURNED", end: "2026-07-01" }, "2026-07-01"), true);
  assert.equal(reviewOpen({ status: "RETURNED", end: "2026-07-01" }, "2026-07-31"), true);
  assert.equal(reviewOpen({ status: "RETURNED", end: "2026-07-01" }, "2026-08-01"), false);
  assert.equal(reviewOpen({ status: "CONFIRMED", end: "2026-07-01" }, "2026-07-02"), false);
  assert.equal(reviewOpen({ status: "CANCELLED", end: "2026-07-01" }, "2026-07-02"), false);
  assert.equal(reviewUntil("2026-07-01"), "2026-07-31");
});

test("summary: average, spread, and part averages only from 3 ratings", () => {
  const none = summarize([]);
  assert.equal(none.count, 0);
  assert.equal(none.average, null);
  assert.deepEqual(none.parts, []);
  const s = summarize([
    { rating: 5, accuracy: 5 },
    { rating: 4, accuracy: 4, team: 5 },
    { rating: 4, accuracy: 4 },
  ]);
  assert.equal(s.count, 3);
  assert.equal(s.average, 4.3);
  assert.deepEqual(s.spread.map((x) => x.count), [1, 2, 0, 0, 0]);
  assert.deepEqual(s.parts, [{ key: "accuracy", label: "As described", average: 4.3 }]);
});

test("stars from a form", () => {
  assert.equal(starsOf("4"), 4);
  assert.equal(starsOf("0"), null);
  assert.equal(starsOf("6"), null);
  assert.equal(starsOf("4.5"), null);
  assert.equal(starsOf(null), null);
});
