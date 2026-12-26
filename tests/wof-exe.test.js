import test from "node:test";
import assert from "node:assert/strict";
import { seedWofExe } from "../src/wof-exe.js";

function fakeExe() {
  const bytes = new Uint8Array(0xf0e0);
  bytes.set([0x10, 0x10, 0x10, 0x10, 0x20, 0x00, 0x00, 0x00, 0x01, 0x00, 0x30, 0x31, 0x32, 0x33], 0xeeb6);
  return bytes;
}

test("sets the starting rand() seed without changing the original bytes", () => {
  const original = fakeExe();
  const patched = seedWofExe(original, 0x1234);
  assert.deepEqual([patched[0xeebe], patched[0xeebf]], [0x34, 0x12]);
  assert.deepEqual([original[0xeebe], original[0xeebf]], [0x01, 0x00]);
});

test("leaves an unrecognised WOF.EXE alone", () => {
  const other = fakeExe();
  other[0xeec0] = 0;
  assert.equal(seedWofExe(other, 0x1234), other);
});
