import { test } from "node:test";
import assert from "node:assert/strict";
import { ownerChecklist, type CheckSite } from "./website-checklist";

const empty: CheckSite = { phone: null, whatsapp: null, email: null, address: null, openingHours: [], heroImageId: null, usesPages: true, pages: [], services: [], gallery: [], listings: [] };

test("an empty site has everything left to do (D-094)", () => {
  const list = ownerChecklist(empty);
  assert.ok(list.length >= 14);
  assert.ok(list.every((i) => !i.done));
});

test("a trust block counts only when it is shown and has a filled row (D-094)", () => {
  const block = (hidden: boolean, items: unknown[]) => ({ ...empty, pages: [{ published: true, slug: "about", blocks: [{ type: "team", hidden, data: { items } }] }] });
  const team = (s: CheckSite) => ownerChecklist(s).find((i) => i.key === "team")!.done;
  assert.equal(team(block(false, [])), false);
  assert.equal(team(block(false, [{ name: "  " }])), false);
  assert.equal(team(block(true, [{ name: "Rami" }])), false);
  assert.equal(team(block(false, [{ name: "Rami" }])), true);
});

test("suggested services do not count as the owner's own; sites without pages skip the block checks (D-094)", () => {
  const svc = { published: true, isDefault: true, details: null, steps: [], faq: [], imageId: null };
  assert.equal(ownerChecklist({ ...empty, services: [svc] }).find((i) => i.key === "services")!.done, false);
  assert.equal(ownerChecklist({ ...empty, services: [{ ...svc, isDefault: false }] }).find((i) => i.key === "services")!.done, true);
  assert.equal(ownerChecklist({ ...empty, usesPages: false }).some((i) => i.key === "team"), false);
});
