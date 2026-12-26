export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const VOWELS = "AEIOU";

export function normalizeAnswer(value) {
  return String(value ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9 &'-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function countLetter(answer, letter) {
  const normalized = normalizeAnswer(answer);
  return [...normalized].filter((character) => character === letter).length;
}

export function letterState(answer, guesses) {
  const normalized = normalizeAnswer(answer);
  return [...normalized].map((character) => {
    if (!/[A-Z]/.test(character)) return character;
    return guesses.has(character) ? character : "_";
  });
}

export function isSolved(answer, guesses) {
  return [...normalizeAnswer(answer)].every((character) =>
    !/[A-Z]/.test(character) || guesses.has(character)
  );
}

export function createWheel() {
  return [
    500, 900, 700, 350, 800, 650, 300, "Bankrupt", 600, "LoseTurn",
    1000, 500, 750, 400, "FreeSpin", 550, 450, "Bankrupt", 700, 250,
    850, 500
  ];
}

export function randomWheelValue(wheel) {
  return wheel[Math.floor(Math.random() * wheel.length)];
}
