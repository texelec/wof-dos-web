import { ALPHABET, VOWELS, createWheel, randomWheelValue, normalizeAnswer, countLetter, letterState, isSolved } from "./game-engine.js";

export class WheelOfFortune {
  constructor(pack, state = {}) {
    this.pack = pack;
    this.wheel = createWheel();
    this.puzzles = pack.puzzles.filter((puzzle) => puzzle.enabled !== false);
    this.round = state.round ?? 1;
    this.puzzleIndex = state.puzzleIndex ?? 0;
    this.players = state.players ?? [
      { name: "PLAYER 1", score: 0, freeSpin: false },
      { name: "PLAYER 2", score: 0, freeSpin: false },
      { name: "PLAYER 3", score: 0, freeSpin: false }
    ];
    this.currentPlayer = state.currentPlayer ?? 0;
    this.guesses = new Set(state.guesses ?? []);
    this.turnMode = "ready";
    this.wheelValue = null;
  }

  get puzzle() {
    return this.puzzles[this.puzzleIndex % this.puzzles.length];
  }

  spin() {
    if (this.turnMode !== "ready") return { ok: false, message: "Choose an action first." };
    this.wheelValue = randomWheelValue(this.wheel);
    if (typeof this.wheelValue === "number") {
      this.turnMode = "letter";
      return { ok: true, message: `$${this.wheelValue}` };
    }
    if (this.wheelValue === "Bankrupt") {
      this.players[this.currentPlayer].score = 0;
      this.nextPlayer();
      this.turnMode = "ready";
      return { ok: true, message: "BANKRUPT" };
    }
    if (this.wheelValue === "LoseTurn") {
      this.nextPlayer();
      this.turnMode = "ready";
      return { ok: true, message: "LOSE A TURN" };
    }
    if (this.wheelValue === "FreeSpin") {
      this.players[this.currentPlayer].freeSpin = true;
      this.turnMode = "letter";
      return { ok: true, message: "FREE SPIN" };
    }
  }

  guess(letter, buyVowel = false) {
    letter = String(letter ?? "").toUpperCase();
    if (!ALPHABET.includes(letter)) return { ok: false, message: "Choose a letter." };
    if (this.guesses.has(letter)) return { ok: false, message: "That letter was used." };
    if (buyVowel) {
      if (this.turnMode === "letter") return { ok: false, message: "Consonant turn in progress." };
      if (!VOWELS.includes(letter)) return { ok: false, message: "Choose a vowel." };
      if (this.players[this.currentPlayer].score < 250) return { ok: false, message: "Vowels cost $250." };
      this.players[this.currentPlayer].score -= 250;
    } else {
      if (this.turnMode !== "letter") return { ok: false, message: "Spin the wheel first." };
      if (VOWELS.includes(letter)) return { ok: false, message: "Buy vowels before guessing." };
    }
    this.guesses.add(letter);
    const count = countLetter(this.puzzle.answer, letter);
    if (count === 0) {
      this.nextPlayer();
      this.turnMode = "ready";
      return { ok: true, count: 0, message: `NO ${letter}'S` };
    }
    if (!buyVowel && typeof this.wheelValue === "number") {
      this.players[this.currentPlayer].score += count * this.wheelValue;
    }
    if (isSolved(this.puzzle.answer, this.guesses)) this.completePuzzle();
    else this.turnMode = "ready";
    return { ok: true, count, message: `${count} ${letter}${count === 1 ? "" : "S"}` };
  }

  solve(answer) {
    if (normalizeAnswer(answer) === normalizeAnswer(this.puzzle.answer)) {
      this.players[this.currentPlayer].score += 1000;
      this.completePuzzle();
      return { ok: true, message: "CORRECT!" };
    }
    this.nextPlayer();
    this.turnMode = "ready";
    return { ok: false, message: "SORRY, THAT IS NOT CORRECT." };
  }

  completePuzzle() {
    this.players[this.currentPlayer].score += 500;
    this.round += 1;
  }

  nextPuzzle() {
    this.puzzleIndex = (this.puzzleIndex + 1) % this.puzzles.length;
    this.guesses = new Set();
    this.wheelValue = null;
    this.turnMode = "ready";
  }

  nextPlayer() {
    this.currentPlayer = (this.currentPlayer + 1) % this.players.length;
  }

  display() {
    return letterState(this.puzzle.answer, this.guesses);
  }

  snapshot() {
    return {
      round: this.round,
      puzzleIndex: this.puzzleIndex,
      players: this.players,
      currentPlayer: this.currentPlayer,
      guesses: [...this.guesses]
    };
  }
}
