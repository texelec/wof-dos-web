// ANSWERS.DAT layout (reverse engineered from the 1989 CGA release):
//   200-byte header: 16-bit puzzle count, then the game's record of which
//   puzzles have been used (the game rewrites it as you play).
//   1054 records of 52 bytes: category letter, then four board rows of
//   12, 13, 13 and 13 characters. Each field is XORed with its own key.

export const HEADER_SIZE = 200;
export const RECORD_SIZE = 52;
export const RECORD_COUNT = 1054;
export const FILE_SIZE = HEADER_SIZE + RECORD_SIZE * RECORD_COUNT;

const ROW_WIDTHS = [12, 13, 13, 13];
const ROW_LIMITS = [11, 12, 12, 12];
const ROW_KEYS = [0x4a, 0x61, 0x6b, 0x65];
const CATEGORY_KEY = 0x4a;

export const CATEGORIES = Object.freeze({
  A: "Place",
  B: "Person",
  C: "Thing",
  D: "Fictional Character",
  E: "Phrase",
  F: "Things",
  G: "Title",
  H: "People",
  I: "Same Name",
});

const VALID_TEXT = /^[A-Z '.-]+$/;

export function normalizeAnswer(text) {
  return String(text ?? "")
    .toUpperCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function categoryCode(category) {
  const value = String(category ?? "").trim();
  if (CATEGORIES[value.toUpperCase()] && value.length === 1) return value.toUpperCase();
  const match = Object.entries(CATEGORIES).find(([, name]) => name.toLowerCase() === value.toLowerCase());
  if (!match) throw new Error(`Unknown category "${category}". Use one of: ${Object.values(CATEGORIES).join(", ")}.`);
  return match[0];
}

function fits(lines) {
  const first = lines.length >= 3 ? 0 : 1;
  return lines.length <= 4 && lines.every((line, i) => line.length <= ROW_LIMITS[first + i]);
}

// Lay out an answer the way the original file does: one word per row where
// possible, joining the shortest neighbouring rows until it fits the board.
export function layoutAnswer(text) {
  const answer = normalizeAnswer(text);
  if (!answer) throw new Error("Empty answer.");
  if (!VALID_TEXT.test(answer)) throw new Error(`"${answer}" may only use letters, spaces, ' . and -.`);
  let lines = answer.split(" ");
  if (lines.some((word) => word.length > 12)) throw new Error(`"${answer}" has a word longer than 12 letters.`);
  while (!fits(lines)) {
    let best = -1;
    for (let i = 0; i < lines.length - 1; i++) {
      const joined = lines[i].length + 1 + lines[i + 1].length;
      if (joined > 12) continue;
      if (best < 0 || joined < lines[best].length + 1 + lines[best + 1].length) best = i;
    }
    if (best < 0) throw new Error(`"${answer}" does not fit on the puzzle board.`);
    lines.splice(best, 2, `${lines[best]} ${lines[best + 1]}`);
  }
  const rows = ["", "", "", ""];
  const first = lines.length >= 3 ? 0 : 1;
  lines.forEach((line, i) => (rows[first + i] = line));
  return rows;
}

export function decodeRecord(bytes, index) {
  const offset = HEADER_SIZE + index * RECORD_SIZE;
  const code = String.fromCharCode(bytes[offset] ^ CATEGORY_KEY);
  const rows = [];
  let position = offset + 1;
  for (let row = 0; row < 4; row++) {
    let text = "";
    for (let i = 0; i < ROW_WIDTHS[row]; i++) text += String.fromCharCode(bytes[position++] ^ ROW_KEYS[row]);
    rows.push(text.trim());
  }
  return { code, category: CATEGORIES[code], rows, answer: rows.filter(Boolean).join(" ") };
}

export function decodeAnswers(bytes) {
  if (bytes.length !== FILE_SIZE) throw new Error(`ANSWERS.DAT should be ${FILE_SIZE} bytes, not ${bytes.length}.`);
  return Array.from({ length: RECORD_COUNT }, (_, index) => decodeRecord(bytes, index));
}

function writeRecord(bytes, index, { code, rows }) {
  const offset = HEADER_SIZE + index * RECORD_SIZE;
  bytes[offset] = code.charCodeAt(0) ^ CATEGORY_KEY;
  let position = offset + 1;
  rows.forEach((text, row) => {
    const width = ROW_WIDTHS[row];
    const left = Math.floor(((row === 0 ? ROW_LIMITS[0] : width) - text.length) / 2);
    const padded = " ".repeat(left) + text + " ".repeat(width - left - text.length);
    for (let i = 0; i < width; i++) bytes[position++] = padded.charCodeAt(i) ^ ROW_KEYS[row];
  });
}

export function packRecords(puzzles) {
  if (!Array.isArray(puzzles) || !puzzles.length) throw new Error("A puzzle pack needs at least one puzzle.");
  return puzzles.map((puzzle) => {
    const code = categoryCode(puzzle.category);
    const rows = Array.isArray(puzzle.rows) && puzzle.rows.length === 4
      ? puzzle.rows.map(normalizeAnswer)
      : layoutAnswer(puzzle.answer);
    rows.forEach((row, i) => {
      if (row.length > ROW_LIMITS[i] || (row && !VALID_TEXT.test(row))) throw new Error(`Row ${i + 1} of "${puzzle.answer}" is invalid.`);
    });
    return { code, category: CATEGORIES[code], rows, answer: rows.filter(Boolean).join(" ") };
  });
}

export function encodeAnswers(records, header = new Uint8Array(HEADER_SIZE)) {
  if (records.length !== RECORD_COUNT) throw new Error(`ANSWERS.DAT needs exactly ${RECORD_COUNT} records.`);
  const bytes = new Uint8Array(FILE_SIZE);
  bytes.set(header.subarray(0, HEADER_SIZE));
  records.forEach((record, index) => writeRecord(bytes, index, record));
  return bytes;
}

function seededRandom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function fingerprint(bytes, start = HEADER_SIZE) {
  let hash = 0x811c9dc5;
  for (let i = start; i < bytes.length; i++) hash = Math.imul(hash ^ bytes[i], 0x01000193);
  return (hash >>> 0).toString(16).padStart(8, "0");
}

// Builds a full-size ANSWERS.DAT from a puzzle pack. Puzzles are mixed in a
// fixed order (so the game's saved progress stays valid between launches) and
// the header count tells the game how many records are real.
export function buildAnswers(records) {
  const unique = [...new Map(records.map((record) => [`${record.code}:${record.answer}`, record])).values()];
  if (unique.length > RECORD_COUNT) throw new Error(`A puzzle pack can hold at most ${RECORD_COUNT} puzzles.`);
  const order = [...unique];
  const random = seededRandom(order.length);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const header = new Uint8Array(HEADER_SIZE);
  header[0] = order.length & 0xff;
  header[1] = order.length >> 8;
  return encodeAnswers(Array.from({ length: RECORD_COUNT }, (_, i) => order[i % order.length]), header);
}