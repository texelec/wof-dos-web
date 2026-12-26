// js-dos key codes (GLFW numbering); letters use their ASCII codes.
const KEY = { enter: 257, backspace: 259, up: 265, down: 264, f1: 290, f3: 292, f5: 294 };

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

  for (const button of container.querySelectorAll("[data-key]")) {
    const key = button.dataset.key;
    const code = KEY[key] ?? key.charCodeAt(0);
    button.addEventListener("click", () => getCi()?.simulateKeyPress(code));
  }
}