// WOF.EXE picks the first puzzle with rand() before it ever calls srand(), so
// every launch starts from the C library's default seed of 1 and walks through
// the puzzles in the same order. Give each launch its own starting seed by
// patching the in-memory copy of the program (the player's file is unchanged).

// Bytes around the initial seed in the EXEPACK-compressed WOF.EXE; the seed is
// the 16-bit word at SEED_OFFSET (DS:18CA once unpacked).
const SEED_OFFSET = 0xeebe;
const CONTEXT = [0x10, 0x10, 0x10, 0x10, 0x20, 0x00, 0x00, 0x00, 0x01, 0x00, 0x30, 0x31, 0x32, 0x33];
const CONTEXT_START = SEED_OFFSET - 8;

export function randomSeed() {
  return (crypto.getRandomValues(new Uint16Array(1))[0] & 0x7fff) || 1;
}

// Returns a patched copy, or the original bytes if this is not the known WOF.EXE.
export function seedWofExe(bytes, seed = randomSeed()) {
  if (!CONTEXT.every((value, i) => bytes[CONTEXT_START + i] === value)) return bytes;
  const patched = bytes.slice();
  patched[SEED_OFFSET] = seed & 0xff;
  patched[SEED_OFFSET + 1] = (seed >> 8) & 0x7f;
  return patched;
}
