export const STORAGE_KEY = "wof-modern-puzzle-pack";

export function normalizeAnswer(answer) {
  return String(answer ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9 &'-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function validatePack(pack) {
  if (!pack || !Array.isArray(pack.puzzles)) {
    throw new Error("Puzzle pack must contain a puzzles array.");
  }
  for (const puzzle of pack.puzzles) {
    if (!puzzle.category?.trim()) throw new Error("Every puzzle needs a category.");
    if (!normalizeAnswer(puzzle.answer)) throw new Error("Every puzzle needs an answer.");
  }
  return true;
}

export function loadPack(fallbackPack) {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return structuredClone(fallbackPack);
  try {
    const pack = JSON.parse(saved);
    validatePack(pack);
    return pack;
  } catch {
    return structuredClone(fallbackPack);
  }
}

export function savePack(pack) {
  validatePack(pack);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(pack, null, 2));
}

export function exportPack(pack) {
  const blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "puzzles.json";
  link.click();
  URL.revokeObjectURL(url);
}
