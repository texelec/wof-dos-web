import test from "node:test";
import assert from "node:assert/strict";
import { normalizeAnswer, countLetter, letterState, isSolved } from "../src/game-engine.js";

test("normalizes answers", () => {
  assert.equal(normalizeAnswer("  pan american-highway! "), "PAN AMERICAN-HIGHWAY");
});

test("counts puzzle letters", () => {
  assert.equal(countLetter("PAN AMERICAN HIGHWAY", "A"), 4);
});

test("builds board state", () => {
  assert.deepEqual(letterState("A P", new Set(["A"])), ["A", " ", "_"]);
  assert.equal(isSolved("A P", new Set(["A", "P"])), true);
});
