import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Every server action can be called directly by anyone who can reach the app, so each one must check
// who is calling before it reads or writes anything (D-074). This test reads the action files and
// fails when an exported action doesn't start with a known check, or when a per-file helper used as
// a check doesn't itself call one of the auth functions.

const DIR = join(process.cwd(), "src/lib/actions");
// Staff checks (lib/auth) and the portal / website ones.
const AUTH = /\b(requireModule|requireCompany|requireUser|requireAdmin|requireCapability|requirePos)\s*\(/;
// Per-file helpers that wrap an auth call, and the token checks of the customer portal.
const HELPERS = ["ctx", "start", "binItem", "requirePos", "portalCustomer", "offerForCustomer", "myTrip"]; // myTrip: the customer app (D-091), calls portalCustomer first
// Deliberately public: signing in and out, and the forms on the public website (they check a token,
// the company and a spam field instead).
const PUBLIC = new Set(["auth.ts:login", "auth.ts:logout", "website.ts:sendWebsiteMessage", "website.ts:bookFromWebsite", "website-account.ts:askForMyLink", "website-account.ts:createMyAccount", "rentals.ts:requestRental", "customer-app.ts:signInCustomer", "customer-app.ts:signOutCustomer"]);

const files = readdirSync(DIR).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
const source = Object.fromEntries(files.map((f) => [f, readFileSync(join(DIR, f), "utf8")]));

/** The text of a function from its declaration to the next top-level declaration. */
function bodyOf(src: string, start: number) {
  const next = src.slice(start + 1).search(/\n(export )?(async )?function |\nconst \w+ = /);
  return src.slice(start, next < 0 ? undefined : start + 1 + next);
}

test("every exported server action checks the caller first", () => {
  const missing: string[] = [];
  let count = 0;
  for (const f of files) {
    const src = source[f];
    if (!/^["']use server["']/m.test(src)) continue;
    for (const m of src.matchAll(/export async function (\w+)\s*\(/g)) {
      count++;
      const id = `${f}:${m[1]}`;
      if (PUBLIC.has(id)) continue;
      // The check must come before the first database call.
      const body = bodyOf(src, m.index!);
      const firstDb = body.search(/\bprisma\.|\$transaction|\btx\./);
      const head = firstDb < 0 ? body : body.slice(0, firstDb);
      const ok = AUTH.test(head) || HELPERS.some((h) => new RegExp(`\\b${h}\\s*\\(`).test(head));
      if (!ok) missing.push(id);
    }
  }
  assert.ok(count > 100, `expected the action files to be found, saw ${count} actions`);
  assert.deepEqual(missing, [], `actions without a caller check before the database: ${missing.join(", ")}`);
});

test("the per-file check helpers call an auth function", () => {
  for (const f of files) {
    const src = source[f];
    for (const h of ["ctx", "start", "binItem"]) {
      const at = src.search(new RegExp(`\\n(async )?function ${h}\\s*\\(`));
      if (at < 0) continue;
      assert.match(bodyOf(src, at + 1), AUTH, `${f}: helper ${h}() must call requireModule / requireCompany / requireUser`);
    }
  }
});
