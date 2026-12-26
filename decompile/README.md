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

## Findings so far

- `WOF.EXE` is an MZ DOS executable; analyze it as `x86:LE:16:Real Mode`.
- Puzzles are held in 111-byte (`0x6f`) in-memory structures.
- `ANSWERS.DAT` (55,008 bytes) is fully decoded; see `src/answers-dat.js` for the reader and writer. It has a 200-byte header followed by 1,054 records of 52 bytes. Each record is a category letter (A–I, XOR `0x4A`) and four board rows of 12, 13, 13 and 13 bytes, XOR `0x4A`, `0x61`, `0x6B` and `0x65`.
- Header bytes 0–1 are the number of puzzles in use (little-endian). The rest of the header is where the game records which puzzles have been used; it rewrites the header when a round starts.
- `FUN_1000_556d` is a generic file loader. `FUN_1000_7a98` unpacks puzzle archives (XOR key plus `0x55` run-length encoding).

## Open questions

1. Work out exactly how the header records used puzzles. It is not one bit per record.
2. Map the CGA drawing routines and screen states.