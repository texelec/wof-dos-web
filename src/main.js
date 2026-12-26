import "./styles.css";
import { WheelOfFortune } from "./game.js";
import { ALPHABET, VOWELS, normalizeAnswer } from "./game-engine.js";
import fallback from "../data/puzzles.json";

const STORAGE_KEY = "wof-puzzle-pack-v1";
let pack = loadPack();
let game = new WheelOfFortune(pack);
let message = "SPIN THE WHEEL";

function loadPack() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed.puzzles)) return parsed;
    }
  } catch {}
  return structuredClone(fallback);
}

function savePack() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(pack, null, 2));
}

function render() {
  const puzzle = game.puzzle;
  document.querySelector("#app").innerHTML = `
    <main class="cabinet">
      <header class="topbar">
        <div class="logo"><span>WHEEL</span><b>OF</b><span>FORTUNE</span></header>
        <button id="editorButton" class="small-button">PUZZLE EDITOR</button>
      </header>

      <section class="round-label">ROUND ${game.round}</section>
      <section class="board">
        <div class="board-header">
          <span>CATEGORY</span>
          <strong>${escapeHtml(puzzle.category)}</strong>
        </div>
        <div class="answer" aria-label="${escapeHtml(puzzle.answer)}">
          ${game.display().map((character) =>
            /[A-Z]/.test(character) ? `<span class="tile revealed">${character}</span>` :
            character === "_" ? `<span class="tile hidden"></span>` :
            `<span class="tile space"></span>`
          ).join("")}
        </div>
      </section>

      <section class="players">
        ${game.players.map((player, index) => `
          <article class="${index === game.currentPlayer ? "active" : ""}">
            <span>${escapeHtml(player.name)}</span>
            <strong>$${player.score.toLocaleString()}</strong>
            ${player.freeSpin ? `<small>FREE SPIN</small>` : ""}
          </article>
        `).join("")}
      </section>

      <section class="lower">
        <div class="wheel" id="wheel">
          <div class="wheel-pointer"></div>
          <div class="wheel-face">${typeof game.wheelValue === "number" ? `$${game.wheelValue}` : "SPIN"}</div>
        </div>
        <div class="console">
          <div class="message">${escapeHtml(message)}</div>
          <div class="actions">
            <button id="spin" class="action primary">SPIN</button>
            <button id="buy" class="action">BUY VOWEL</button>
            <button id="solve" class="action">SOLVE</button>
            <button id="next" class="action">NEXT PUZZLE</button>
          </div>
          <div class="letters">
            ${ALPHABET.split("").map((letter) => `
              <button class="letter ${game.guesses.has(letter) ? "used" : ""}" data-letter="${letter}"
                ${game.guesses.has(letter) ? "disabled" : ""}>${letter}</button>
            `).join("")}
          </div>
        </div>
      </section>
    </main>

    <aside id="editor" class="editor" aria-hidden="true">
      <div class="editor-head"><h2>PUZZLE EDITOR</h2><button id="closeEditor" class="small-button">CLOSE</button></div>
      <div class="editor-list">
        ${pack.puzzles.map((item, index) => `
          <article class="puzzle-row">
            <input data-index="${index}" data-field="category" value="${escapeHtml(item.category)}" aria-label="Category">
            <input data-index="${index}" data-field="answer" value="${escapeHtml(item.answer)}" aria-label="Answer">
            <label><input type="checkbox" data-index="${index}" data-field="enabled" ${item.enabled !== false ? "checked" : ""}> ON</label>
            <button data-delete="${index}" class="delete">DELETE</button>
          </article>
        `).join("")}
      </div>
      <div class="editor-actions">
        <button id="addPuzzle" class="action primary">ADD PUZZLE</button>
        <button id="importPuzzle" class="action">IMPORT JSON</button>
        <button id="exportPuzzle" class="action">EXPORT JSON</button>
        <input id="puzzleFile" type="file" accept="application/json" hidden>
      </div>
    </aside>
  `;
  bind();
}

function bind() {
  document.querySelector("#spin").onclick = () => {
    const result = game.spin();
    message = result.message;
    render();
  };
  document.querySelector("#buy").onclick = () => {
    const vowel = prompt("ENTER A VOWEL:");
    if (vowel === null) return;
    const letter = normalizeAnswer(vowel).slice(0, 1);
    if (!VOWELS.includes(letter)) {
      message = "A VOWEL COSTS $250.";
      render();
      return;
    }
    applyGuess(letter, true);
  };
  document.querySelector("#solve").onclick = () => {
    const answer = prompt("ENTER YOUR SOLUTION:");
    if (answer === null) return;
    const result = game.solve(answer);
    message = result.message;
    if (result.ok) setTimeout(() => {
      game.nextPuzzle();
      message = "SPIN THE WHEEL";
      render();
    }, 650);
    render();
  };
  document.querySelector("#next").onclick = () => {
    game.nextPuzzle();
    message = "SPIN THE WHEEL";
    render();
  };
  document.querySelectorAll("[data-letter]").forEach((button) => {
    button.onclick = () => applyGuess(button.dataset.letter, false);
  });
  document.querySelector("#editorButton").onclick = () => openEditor(true);
  document.querySelector("#closeEditor").onclick = () => openEditor(false);
  bindEditor();
}

function applyGuess(letter, buyVowel) {
  const result = game.guess(letter, buyVowel);
  message = result.message;
  render();
}

function openEditor(open) {
  const editor = document.querySelector("#editor");
  editor.classList.toggle("open", open);
  editor.setAttribute("aria-hidden", String(!open));
}

function bindEditor() {
  document.querySelectorAll(".puzzle-row [data-field]").forEach((input) => {
    input.onchange = () => {
      const index = Number(input.dataset.index);
      const field = input.dataset.field;
      pack.puzzles[index][field] = field === "enabled"
        ? input.checked
        : field === "answer" ? normalizeAnswer(input.value) : input.value.trim().toUpperCase();
      savePack();
      game = new WheelOfFortune(pack, game.snapshot());
      game.nextPuzzle();
      render();
    };
  });
  document.querySelectorAll("[data-delete]").forEach((button) => {
    button.onclick = () => {
      pack.puzzles.splice(Number(button.dataset.delete), 1);
      savePack();
      game = new WheelOfFortune(pack);
      render();
    };
  });
  document.querySelector("#addPuzzle").onclick = () => {
    pack.puzzles.push({ id: crypto.randomUUID(), category: "PLACE", answer: "NEW PUZZLE", enabled: true });
    savePack();
    game = new WheelOfFortune(pack);
    render();
  };
  document.querySelector("#exportPuzzle").onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(pack, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "puzzles.json";
    link.click();
    URL.revokeObjectURL(url);
  };
  document.querySelector("#importPuzzle").onclick = () => document.querySelector("#puzzleFile").click();
  document.querySelector("#puzzleFile").onchange = async (event) => {
    const imported = JSON.parse(await event.target.files[0].text());
    if (!Array.isArray(imported.puzzles)) throw new Error("Invalid puzzle pack");
    pack = imported;
    savePack();
    game = new WheelOfFortune(pack);
    render();
  };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
}

render();
