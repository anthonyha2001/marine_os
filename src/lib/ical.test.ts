import { test } from "node:test";
import assert from "node:assert/strict";
import { calendar, fold, icalText } from "./ical";

test("text is escaped", () => {
  assert.equal(icalText("A, B; C\\D\nE"), "A\\, B\\; C\\\\D\\nE");
});

test("long lines are folded at 75 octets", () => {
  const line = "DESCRIPTION:" + "x".repeat(200);
  const parts = fold(line).split("\r\n");
  assert.ok(parts.every((p) => new TextEncoder().encode(p).length <= 75));
  assert.equal(parts.map((p, i) => (i ? p.slice(1) : p)).join(""), line);
});

test("days are all-day events, the last day included; hours are timed", () => {
  const ics = calendar("Riva", [
    { uid: "a@x", start: "2026-12-20", end: "2026-12-22", summary: "Booked" },
    { uid: "b@x", start: "2026-12-24", end: "2026-12-24", startMinute: 540, endMinute: 720, summary: "Hours", status: "TENTATIVE" },
  ], "Asia/Beirut", new Date("2026-12-12T10:00:00Z"));
  assert.match(ics, /DTSTART;VALUE=DATE:20261220\r\nDTEND;VALUE=DATE:20261223/);
  assert.match(ics, /DTSTART;TZID=Asia\/Beirut:20261224T090000\r\nDTEND;TZID=Asia\/Beirut:20261224T120000/);
  assert.match(ics, /STATUS:TENTATIVE/);
  assert.match(ics, /DTSTAMP:20261212T100000Z/);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n") && ics.endsWith("END:VCALENDAR\r\n"));
});
