import updatedPack from "../data/updated-puzzles.json";
import { HEADER_SIZE, buildAnswers, fingerprint, packRecords } from "./answers-dat.js";

// To add a set, add a JSON pack in data/ (same format as updated-puzzles.json)
// and list it here. "original" uses the ANSWERS.DAT from the player's own files.
export const PUZZLE_SETS = [
  { id: "original", label: "Original 1989" },
  { id: "updated", label: "Updated", pack: updatedPack },
];

const SET_KEY = "wof-puzzle-set";
const progressKey = (id) => `wof-progress-${id}`;

export function currentSet() {
  const saved = localStorage.getItem(SET_KEY);
  return PUZZLE_SETS.find((set) => set.id === saved) ?? PUZZLE_SETS[0];
}

export function nextSet() {
  const index = PUZZLE_SETS.indexOf(currentSet());
  const set = PUZZLE_SETS[(index + 1) % PUZZLE_SETS.length];
  localStorage.setItem(SET_KEY, set.id);
  return set;
}

const toBase64 = (bytes) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

// The game keeps track of the puzzles it has used in the ANSWERS.DAT header and
// writes it back as you play. The browser copy of the file is thrown away when
// the page closes, so save the header and put it back on the next launch.
export function prepareAnswers(set, originalAnswers) {
  const bytes = set.pack ? buildAnswers(packRecords(set.pack.puzzles)) : originalAnswers.slice();
  const id = fingerprint(bytes);
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey(set.id)) ?? "null");
    if (saved?.id === id) bytes.set(fromBase64(saved.header).subarray(0, HEADER_SIZE));
  } catch {
    // Ignore damaged progress and start from the file's own header.
  }
  // js-dos transfers `bytes` to its worker, which empties it, so keep the size now.
  const size = bytes.length;
  let last = "";
  const saveProgress = (fileBytes) => {
    if (fileBytes?.length !== size) return;
    const header = toBase64(fileBytes.subarray(0, HEADER_SIZE));
    if (header === last) return;
    last = header;
    localStorage.setItem(progressKey(set.id), JSON.stringify({ id, header }));
  };
  return { bytes, saveProgress };
}