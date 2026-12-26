# WOF.EXE analysis notes

Scripts and notes for studying the original DOS executable with [Ghidra](https://ghidra-sre.org/). The player on the main page does not need any of this.

Generated output (decompiled C, string dumps, decoded puzzles) comes from the copyrighted game, so it is not committed. `.gitignore` excludes it.

## Scripts

- `DumpWOF.java`: Ghidra headless script. It writes `strings.txt`, `functions.txt`, `data-file-refs.txt`, `data-instructions.txt`, `all-functions.c`, and `dat-xrefs.txt` to the directory given as its script argument, or to the current directory.

  ```sh
  analyzeHeadless <project-dir> WOF -import WOF.EXE \
    -processor x86:LE:16:Real\ Mode -postScript DumpWOF.java <output-dir>
  ```

- `decode-answers.js`: scans `ANSWERS.DAT` for XOR-encoded text blocks and writes candidate puzzle records as JSON. It only reads the DAT file.

  ```sh
  node decode-answers.js path/to/ANSWERS.DAT answers-candidates.json
  ```

- `unexepack.js`: unpacks the EXEPACK-compressed `WOF.EXE` into a plain MZ file, so disassemblers see the real code and data layout.

  ```sh
  node unexepack.js path/to/WOF.EXE WOF-unpacked.EXE
  ```

## Findings so far

- `WOF.EXE` is an MZ DOS executable compressed with Microsoft EXEPACK; unpack it with `unexepack.js` first, then analyze it as `x86:LE:16:Real Mode`. The `FUN_1000_*` names below come from the packed file. Offsets marked "unpacked" are image offsets in the unpacked file; the data segment is `0x234E`.
- Puzzles are held in 111-byte (`0x6f`) in-memory structures.
- `ANSWERS.DAT` (55,008 bytes) is fully decoded; see `src/answers-dat.js` for the reader and writer. It has a 200-byte header followed by 1,054 records of 52 bytes. Each record is a category letter (A–I, XOR `0x4A`) and four board rows of 12, 13, 13 and 13 bytes, XOR `0x4A`, `0x61`, `0x6B` and `0x65`.
- Header bytes 0–1 are the number of puzzles in use (little-endian). Bytes 2–33 are a 256-bit used-puzzle bitmap; the rest of the header is unused. At startup the game (unpacked `0x1279`) opens `ANSWERS.DAT`, reads the count and bitmap, picks a puzzle, and writes the bitmap back.
- The picker (unpacked `0x4841`) chooses `random(0, count / 4 - 1)`, steps forward to the first clear bit, sets it, and clears the whole bitmap once every bit is used.
- Random numbers come from the C library `rand()` (unpacked `0xC982`): `seed = (seed * 0x0E5D + 3) & 0x7FFF`, seed at `DS:18CA`. `srand()` (unpacked `0xC99E`) is seeded only from a counter that runs while the game waits for keys (`DS:1A24`), and that happens after the first puzzle is chosen. So the first pick always uses the default seed of 1, which sits at offset `0xEEBE` of the packed file. The player puts a random seed there at launch (`src/wof-exe.js`).
- `FUN_1000_556d` is a generic file loader. `FUN_1000_7a98` unpacks puzzle archives (XOR key plus `0x55` run-length encoding).

## Open questions

1. Work out how a bitmap bit maps to puzzle records; there are 1,054 records but only 256 bits.
2. Map the CGA drawing routines and screen states.