// Unit tests for the command-bar helpers. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { answer, evaluate } from "./calc";
import { rank, score } from "./fuzzy";
import { objectFromPath } from "./registry";

const today = new Date(2026, 11, 10); // 10 Dec 2026, local time like the browser
const ask = (q: string, lbpPerUsd: number | null = 89500) => answer(q, { lbpPerUsd, today });

test("evaluate: precedence, brackets, unary minus, k and m", () => {
  assert.equal(evaluate("2+3*4"), 14);
  assert.equal(evaluate("(2+3)*4"), 20);
  assert.equal(evaluate("-5+2"), -3);
  assert.equal(evaluate("2^3^2"), 512);
  assert.equal(evaluate("1.5k"), 1500);
  assert.equal(evaluate("2m/4"), 500000);
  assert.equal(evaluate("1,200 + 300"), 1500);
});

test("evaluate: rejects what is not a whole expression", () => {
  assert.equal(evaluate("2+"), null);
  assert.equal(evaluate("(2+3"), null);
  assert.equal(evaluate("abc"), null);
  assert.equal(evaluate(""), null);
});

test("answer: VAT added and taken out at 11%", () => {
  assert.equal(ask("vat 1000")?.copy, "1110.00");
  assert.equal(ask("1000 + vat")?.copy, "1110.00");
  assert.equal(ask("1110 incl vat")?.copy, "1000.00");
});

test("answer: USD and LBP use the stored rate, and say so when there is none", () => {
  assert.equal(ask("100 usd")?.copy, "8950000");
  assert.equal(ask("8,950,000 lbp")?.copy, "100.00");
  assert.equal(ask("$100 to lbp")?.value, "8,950,000 LBP");
  assert.equal(ask("100 usd", null)?.value, "No rate set");
  assert.equal(ask("100 usd", null)?.copy, "");
});

test("answer: dates", () => {
  assert.ok(ask("today + 30 days")?.value.includes("2027"), "30 days after 10 Dec 2026 is in January 2027");
  assert.match(ask("days until 2026-12-25")?.value ?? "", /15/);
});

test("answer: a bare number is a search, not a sum", () => {
  assert.equal(ask("1042"), null);
  assert.equal(ask("XM-INV-2026-0003"), null);
  assert.equal(ask("12*3")?.copy, "36");
});

test("score: exact > prefix > word start > initials > nothing", () => {
  const exact = score("invoices", "Invoices");
  const prefix = score("inv", "Invoices");
  const word = score("orders", "Purchase orders");
  const initials = score("po", "Purchase orders");
  assert.ok(exact > prefix && prefix > word && word > initials && initials > 0);
  assert.equal(score("zzz", "Invoices"), 0);
  assert.equal(score("", "Anything"), 1);
});

test("score: accents and keywords", () => {
  assert.ok(score("creme", "Crème") > 0);
  assert.ok(score("boat", "Vessels", ["boats", "yachts"]) > 0);
});

test("rank: best first, stable on ties, boost breaks ties", () => {
  const items = ["Customer statements", "Customers", "Credit notes"];
  assert.deepEqual(rank("cust", items, (t) => ({ title: t })), ["Customers", "Customer statements"]);
  const tied = ["Offers", "Orders"];
  assert.deepEqual(rank("o", tied, (t) => ({ title: t })), ["Offers", "Orders"]);
  assert.deepEqual(rank("o", tied, (t) => ({ title: t }), (t) => (t === "Orders" ? 5 : 0)), ["Orders", "Offers"]);
});

test("objectFromPath: record pages are recognised, list and new pages are not", () => {
  assert.deepEqual(objectFromPath("/c/xpert-marine/invoices/abc"), { type: "Invoice", id: "abc" });
  assert.deepEqual(objectFromPath("/c/eliche-radice/customers/c1?tab=offers"), { type: "Customer", id: "c1" });
  assert.deepEqual(objectFromPath("workshop/j9"), { type: "JobCard", id: "j9" });
  assert.equal(objectFromPath("/c/xpert-marine/customers/messages"), null);
  assert.equal(objectFromPath("/c/xpert-marine/offers/new"), null);
  assert.equal(objectFromPath("/c/xpert-marine/inventory/counts"), null);
  assert.equal(objectFromPath("/c/xpert-marine/purchase-orders/reorder"), null);
  assert.equal(objectFromPath("/c/xpert-marine/payroll/summary"), null);
  assert.equal(objectFromPath("/c/xpert-marine/invoices"), null);
});
