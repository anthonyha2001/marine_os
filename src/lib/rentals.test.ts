import { test } from "node:test";
import assert from "node:assert/strict";
import { checkinWindow, clash, overlaps, rentalDays, rentalTotal, tripIcs } from "./rentals";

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

test("rentals by the hour share a day when the hours don't meet; a full day takes it all", async () => {
  const { timesClash } = await import("./rentals");
  const day = "2026-07-04";
  const h = (a: number, b: number) => ({ start: day, end: day, startMinute: a * 60, endMinute: b * 60 });
  assert.equal(timesClash(h(9, 13), h(13, 17)), false);
  assert.equal(timesClash(h(9, 13), h(12, 14)), true);
  assert.equal(timesClash(h(9, 13), { start: day, end: day }), true);
  assert.equal(timesClash(h(9, 13), { start: "2026-07-03", end: "2026-07-05" }), true);
  assert.equal(timesClash(h(9, 13), { start: "2026-07-05", end: "2026-07-05", startMinute: 540, endMinute: 780 }), false);
});

test("hour prices: a package of that length, else hours × the hour price, never under the minimum", async () => {
  const { hoursPrice, hourChoices } = await import("./rentals");
  const boat = { hourPrice: 90, minHours: 2, packages: [{ hours: 4, price: 300 }, { hours: 8, price: 520 }] };
  assert.equal(hoursPrice(boat, 4), 300);
  assert.equal(hoursPrice(boat, 3), 270);
  assert.equal(hoursPrice(boat, 1), null);
  assert.deepEqual(hourChoices(boat, 6), [2, 3, 4, 5, 6]);
  assert.deepEqual(hourChoices({ packages: [{ hours: 4, price: 300 }, { hours: 8, price: 520 }] }, 12), [4, 8]);
  assert.equal(hoursPrice({ packages: [{ hours: 4, price: 300 }] }, 3), null);
});

test("free start times skip the hours already taken", async () => {
  const { freeStarts } = await import("./rentals");
  const day = "2026-07-04";
  const taken = [{ start: day, end: day, startMinute: 600, endMinute: 720 }]; // 10:00 - 12:00
  assert.deepEqual(freeStarts(day, 120, taken, { from: 480, to: 840 }), [480, 720]); // 08:00, 12:00 in 08:00 - 14:00
  assert.deepEqual(freeStarts(day, 60, [{ start: day, end: day }], { from: 480, to: 840 }), []);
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

test("quote: hours use the package or the hour price, extras per day count once", async () => {
  const { quote } = await import("./rentals");
  const q = quote({
    start: "2026-07-01",
    end: "2026-07-01",
    time: { start: 600, end: 840 },
    boat: { dayPrice: 500, hourPrice: 90, packages: [{ hours: 4, price: 300 }] },
    extras: [
      { name: "Skipper", price: 150, per: "DAY", quantity: 1 },
      { name: "Paddle board", price: 40, per: "BOOKING", quantity: 2 },
      { name: "Not taken", price: 99, per: "BOOKING", quantity: 0 },
    ],
  });
  assert.equal(q.rental, 300);
  assert.equal(q.lines[0].label, "4-hour package, 10:00 - 14:00");
  assert.equal(q.extrasTotal, 230);
  assert.equal(q.total, 530);
  const three = quote({ start: "2026-07-01", end: "2026-07-01", time: { start: 600, end: 780 }, boat: { dayPrice: 500, hourPrice: 90 }, seasons: [{ name: "Summer", from: "07-01", to: "08-31", percent: 10 }] });
  assert.equal(three.rental, 297);
  // no hour price: a full day is charged
  assert.equal(quote({ start: "2026-07-01", end: "2026-07-01", time: { start: 600, end: 840 }, boat: { dayPrice: 500 } }).rental, 500);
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
      { start: "2026-07-05", end: "2026-07-05", startMinute: 540, endMinute: 840, status: "CONFIRMED" },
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

import { closedDayProblem, hoursOn, weekOf } from "./rentals";

test("opening hours: the week, a closed weekday, and a date's own hours", () => {
  const week = weekOf({ openFrom: 480, openTo: 1200 });
  week[0] = { open: false, from: 480, to: 1200 }; // Mondays closed
  week[5] = { open: true, from: 420, to: 1260 }; // Saturdays 07:00-21:00
  const r = { openFrom: 480, openTo: 1200, week, dates: { "2026-12-21": { from: 600, to: 840 } } };
  assert.equal(hoursOn("2026-12-14", r), null); // a Monday
  assert.deepEqual(hoursOn("2026-12-19", r), { from: 420, to: 1260 }); // a Saturday
  assert.deepEqual(hoursOn("2026-12-16", r), { from: 480, to: 1200 }); // a Wednesday
  assert.deepEqual(hoursOn("2026-12-21", r), { from: 600, to: 840 }); // a Monday opened for that date
  assert.match(closedDayProblem("2026-12-14", "2026-12-14", r)!, /closed on 2026-12-14/);
  assert.match(closedDayProblem("2026-12-12", "2026-12-14", r)!, /return/);
  assert.equal(closedDayProblem("2026-12-13", "2026-12-16", r), null); // runs over a closed Monday: fine
});

test("check-in opens three days before the trip and closes after its first day (D-091)", () => {
  assert.equal(checkinWindow("2027-06-10", "2027-06-06"), "early");
  assert.equal(checkinWindow("2027-06-10", "2027-06-07"), "open");
  assert.equal(checkinWindow("2027-06-10", "2027-06-10"), "open");
  assert.equal(checkinWindow("2027-06-10", "2027-06-11"), "closed");
});

test("a trip's calendar file uses Beirut times for an hour rental and whole days otherwise (D-091)", () => {
  const hours = tripIcs({ uid: "a", title: "Boat; trip", start: "2027-06-10", end: "2027-06-10", startMinute: 600, endMinute: 840, url: "https://x/p" });
  assert.match(hours, /DTSTART;TZID=Asia\/Beirut:20270610T100000/);
  assert.match(hours, /DTEND;TZID=Asia\/Beirut:20270610T140000/);
  assert.ok(hours.includes("SUMMARY:Boat\\; trip"), "a semicolon in the title is escaped");
  const days = tripIcs({ uid: "b", title: "Trip", start: "2027-06-10", end: "2027-06-11", startMinute: null, endMinute: null, url: "https://x/p" });
  assert.match(days, /DTSTART;VALUE=DATE:20270610/);
  assert.match(days, /DTEND;VALUE=DATE:20270612/);
});
