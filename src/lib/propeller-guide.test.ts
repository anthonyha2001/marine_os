import { test } from "node:test";
import assert from "node:assert/strict";
import { pitchAdvice } from "./propeller-guide";

test("inside the engine maker's range nothing changes (D-097)", () => {
  assert.deepEqual(pitchAdvice(5000, 6000, 5500), { kind: "ok" });
  assert.deepEqual(pitchAdvice(5000, 6000, 5000), { kind: "ok" });
});

test("too few revolutions: less pitch, 150 to 200 RPM per inch (D-097)", () => {
  assert.deepEqual(pitchAdvice(5000, 6000, 4600), { kind: "lower", from: 2, to: 3, gap: 400 });
  assert.deepEqual(pitchAdvice(5000, 6000, 4950), { kind: "lower", from: 1, to: 1, gap: 50 });
});

test("too many revolutions: more pitch (D-097)", () => {
  assert.deepEqual(pitchAdvice(5000, 6000, 6300), { kind: "raise", from: 2, to: 2, gap: 300 });
});

test("bad input is refused, never guessed (D-097)", () => {
  assert.equal(pitchAdvice(6000, 5000, 5500).kind, "invalid");
  assert.equal(pitchAdvice(0, 5000, 5500).kind, "invalid");
  assert.equal(pitchAdvice(5000, 60000, 5500).kind, "invalid");
});
