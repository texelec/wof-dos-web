import "js-dos/dist/js-dos.css";
import "js-dos/dist/js-dos.js";
import "./dos-player.css";
import { DOS_FILES, dosFileEntries } from "./dos-files.js";
import { forgetSavedFiles, loadSavedFiles, saveFiles } from "./saved-files.js";
import { bindTouchKeys } from "./touch-keys.js";
import { readZip } from "./zip-reader.js";

const screen = document.querySelector("#dos");
const status = document.querySelector("#status");
const picker = document.querySelector("#file-picker");
const fileInput = document.querySelector("#dos-files");
const folderInput = document.querySelector("#dos-folder");
const checklist = document.querySelector("#file-checklist");
const clearFiles = document.querySelector("#clear-files");
const touchKeys = document.querySelector("#touch-keys");
const forget = document.querySelector("#forget-files");
const collected = new Map();
let ci;
let dosPlayer;
let paused = false;

const dosboxConf = `[dosbox]
machine=cga

[cpu]
cycles=fixed 3000

[mixer]
rate=44100
blocksize=512
prebuffer=0

[speaker]
pcspeaker=true
pcrate=44100
tandy=off
disney=false

[sblaster]
sbtype=none
oplmode=none

[gus]
gus=false

[midi]
mpu401=none

[autoexec]
mount c .
c:
cd game
WOF.EXE
`;

function start(files) {
  const initFs = dosFileEntries(files);
  screen.hidden = false;
  touchKeys.hidden = false;
  picker.hidden = true;
  const player = window.Dos(screen, {
    pathPrefix: new URL("emulator/", location.href).href,
    dosboxConf,
    initFs,
    backend: "dosbox",
    backendLocked: true,
    imageRendering: "pixelated",
    renderAspect: "4/3",
    renderBackend: "canvas",
    fsChanges: { local: false },
    kiosk: true,
    onEvent(event, arg) {
      if (event === "emu-ready") status.hidden = true;
      if (event === "ci-ready") ci = arg;
    },
  });
  player.setNoCloud(true);
  player.setKiosk(true);
  dosPlayer = player;
}

function showFilePicker(message) {
  screen.hidden = true;
  touchKeys.hidden = true;
  status.hidden = false;
  status.textContent = message;
  picker.hidden = false;
  renderChecklist();
}

function renderChecklist() {
  checklist.replaceChildren(...DOS_FILES.map((name) => {
    const item = document.createElement("li");
    const found = collected.has(name);
    item.className = found ? "found" : "";
    item.textContent = `${found ? "\u2713" : "\u2022"} ${name}`;
    return item;
  }));
  clearFiles.hidden = collected.size === 0;
}

const isDosFile = (name) => DOS_FILES.includes(name.toUpperCase());

async function readPicked(fileList) {
  const found = [];
  for (const file of fileList) {
    if (/\.zip$/i.test(file.name)) {
      found.push(...await readZip(new Uint8Array(await file.arrayBuffer()), isDosFile));
    } else if (isDosFile(file.name)) {
      found.push({ name: file.name, contents: new Uint8Array(await file.arrayBuffer()) });
    }
  }
  return found;
}

async function addPicked(input) {
  const picked = [...input.files];
  input.value = "";
  if (!picked.length) return;
  try {
    const found = await readPicked(picked);
    for (const { name, contents } of found) collected.set(name.toUpperCase(), { name: name.toUpperCase(), contents });
    const missing = DOS_FILES.filter((name) => !collected.has(name));
    if (missing.length) {
      showFilePicker(found.length
        ? `Found ${collected.size} of 7. Still needed: ${missing.join(", ")}.`
        : "None of the chosen files are game files. Still needed: " + missing.join(", ") + ".");
      return;
    }
    const files = [...collected.values()];
    dosFileEntries(files);
    await saveFiles(files).catch((error) => console.warn("Couldn't save the game files on this device:", error));
    navigator.storage?.persist?.();
    status.textContent = "Starting the game...";
    start(files);
    forget.hidden = false;
  } catch (error) {
    showFilePicker(error.message);
  }
}

fileInput.addEventListener("change", () => addPicked(fileInput));
folderInput.addEventListener("change", () => addPicked(folderInput));
clearFiles.addEventListener("click", () => {
  collected.clear();
  showFilePicker("Choose the game files to play. They stay on this device.");
});

forget.addEventListener("click", async () => {
  await forgetSavedFiles();
  location.reload();
});

bindTouchKeys(touchKeys, () => ci);

const muteButton = document.querySelector("#mute-audio");
function setMuted(muted) {
  window.wofAudioMuted = muted;
  localStorage.setItem("wof-muted", muted ? "1" : "0");
  muteButton.setAttribute("aria-pressed", String(muted));
  muteButton.setAttribute("aria-label", muted ? "Unmute sound" : "Mute sound");
  muteButton.textContent = muted ? "\u{1F507}" : "\u{1F50A}";
  const output = window.wofAudioOutput;
  if (output) output.gain.setTargetAtTime(muted ? 0 : 1, output.context.currentTime, 0.01);
}
setMuted(localStorage.getItem("wof-muted") === "1");
muteButton.addEventListener("click", () => setMuted(!window.wofAudioMuted));

const pauseButton = document.querySelector("#pause-game");
function setPaused(value) {
  paused = value;
  dosPlayer?.setPaused(value);
  pauseButton.setAttribute("aria-pressed", String(value));
  pauseButton.setAttribute("aria-label", value ? "Resume game" : "Pause game");
  pauseButton.textContent = value ? "\u25B6" : "\u23F8";
}
pauseButton.addEventListener("click", () => setPaused(!paused));

if (import.meta.env.PROD && "serviceWorker" in navigator && isSecureContext) {
  // Reload once when an updated version takes over, unless a game is already running.
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadController && !ci) location.reload();
  });
  navigator.serviceWorker.register("sw.js").catch((error) => console.warn("Offline mode unavailable:", error));
}

async function localFiles() {
  const response = await fetch("local-dos.json");
  if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return null;
  return Object.entries(await response.json()).map(([name, contents]) => ({
    name,
    contents: Uint8Array.from(atob(contents), (byte) => byte.charCodeAt(0)),
  }));
}

try {
  const local = await localFiles().catch(() => null);
  const saved = local ? null : await loadSavedFiles().catch(() => null);
  if (local) start(local);
  else if (saved) {
    start(saved);
    forget.hidden = false;
  } else {
    showFilePicker("Choose the game files to play. They stay on this device.");
  }
} catch (error) {
  showFilePicker(error.message);
}
