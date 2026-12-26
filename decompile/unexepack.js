// Unpacks a Microsoft EXEPACK-compressed DOS executable into a plain MZ file
// so that disassemblers see the real code layout.
// Usage: node unexepack.js WOF.EXE WOF-unpacked.EXE
import { readFileSync, writeFileSync } from "node:fs";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error("usage: node unexepack.js <packed.exe> <unpacked.exe>");
  process.exit(1);
}

const file = readFileSync(input);
const u16 = (offset) => file.readUInt16LE(offset);
const headerSize = u16(8) * 16;
const fileSize = u16(4) * 512 - (u16(2) ? 512 - u16(2) : 0);
const image = file.subarray(headerSize, fileSize);

const stub = u16(0x16) * 16; // EXEPACK header lives at CS:0
const stubWord = (n) => image.readUInt16LE(stub + n * 2);
const [realIp, realCs, , , realSp, realSs, destParas] = Array.from({ length: 7 }, (_, n) => stubWord(n));
const signatureAt = image.readUInt16LE(stub + 16) === 0x4252 ? 16 : 14;
if (image.readUInt16LE(stub + signatureAt) !== 0x4252) throw new Error("no EXEPACK 'RB' signature");

// Decompression runs backwards from the end of the packed data.
const out = Buffer.alloc(destParas * 16);
image.copy(out, 0, 0, stub);
let src = stub - 1;
let dst = out.length - 1;
while (image[src] === 0xff) src--;
for (;;) {
  const command = image[src--];
  const length = image[src--] * 256 + image[src--];
  if ((command & 0xfe) === 0xb0) {
    const value = image[src--];
    for (let i = 0; i < length; i++) out[dst--] = value;
  } else if ((command & 0xfe) === 0xb2) {
    for (let i = 0; i < length; i++) out[dst--] = image[src--];
  } else {
    throw new Error(`bad command ${command.toString(16)} at ${src + 1}`);
  }
  if (command & 1) break;
}
const imageSize = Math.max(stub, out.length);

// Relocations follow the stub's code: 16 groups of (count, offsets[]) per 0x1000-paragraph segment.
const stubCode = image.subarray(stub, image.length);
const marker = stubCode.indexOf(Buffer.from("Packed file is corrupt"));
if (marker < 0) throw new Error("relocation table not found");
let p = marker + "Packed file is corrupt".length;
const relocs = [];
for (let segment = 0; segment < 16; segment++) {
  const count = stubCode.readUInt16LE(p);
  p += 2;
  for (let i = 0; i < count; i++, p += 2) relocs.push([stubCode.readUInt16LE(p), segment * 0x1000]);
}

const newHeaderSize = Math.ceil((0x1c + relocs.length * 4) / 512) * 512;
const total = newHeaderSize + imageSize;
const result = Buffer.alloc(total);
result.writeUInt16LE(0x5a4d, 0);
result.writeUInt16LE(total % 512, 2);
result.writeUInt16LE(Math.ceil(total / 512), 4);
result.writeUInt16LE(relocs.length, 6);
result.writeUInt16LE(newHeaderSize / 16, 8);
result.writeUInt16LE(u16(0x0a), 0x0a);
result.writeUInt16LE(0xffff, 0x0c);
result.writeUInt16LE(realSs, 0x0e);
result.writeUInt16LE(realSp, 0x10);
result.writeUInt16LE(realIp, 0x14);
result.writeUInt16LE(realCs, 0x16);
result.writeUInt16LE(0x1c, 0x18);
relocs.forEach(([offset, segment], i) => {
  result.writeUInt16LE(offset, 0x1c + i * 4);
  result.writeUInt16LE(segment, 0x1e + i * 4);
});
out.copy(result, newHeaderSize, 0, imageSize);
writeFileSync(output, result);
console.log(`unpacked ${input}: ${imageSize} byte image, ${relocs.length} relocations, entry ${realCs.toString(16)}:${realIp.toString(16)}`);
