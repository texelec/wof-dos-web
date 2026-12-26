import test from "node:test";
import assert from "node:assert/strict";
import { createKeyQueue } from "../src/touch-keys.js";

test("rapid taps, including a repeated letter, are each pressed and released in order", async () => {
  const events = [];
  const ci = { sendKeyEvent: (code, pressed) => events.push([code, pressed]) };
  const waits = [];
  const tap = createKeyQueue(() => ci, (ms) => { waits.push(ms); return Promise.resolve(); });

  for (const letter of "BOOK") tap(letter.charCodeAt(0));
  await new Promise((r) => setTimeout(r, 0));

  const B = 66, O = 79, K = 75;
  assert.deepEqual(events, [
    [B, true], [B, false], [O, true], [O, false], [O, true], [O, false], [K, true], [K, false],
  ]);
  assert.ok(waits.every((ms) => ms >= 50));
});
