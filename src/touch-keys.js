// js-dos key codes (GLFW numbering).
const KEY = { enter: 257, backspace: 259, esc: 256, space: 32, up: 265, down: 264, f1: 290, f3: 292, f5: 294 };

function charToKey(ch) {
  if (/^[A-Z0-9]$/.test(ch)) return ch.charCodeAt(0);
  return { " ": KEY.space, "-": 45, ".": 46, ",": 44, "'": 39 }[ch];
}

export function bindTouchKeys(container, getCi) {
  const press = (code) => getCi()?.simulateKeyPress(code);
  const typer = container.querySelector("#soft-keyboard");
  const sentinel = " ";

  for (const button of container.querySelectorAll("[data-key]")) {
    button.addEventListener("click", () => press(KEY[button.dataset.key]));
  }

  container.querySelector("#type-letters").addEventListener("click", () => {
    typer.value = sentinel;
    typer.focus();
  });

  const typeText = (text) => {
    for (const ch of text.toUpperCase()) {
      const code = charToKey(ch);
      if (code !== undefined) press(code);
    }
  };

  // The field keeps a one-space sentinel so a backspace always has something to delete.
  typer.addEventListener("input", (event) => {
    if (event.isComposing) return;
    const value = typer.value;
    if (value.length < sentinel.length) press(KEY.backspace);
    else typeText(value.slice(sentinel.length));
    typer.value = sentinel;
  });
  typer.addEventListener("compositionend", (event) => {
    typeText(event.data ?? "");
    typer.value = sentinel;
  });
  typer.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      press(KEY.enter);
    }
  });
}
