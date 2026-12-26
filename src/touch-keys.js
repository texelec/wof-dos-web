// js-dos key codes (GLFW numbering); letters use their ASCII codes.
const KEY = { enter: 257, backspace: 259, up: 265, down: 264, f1: 290, f3: 292, f5: 294 };

// Each tap is held down, then released, one at a time and in order. The game
// polls the keyboard about once per 55 ms timer tick, so shorter presses (and
// a second tap of the same key before its release) can be missed.
export const HOLD_MS = 80;
export const GAP_MS = 50;

export function createKeyQueue(getCi, wait = (ms) => new Promise((r) => setTimeout(r, ms))) {
  const queue = [];
  let running = false;

  async function run() {
    running = true;
    while (queue.length) {
      const code = queue.shift();
      const ci = getCi();
      if (!ci) continue;
      ci.sendKeyEvent(code, true);
      await wait(HOLD_MS);
      ci.sendKeyEvent(code, false);
      await wait(GAP_MS);
    }
    running = false;
  }

  return (code) => {
    queue.push(code);
    if (!running) run();
  };
}

export function bindTouchKeys(container, getCi) {
  // Each letter row starts with its letters as text; turn them into buttons.
  for (const row of container.querySelectorAll(".key-row.letters")) {
    const text = row.firstChild;
    const buttons = [...text.textContent.trim()].map((letter) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.key = letter;
      button.textContent = letter;
      return button;
    });
    text.replaceWith(...buttons);
  }

  const tap = createKeyQueue(getCi);
  for (const button of container.querySelectorAll("[data-key]")) {
    const key = button.dataset.key;
    const code = KEY[key] ?? key.charCodeAt(0);
    // Act on touch-down: a click is cancelled if the finger slides slightly.
    button.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      tap(code);
      button.classList.add("down");
      setTimeout(() => button.classList.remove("down"), 120);
    });
    // Keyboard activation of a focused button (detail 0); pointer clicks are handled above.
    button.addEventListener("click", (event) => {
      if (event.detail === 0) tap(code);
    });
  }
}
