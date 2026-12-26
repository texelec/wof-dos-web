// Minimal ZIP reader: returns the entries `wanted(name)` accepts. Supports
// stored and deflated entries; uses sizes from the central directory so
// archives written with data descriptors also work.
const MAX_ENTRY_SIZE = 4 * 1024 * 1024;

async function inflateRaw(data) {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function readZip(bytes, wanted = () => true) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 0xffff); --i) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error("This file is not a ZIP archive.");

  const count = view.getUint16(end + 10, true);
  let offset = view.getUint32(end + 16, true);
  const entries = [];
  for (let i = 0; i < count; ++i) {
    if (view.getUint32(offset, true) !== 0x02014b50) throw new Error("The ZIP archive is damaged.");
    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const size = view.getUint32(offset + 24, true);
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localOffset = view.getUint32(offset + 42, true);
    const path = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
    offset += 46 + nameLength + extraLength + commentLength;

    const name = path.split(/[\\/]/).pop();
    if (!name || !wanted(name) || size > MAX_ENTRY_SIZE) continue;
    if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error("The ZIP archive is damaged.");
    const dataStart = localOffset + 30 + view.getUint16(localOffset + 26, true) + view.getUint16(localOffset + 28, true);
    const data = bytes.subarray(dataStart, dataStart + compressedSize);
    let contents;
    if (method === 0) contents = data.slice();
    else if (method === 8) contents = await inflateRaw(data);
    else throw new Error(`${name} uses an unsupported ZIP compression method.`);
    if (contents.length !== size) throw new Error(`${name} in the ZIP archive is damaged.`);
    entries.push({ name, contents });
  }
  return entries;
}
