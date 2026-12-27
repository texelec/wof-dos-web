import "js-dos/dist/js-dos.css";
import "js-dos/dist/js-dos.js";
import "./dos-player.css";
import { DOS_FILES, dosFileEntries } from "./dos-files.js";
import { forgetSavedFiles, loadSavedFiles, saveFiles } from "./saved-files.js";
import { currentSet, nextSet, prepareAnswers } from "./puzzle-sets.js";
import { bindTouchKeys } from "./touch-keys.js";
import { seedWofExe } from "./wof-exe.js";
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
const launchPanel = document.querySelector("#launch");
const puzzleSetButton = document.querySelector("#puzzle-set");
const playButton = document.querySelector("#play-game");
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

let pendingFiles;

function showPuzzleSet() {
  puzzleSetButton.textContent = `Puzzles: ${currentSet().label}`;
}

// Shows the puzzle set choice; the game starts when Play is pressed.
function launch(files) {
  dosFileEntries(files);
  pendingFiles = files;
  picker.hidden = true;
  status.hidden = true;
  showPuzzleSet();
  launchPanel.hidden = false;
}

puzzleSetButton.addEventListener("click", () => {
  nextSet();
  showPuzzleSet();
});

playButton.addEventListener("click", () => {
  launchPanel.hidden = true;
  forget.hidden = true;
  start(pendingFiles);
});

function start(files) {
  const initFs = dosFileEntries(files);
  const answers = initFs.find((entry) => entry.path === "game/ANSWERS.DAT");
  const { bytes, saveProgress } = prepareAnswers(currentSet(), answers.contents);
  answers.contents = bytes;
  const exe = initFs.find((entry) => entry.path === "game/WOF.EXE");
  exe.contents = seedWofExe(exe.contents);
  screen.hidden = false;
  touchKeys.hidden = false;
  picker.hidden = true;
  document.body.classList.add("playing");
  // A game in progress can't be restored, so ask before a stray refresh or back gesture ends it.
  window.addEventListener("beforeunload", (event) => {
    event.preventDefault();
    event.returnValue = "";
  });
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
    autoStart: true,
    onEvent(event, arg) {
      if (event === "emu-ready") status.hidden = true;
      if (event === "ci-ready") ci = arg;
    },
  });
  // Keep the game's record of used puzzles so the next launch continues from it.
  const save = () => ci?.fsReadFile("game/ANSWERS.DAT").then(saveProgress, () => {});
  setInterval(save, 5000);
  document.addEventListener("visibilitychange", () => document.hidden && save());
  player.setNoCloud(true);
  player.setKiosk(true);
  dosPlayer = player;
  keepScreenAwake();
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
    launch(files);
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
  muteButton.textContent = muted ? "Unmute" : "Mute";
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
  pauseButton.textContent = value ? "Resume" : "Pause";
  keepScreenAwake();
}
pauseButton.addEventListener("click", () => setPaused(!paused));

// Keeps the screen on while a game is running and not paused. The browser drops
// the lock whenever the page is hidden, so it is requested again on return.
let wakeLock = null;
let wakeRequest = null;
function keepScreenAwake() {
  if (!dosPlayer || paused || document.hidden) {
    wakeLock?.release().catch(() => {});
    wakeLock = null;
    return;
  }
  if (wakeLock || wakeRequest || !navigator.wakeLock) return;
  wakeRequest = navigator.wakeLock.request("screen").then((lock) => {
    wakeRequest = null;
    wakeLock = lock;
    lock.addEventListener("release", () => { if (wakeLock === lock) wakeLock = null; });
    keepScreenAwake();
  }, () => { wakeRequest = null; });
}
document.addEventListener("visibilitychange", keepScreenAwake);

if (import.meta.env.PROD && "serviceWorker" in navigator && isSecureContext) {
  // Reload once when an updated version takes over, unless a game is already running.
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadController && !ci) location.reload();
  });
  navigator.serviceWorker.register("sw.js").catch((error) => console.warn("Offline mode unavailable:", error));
}

// Chrome and Edge offer installing as an app (no address bar); show it as a button.
const installButton = document.querySelector("#install-app");
let installPrompt;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});
installButton.addEventListener("click", async () => {
  installButton.hidden = true;
  await installPrompt?.prompt();
  installPrompt = undefined;
});
window.addEventListener("appinstalled", () => { installButton.hidden = true; });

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
  if (local) launch(local);
  else if (saved) {
    launch(saved);
    forget.hidden = false;
  } else {
    showFilePicker("Choose the game files to play. They stay on this device.");
  }
} catch (error) {
  showFilePicker(error.message);
}
