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
- `ANSWERS.DAT` (55,008 bytes) is not plain text. After a 192-byte header, it splits into 48-byte records of four 12-byte blocks, each XOR-encoded.
- `FUN_1000_556d` is a generic file loader. `FUN_1000_7a98` unpacks puzzle archives (XOR key plus `0x55` run-length encoding).

## Open questions

1. Find the routine that reads `ANSWERS.DAT` directly (separate from the `.FY`/`.FYI` archive loaders).
2. Decode puzzle records exactly and check them against what the game shows.
3. Map category IDs to category names.
4. Map the CGA drawing routines and screen states.