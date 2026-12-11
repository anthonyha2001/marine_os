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

test("morning and afternoon of the same day can both be rented, a full day cannot share", async () => {
  const { slotsClash } = await import("./rentals");
  const am = { start: "2026-07-04", end: "2026-07-04", slot: "AM" };
  const pm = { start: "2026-07-04", end: "2026-07-04", slot: "PM" };
  const day = { start: "2026-07-04", end: "2026-07-04", slot: "DAY" };
  assert.equal(slotsClash(am, pm), false);
  assert.equal(slotsClash(am, am), true);
  assert.equal(slotsClash(am, day), true);
  assert.equal(slotsClash(pm, { start: "2026-07-03", end: "2026-07-05" }), true);
});

test("quote: weekend price, season and longer-rental discount", async () => {
  const { quote } = await import("./rentals");
  // 2026-07-03 is a Friday: Fri, Sat, Sun
  const q = quote({
    start: "2026-07-03",
    end: "2026-07-05",
    boat: { dayPrice: 500, weekendPrice: 600 },
    seasons: [{ name: "Summer", from: "07-01", to: "08-31", percent: 20 }],
    discounts: [{ minDays: 3, percent: 10 }, { minDays: 7, percent: 15 }],
  });
  assert.equal(q.days, 3);
  assert.deepEqual(q.lines.map((l) => l.amount), [600, 1440, -204]);
  assert.equal(q.rental, 1836);
  assert.equal(q.total, 1836);
});

test("quote: half day uses the half-day price, extras per day and per booking", async () => {
  const { quote } = await import("./rentals");
  const q = quote({
    start: "2026-07-01",
    end: "2026-07-01",
    slot: "AM",
    boat: { dayPrice: 500, halfDayPrice: 300 },
    extras: [
      { name: "Skipper", price: 150, per: "DAY", quantity: 1 },
      { name: "Paddle board", price: 40, per: "BOOKING", quantity: 2 },
      { name: "Not taken", price: 99, per: "BOOKING", quantity: 0 },
    ],
  });
  assert.equal(q.rental, 300);
  assert.equal(q.lines[0].label, "Half day (morning)");
  assert.equal(q.extrasTotal, 230);
  assert.equal(q.total, 530);
  // no half-day price: a full day is charged
  assert.equal(quote({ start: "2026-07-01", end: "2026-07-01", slot: "AM", boat: { dayPrice: 500 } }).rental, 500);
});

test("seasons can run over the new year", async () => {
  const { seasonOf } = await import("./rentals");
  const s = [{ name: "Holidays", from: "12-20", to: "01-05", percent: 25 }];
  assert.equal(seasonOf("2026-12-31", s)?.name, "Holidays");
  assert.equal(seasonOf("2027-01-03", s)?.name, "Holidays");
  assert.equal(seasonOf("2027-01-10", s), undefined);
});

test("balance: payments, refunds, deposit and payments taken out of the deposit", async () => {
  const { balance } = await import("./rentals");
  const b = balance({
    total: 1000,
    extrasTotal: 100,
    charges: [{ amount: 80 }],
    payments: [
      { kind: "DEPOSIT", method: "CASH", amount: 500 },
      { kind: "PAYMENT", method: "CARD", amount: 1100 },
      { kind: "PAYMENT", method: "DEPOSIT", amount: 80 },
      { kind: "DEPOSIT_BACK", method: "CASH", amount: 420 },
    ],
  });
  assert.deepEqual(b, { due: 1180, paid: 1180, left: 0, depositHeld: 0 });
});

test("late days and utilisation", async () => {
  const { lateDays, utilisation } = await import("./rentals");
  assert.equal(lateDays("2026-07-05", "2026-07-05"), 0);
  assert.equal(lateDays("2026-07-05", "2026-07-07"), 2);
  assert.equal(lateDays("2026-07-05", "2026-07-04"), 0);
  const u = utilisation(
    [
      { start: "2026-07-01", end: "2026-07-03", status: "RETURNED" },
      { start: "2026-07-05", end: "2026-07-05", slot: "AM", status: "CONFIRMED" },
      { start: "2026-07-08", end: "2026-07-09", status: "CANCELLED" },
      { start: "2026-06-29", end: "2026-07-01", status: "RETURNED" },
    ],
    "2026-07-01",
    "2026-07-10",
  );
  assert.equal(u, 0.45);
});

test("rental money format", async () => {
  const { rentalUsd } = await import("./rentals");
  assert.equal(rentalUsd(1250), "$1,250");
  assert.equal(rentalUsd(84.7), "$84.70");
  assert.equal(rentalUsd(-84.7), "−$84.70");
});
