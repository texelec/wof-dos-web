import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FILE_SIZE,
  buildAnswers,
  decodeAnswers,
  fingerprint,
  layoutAnswer,
  packRecords,
} from "../src/answers-dat.js";

test("lays out answers on the four-row board", () => {
  assert.deepEqual(layoutAnswer("hello world"), ["", "HELLO", "WORLD", ""]);
  assert.deepEqual(layoutAnswer("A PIECE OF CAKE"), ["A", "PIECE", "OF", "CAKE"]);
  assert.deepEqual(layoutAnswer("THE QUICK BROWN FOX JUMPS"), ["THE QUICK", "BROWN", "FOX", "JUMPS"]);
  assert.throws(() => layoutAnswer("SUPERCALIFRAGILISTIC"), /longer than 12/);
  assert.throws(() => layoutAnswer("COST $5"), /may only use/);
});

test("builds a game file that decodes back to the pack", () => {
  const records = packRecords([
    { category: "Phrase", answer: "Ready set go" },
    { category: "Person", answer: "Shaquille O'Neal" },
    { category: "Thing", answer: "Smartphone" },
    { category: "Phrase", answer: "READY SET GO" },
  ]);
  const bytes = buildAnswers(records);
  assert.equal(bytes.length, FILE_SIZE);
  assert.equal(bytes[0] | (bytes[1] << 8), 3);
  const decoded = decodeAnswers(bytes);
  assert.deepEqual(
    decoded.slice(0, 3).map((r) => `${r.code}:${r.answer}`).sort(),
    ["B:SHAQUILLE O'NEAL", "C:SMARTPHONE", "E:READY SET GO"],
  );
  assert.deepEqual(decoded[3], decoded[0]);
  assert.deepEqual(buildAnswers(records), bytes);
});

test("fingerprint ignores the header but tracks puzzle changes", () => {
  const bytes = buildAnswers(packRecords([{ category: "Thing", answer: "Smartphone" }]));
  const id = fingerprint(bytes);
  const played = bytes.slice();
  played[5] = 0xff;
  assert.equal(fingerprint(played), id);
  const other = buildAnswers(packRecords([{ category: "Thing", answer: "Tablet" }]));
  assert.notEqual(fingerprint(other), id);
});

test("every puzzle in the updated pack fits the board", () => {
  const pack = JSON.parse(readFileSync(new URL("../data/updated-puzzles.json", import.meta.url)));
  assert.equal(packRecords(pack.puzzles).length, pack.puzzles.length);
});
