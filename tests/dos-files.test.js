import test from "node:test";
import assert from "node:assert/strict";
import { DOS_FILES, dosFileEntries } from "../src/dos-files.js";

function gameFiles() {
  return DOS_FILES.map((name) => ({
    name: name.toLowerCase(),
    contents: name === "WOF.EXE" ? Uint8Array.of(0x4d, 0x5a) : Uint8Array.of(1),
  }));
}

test("mounts the original files with DOS names and preserves their bytes", () => {
  const files = gameFiles();
  const entries = dosFileEntries([...files.toReversed(), { name: "notes.txt" }]);
  assert.deepEqual(entries, files.map(({ name, contents }) => ({
    path: `game/${name.toUpperCase()}`,
    contents,
  })));
});

test("reports missing and empty original files", () => {
  const files = gameFiles().filter(({ name }) => name !== "answers.dat");
  files.find(({ name }) => name === "girl.dat").contents = new Uint8Array();
  assert.throws(() => dosFileEntries(files), /Missing or empty files: ANSWERS\.DAT, GIRL\.DAT/);
});

test("rejects duplicate names and a non-DOS executable", () => {
  const files = gameFiles();
  assert.throws(() => dosFileEntries([...files, { name: "WOF.EXE" }]), /more than one WOF\.EXE/);
  files[0].contents = Uint8Array.of(0x4d, 0);
  assert.throws(() => dosFileEntries(files), /not a DOS MZ executable/);
});
