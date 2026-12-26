import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAnswer, validatePack } from "../src/puzzle-store.js";

test("normalizes puzzle answers", () => {
  assert.equal(normalizeAnswer("  new-york  city! "), "NEW-YORK CITY");
});

test("rejects packs without answers", () => {
  assert.throws(() => validatePack({ puzzles: [{ category: "PLACE", answer: "" }] }), /answer/);
});
