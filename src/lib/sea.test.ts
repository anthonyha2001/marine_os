import { test } from "node:test";
import assert from "node:assert/strict";
import { compass, parseCoordinates, roughDay, seaState, skyKind, skyWord, windWord } from "./sea";

test("sea state names follow the WMO scale", () => {
  assert.equal(seaState(0.05), "calm");
  assert.equal(seaState(0.4), "smooth");
  assert.equal(seaState(1.2), "slight");
  assert.equal(seaState(1.74), "moderate");
  assert.equal(seaState(3), "rough");
  assert.equal(seaState(null), null);
});

test("wind names follow Beaufort, in knots", () => {
  assert.equal(windWord(0.5), "calm");
  assert.equal(windWord(8.1), "gentle breeze");
  assert.equal(windWord(14.4), "moderate breeze");
  assert.equal(windWord(19), "fresh breeze");
  assert.equal(windWord(30), "near gale");
});

test("compass points", () => {
  assert.equal(compass(0), "N");
  assert.equal(compass(91), "E");
  assert.equal(compass(273), "W");
  assert.equal(compass(337), "NW");
  assert.equal(compass(359), "N");
  assert.equal(compass(-45), "NW");
});

test("sky words and kinds", () => {
  assert.equal(skyWord(0), "Clear sky");
  assert.equal(skyWord(3), "Cloudy");
  assert.equal(skyWord(80), "Rain");
  assert.equal(skyKind(2), "part");
  assert.equal(skyKind(95), "storm");
});

test("a rough day", () => {
  assert.equal(roughDay({ windMax: 14, gustMax: 22, waveMax: 1.7 }), false);
  assert.equal(roughDay({ windMax: 19, gustMax: 29.5, waveMax: 1.6 }), true);
  assert.equal(roughDay({ windMax: 10, gustMax: 12, waveMax: 2.6 }), true);
});

test("coordinates as Google Maps copies them", () => {
  assert.deepEqual(parseCoordinates("33.8938, 35.5018"), { lat: 33.8938, lng: 35.5018 });
  assert.deepEqual(parseCoordinates(" 33.89 35.50 "), { lat: 33.89, lng: 35.5 });
  assert.equal(parseCoordinates("Beirut marina"), null);
  assert.equal(parseCoordinates("95, 35"), null);
});
