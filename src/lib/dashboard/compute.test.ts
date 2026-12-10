// Unit tests for the dashboard figures. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, ageing, cashOutlook, daysBetween, daysToGetPaid, groupAgenda, monthToDate, serviceDue, winRate, workshopFloor } from "./compute";

const D = (s: string) => new Date(`${s}T00:00:00Z`);
const today = "2026-12-10";

test("dates: add and count days across months and years", () => {
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
  assert.equal(daysBetween("2026-11-30", "2026-12-10"), 10);
  assert.equal(daysBetween("2026-12-10", "2026-12-01"), -9);
});

test("monthToDate: compares 1–10 Dec with 1–10 Nov, not the whole of November", () => {
  const rows = [
    { d: D("2026-12-02"), v: 100 },
    { d: D("2026-12-10"), v: 50 },
    { d: D("2026-12-11"), v: 999 }, // after today: ignored
    { d: D("2026-11-05"), v: 100 },
    { d: D("2026-11-20"), v: 999 }, // after the 10th of last month: ignored
  ];
  const r = monthToDate(rows, (x) => x.d, (x) => x.v, today);
  assert.deepEqual(r, { now: 150, before: 100, change: 50 });
});

test("monthToDate: 31 March compares with the whole of February", () => {
  const r = monthToDate([{ d: D("2027-02-28"), v: 10 }], (x) => x.d, (x) => x.v, "2027-03-31");
  assert.equal(r.before, 10);
  assert.equal(r.change, -100);
});

test("monthToDate: no change percentage without a base", () => {
  assert.equal(monthToDate([], (x: { d: Date }) => x.d, () => 1, today).change, null);
});

test("daysToGetPaid: owed in days of the last 90 days' sales", () => {
  const inv = [
    { invoiceDate: D("2026-11-01"), totalTTC: 900, balance: 300 },
    { invoiceDate: D("2026-01-01"), totalTTC: 5000, balance: 0 }, // older than 90 days: not in sales
  ];
  assert.equal(daysToGetPaid(inv, today), 30);
  assert.equal(daysToGetPaid([{ invoiceDate: D("2025-01-01"), totalTTC: 10, balance: 10 }], today), null);
});

test("ageing: buckets by days past due; paid invoices ignored", () => {
  const a = ageing(
    [
      { dueDate: D("2026-12-20"), balance: 10 }, // not due
      { dueDate: D("2026-12-10"), balance: 5 }, // due today: not late
      { dueDate: D("2026-11-30"), balance: 20 }, // 10 days
      { dueDate: D("2026-10-01"), balance: 30 }, // 70 days
      { dueDate: D("2026-01-01"), balance: 40 }, // > 90
      { dueDate: D("2026-01-01"), balance: 0 },
    ],
    today,
  );
  assert.deepEqual(
    a.map((b) => b.amount),
    [15, 20, 0, 30, 40],
  );
});

test("cashOutlook: late money lands in week one, later weeks by due date, beyond the horizon dropped", () => {
  const w = cashOutlook(
    {
      invoices: [
        { dueDate: D("2026-10-01"), balance: 100 }, // late → this week
        { dueDate: D("2026-12-18"), balance: 50 }, // day 8 → week 2
        { dueDate: D("2027-06-01"), balance: 999 }, // beyond 8 weeks
      ],
      bills: [{ dueDate: D("2026-12-16"), balance: 70 }], // day 6 → this week
      chequesIn: [{ dueDate: D("2026-12-24"), amount: 25 }], // day 14 → week 3
      chequesOut: [],
    },
    today,
  );
  assert.equal(w.length, 8);
  assert.equal(w[0].label, "This week");
  assert.deepEqual([w[0].in, w[0].out], [100, 70]);
  assert.equal(w[1].in, 50);
  assert.equal(w[2].in, 25);
  assert.equal(w.reduce((t, x) => t + x.in, 0), 175);
});

test("workshopFloor: longest-open first, late flag, cycle time from jobs done in 90 days", () => {
  const f = workshopFloor(
    [
      { id: "a", status: "OPEN", openedAt: D("2026-12-01"), dueDate: D("2026-12-20"), completedAt: null },
      { id: "b", status: "IN_PROGRESS", openedAt: D("2026-11-01"), dueDate: D("2026-11-15"), completedAt: null },
      { id: "c", status: "DONE", openedAt: D("2026-11-01"), dueDate: null, completedAt: D("2026-11-05") },
      { id: "d", status: "DONE", openedAt: D("2026-11-10"), dueDate: null, completedAt: D("2026-11-20") },
      { id: "e", status: "CANCELLED", openedAt: D("2026-01-01"), dueDate: null, completedAt: null },
    ],
    today,
  );
  assert.deepEqual(
    f.open.map((o) => [o.job.id, o.days, o.late]),
    [
      ["b", 39, true],
      ["a", 9, false],
    ],
  );
  assert.equal(f.late, 1);
  assert.equal(f.cycleDays, 7); // (4 + 10) / 2
});

test("serviceDue: boats whose last job is 11+ months old, oldest first; never-serviced boats left out", () => {
  const vessels = [{ id: "v1" }, { id: "v2" }, { id: "v3" }, { id: "v4", active: false }];
  const jobs = [
    { vessel: { id: "v1" }, openedAt: D("2025-11-01"), status: "DONE" },
    { vessel: { id: "v1" }, openedAt: D("2025-12-01"), status: "DONE" }, // last for v1: 12 months ago
    { vessel: { id: "v2" }, openedAt: D("2026-06-01"), status: "DONE" }, // recent
    { vessel: { id: "v4" }, openedAt: D("2024-01-01"), status: "DONE" }, // inactive boat
  ];
  const due = serviceDue(vessels, jobs, today);
  assert.deepEqual(
    due.map((d) => [d.vessel.id, d.lastService]),
    [["v1", "2025-12-01"]],
  );
});

test("winRate: accepted share of offers decided in the last 90 days", () => {
  const offers = [
    { status: "ACCEPTED", offerDate: D("2026-11-01") },
    { status: "REJECTED", offerDate: D("2026-11-02") },
    { status: "ACCEPTED", offerDate: D("2026-11-03") },
    { status: "SENT", offerDate: D("2026-11-04") },
    { status: "ACCEPTED", offerDate: D("2026-01-01") }, // too old
  ];
  assert.deepEqual(winRate(offers, today), { rate: 67, decided: 3 });
  assert.equal(winRate([], today), null);
});

test("groupAgenda: today and tomorrow named, timed items first, past and far items dropped", () => {
  const g = groupAgenda(
    [
      { key: "1", day: "2026-12-11", kind: "job", title: "j", detail: "", href: "#" },
      { key: "2", day: "2026-12-10", kind: "visit", time: "14:00", title: "v2", detail: "", href: "#" },
      { key: "3", day: "2026-12-10", kind: "visit", time: "09:30", title: "v1", detail: "", href: "#" },
      { key: "4", day: "2026-12-10", kind: "bill", title: "b", detail: "", href: "#" },
      { key: "5", day: "2026-12-09", kind: "bill", title: "past", detail: "", href: "#" },
      { key: "6", day: "2026-12-30", kind: "bill", title: "far", detail: "", href: "#" },
    ],
    today,
  );
  assert.deepEqual(
    g.map((x) => [x.label, x.items.map((i) => i.key)]),
    [
      ["Today", ["3", "2", "4"]],
      ["Tomorrow", ["1"]],
    ],
  );
});

test("reminder stage: courtesy before due, then first, second (14 days) and final (30 days)", async () => {
  const { reminderStage } = await import("./compute");
  assert.equal(reminderStage(-3), "upcoming");
  assert.equal(reminderStage(0), "upcoming");
  assert.equal(reminderStage(1), "first");
  assert.equal(reminderStage(13), "first");
  assert.equal(reminderStage(14), "second");
  assert.equal(reminderStage(29), "second");
  assert.equal(reminderStage(30), "final");
  assert.equal(reminderStage(61), "final");
});
