import { test } from "node:test";
import assert from "node:assert/strict";
import { faqText, parseFaq, parseSteps, serviceSlug, stepsText } from "./website-services";

test("a service's address comes from its title (D-092)", () => {
  assert.equal(serviceSlug("Propeller Repair & Balancing"), "propeller-repair-and-balancing");
  assert.equal(serviceSlug("  Hélices — réparation "), "helices-reparation");
  assert.equal(serviceSlug("!!!"), "service");
});

test("steps are one per line, title before the colon (D-092)", () => {
  const s = parseSteps("Inspection: we look at every blade\n\nRepair\n  Balancing: on our machine ");
  assert.deepEqual(s, [
    { title: "Inspection", text: "we look at every blade" },
    { title: "Repair", text: "" },
    { title: "Balancing", text: "on our machine" },
  ]);
  assert.deepEqual(parseSteps(stepsText(s)), s);
});

test("questions are blocks: the first line asks, the rest answers; a question without an answer is left out (D-092)", () => {
  const f = parseFaq("How long?\nUsually a week.\n\nDo you collect?\nYes, in Jounieh.\nCall first.\n\nAlone?");
  assert.deepEqual(f, [
    { q: "How long?", a: "Usually a week." },
    { q: "Do you collect?", a: "Yes, in Jounieh.\nCall first." },
  ]);
  assert.deepEqual(parseFaq(faqText(f)), f);
});
