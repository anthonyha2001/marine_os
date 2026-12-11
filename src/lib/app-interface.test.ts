import { test } from "node:test";
import assert from "node:assert/strict";
import { homeInterface, interfaceHome, pageInterface } from "./app-interface";

test("records decide the interface, whatever was opened last (D-098)", () => {
  assert.equal(homeInterface({ boat: true, rent: false }, "rent"), "boat");
  assert.equal(homeInterface({ boat: false, rent: true }, "boat"), "rent");
});

test("with both kinds of records, or none, the last one used; my boat to begin with (D-098)", () => {
  assert.equal(homeInterface({ boat: true, rent: true }, "rent"), "rent");
  assert.equal(homeInterface({ boat: true, rent: true }, undefined), "boat");
  assert.equal(homeInterface({ boat: false, rent: false }, "rent"), "rent");
  assert.equal(homeInterface({ boat: false, rent: false }, "<script>"), "boat");
});

test("every page belongs to one interface, messages and details to both (D-098)", () => {
  for (const p of ["/p/tok/rent", "/p/tok/rentals", "/p/tok/rentals/abc"]) assert.equal(pageInterface(p), "rent");
  for (const p of ["/p/tok", "/p/tok/work/1", "/p/tok/invoices", "/p/tok/boats"]) assert.equal(pageInterface(p), "boat");
  for (const p of ["/p/tok/messages/1", "/p/tok/profile"]) assert.equal(pageInterface(p), null);
});

test("renters with trips open on their trips, others on the boats (D-098)", () => {
  assert.equal(interfaceHome("tok", "rent", true), "/p/tok/rentals");
  assert.equal(interfaceHome("tok", "rent", false), "/p/tok/rent");
  assert.equal(interfaceHome("tok", "boat", true), "/p/tok?app=boat");
});
