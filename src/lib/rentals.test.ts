import { test } from "node:test";
import assert from "node:assert/strict";
import { clash, overlaps, rentalDays, rentalTotal } from "./rentals";

test("rental days count the first and last day", () => {
  assert.equal(rentalDays("2026-07-01", "2026-07-01"), 1);
  assert.equal(rentalDays("2026-07-01", "2026-07-03"), 3);
  assert.equal(rentalDays("2026-07-30", "2026-08-02"), 4);
  assert.equal(rentalDays("2026-07-03", "2026-07-01"), 0);
  assert.equal(rentalDays("bad", "2026-07-01"), 0);
});

test("rental total is days times the day price, to the cent", () => {
  assert.equal(rentalTotal(3, 450), 1350);
  assert.equal(rentalTotal(2, 99.995), 199.99);
});

test("ranges that share a day overlap, touching ranges on separate days do not", () => {
  assert.equal(overlaps({ start: "2026-07-01", end: "2026-07-03" }, { start: "2026-07-03", end: "2026-07-05" }), true);
  assert.equal(overlaps({ start: "2026-07-01", end: "2026-07-03" }, { start: "2026-07-04", end: "2026-07-05" }), false);
  assert.equal(overlaps({ start: "2026-07-02", end: "2026-07-02" }, { start: "2026-07-01", end: "2026-07-05" }), true);
});

test("only confirmed and out bookings block the boat", () => {
  const list = [
    { start: "2026-07-01", end: "2026-07-03", status: "REQUESTED" },
    { start: "2026-07-01", end: "2026-07-03", status: "CANCELLED" },
    { start: "2026-07-10", end: "2026-07-12", status: "CONFIRMED" },
    { start: "2026-07-20", end: "2026-07-21", status: "OUT" },
  ];
  assert.equal(clash({ start: "2026-07-02", end: "2026-07-02" }, list), undefined);
  assert.equal(clash({ start: "2026-07-12", end: "2026-07-14" }, list)?.status, "CONFIRMED");
  assert.equal(clash({ start: "2026-07-19", end: "2026-07-20" }, list)?.status, "OUT");
});
