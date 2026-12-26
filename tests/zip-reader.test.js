import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync, crc32 } from "node:zlib";
import { readZip } from "../src/zip-reader.js";

function makeZip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { path, contents, deflate } of files) {
    const name = Buffer.from(path);
    const data = deflate ? deflateRawSync(contents) : Buffer.from(contents);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(deflate ? 8 : 0, 8);
    header.writeUInt32LE(crc32(contents), 14);
    header.writeUInt32LE(data.length, 18);
    header.writeUInt32LE(contents.length, 22);
    header.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(deflate ? 8 : 0, 10);
    central.writeUInt32LE(crc32(contents), 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(contents.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(header, name, data);
    centrals.push(central, name);
    offset += header.length + name.length + data.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...locals, directory, end]));
}

test("extracts wanted stored and deflated entries from subfolders", async () => {
  const exe = Buffer.concat([Buffer.from("MZ"), Buffer.alloc(5000, 7)]);
  const dat = Buffer.from("ANSWERS ".repeat(400));
  const zip = makeZip([
    { path: "wof/WOF.EXE", contents: exe, deflate: true },
    { path: "wof/answers.dat", contents: dat, deflate: false },
    { path: "wof\\CHAMPS.DAT", contents: dat, deflate: true },
    { path: "wof/README.TXT", contents: Buffer.from("skip me"), deflate: true },
  ]);
  const entries = await readZip(zip, (name) => name.toUpperCase() !== "README.TXT");
  assert.deepEqual(entries.map((entry) => entry.name), ["WOF.EXE", "answers.dat", "CHAMPS.DAT"]);
  assert.deepEqual(Buffer.from(entries[0].contents), exe);
  assert.deepEqual(Buffer.from(entries[1].contents), dat);
});

test("rejects files that are not ZIP archives", async () => {
  await assert.rejects(readZip(new Uint8Array(100)), /not a ZIP/);
});
