import { test } from "node:test";
import assert from "node:assert/strict";
import { freeOn, hourRate, hourSteps, searchBoats, type SearchBoat } from "./rental-search";

const rules = { openFrom: 480, openTo: 1200, week: null, dates: null };
const boat = (o: Partial<SearchBoat> & { name: string }) => ({ kind: "Motor yacht", guests: 6, dayPrice: 500, hourPrice: null, minHours: null, packages: null, taken: [], ...o });
const a = boat({ name: "A", guests: 4, dayPrice: 300, hourPrice: 60 });
const b = boat({ name: "B", guests: 10, dayPrice: 900, packages: [{ hours: 4, price: 200 }] });
const c = boat({ name: "C", kind: "RIB", guests: 8, dayPrice: 400 });

test("the price of an hour is the hour price or the cheapest package per hour (D-101)", () => {
  assert.equal(hourRate(a), 60);
  assert.equal(hourRate(b), 50);
  assert.equal(hourRate(c), null);
});

test("a day is free, partly free (by the hour), booked or closed (D-101)", () => {
  const day = "2026-12-29";
  assert.equal(freeOn(a, day, rules), "all-day");
  assert.equal(freeOn({ ...a, taken: [{ start: day, end: day, startMinute: 600, endMinute: 720 }] }, day, rules), "some-hours");
  assert.equal(freeOn({ ...c, taken: [{ start: day, end: day, startMinute: 600, endMinute: 720 }] }, day, rules), "taken");
  assert.equal(freeOn({ ...a, taken: [{ start: "2026-12-28", end: "2026-12-30", startMinute: null, endMinute: null }] }, day, rules), "taken");
  assert.equal(freeOn(a, day, { ...rules, dates: null, week: Array.from({ length: 7 }, () => ({ open: false, from: 480, to: 1200 })) }), "closed");
});

test("guests, price per hour, kind and day narrow the list; order sorts it (D-101)", () => {
  const all = [a, b, c];
  assert.deepEqual(searchBoats(all, { guests: 8 }, rules).map((x) => x.name), ["B", "C"]);
  assert.deepEqual(searchBoats(all, { maxHour: 55 }, rules).map((x) => x.name), ["B"]);
  assert.deepEqual(searchBoats(all, { kind: "RIB" }, rules).map((x) => x.name), ["C"]);
  assert.deepEqual(searchBoats(all, { order: "price" }, rules).map((x) => x.name), ["A", "C", "B"]);
  assert.deepEqual(searchBoats(all, { order: "guests" }, rules).map((x) => x.name), ["B", "C", "A"]);
  const busy = { ...c, taken: [{ start: "2026-12-29", end: "2026-12-29", startMinute: null, endMinute: null }] };
  assert.deepEqual(searchBoats([a, busy], { day: "2026-12-29" }, rules).map((x) => x.name), ["A"]);
});

test("price steps come from the boats' own prices (D-101)", () => {
  assert.deepEqual(hourSteps([a, b, c]), [50, 60]);
  assert.deepEqual(hourSteps([c]), []);
});
