import "js-dos/dist/js-dos.css";
import "js-dos/dist/js-dos.js";
import "./dos-player.css";
import { DOS_FILES, dosFileEntries } from "./dos-files.js";
import { forgetSavedFiles, loadSavedFiles, saveFiles } from "./saved-files.js";
import { bindTouchKeys } from "./touch-keys.js";

const screen = document.querySelector("#dos");
const status = document.querySelector("#status");
const picker = document.querySelector("#file-picker");
const fileInput = document.querySelector("#dos-files");
const touchKeys = document.querySelector("#touch-keys");
const forget = document.querySelector("#forget-files");
let ci;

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
    onEvent(event, arg) {
      if (event === "emu-ready") status.hidden = true;
      if (event === "ci-ready") ci = arg;
    },
  });
  player.setNoCloud(true);
}

function showFilePicker(message) {
  screen.hidden = true;
  touchKeys.hidden = true;
  status.hidden = false;
  status.textContent = message;
  picker.hidden = false;
}

const readSelected = (files) => Promise.all([...files]
  .filter((file) => DOS_FILES.includes(file.name.toUpperCase()))
  .map(async (file) => ({ name: file.name, contents: new Uint8Array(await file.arrayBuffer()) })));

picker.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = picker.querySelector("button[type=submit]");
  submit.disabled = true;
  try {
    const files = await readSelected(fileInput.files);
    dosFileEntries(files);
    await saveFiles(files).catch((error) => console.warn("Couldn't save the game files on this device:", error));
    navigator.storage?.persist?.();
    start(files);
    forget.hidden = false;
  } catch (error) {
    showFilePicker(error.message);
  } finally {
    submit.disabled = false;
  }
});

forget.addEventListener("click", async () => {
  await forgetSavedFiles();
  location.reload();
});

bindTouchKeys(touchKeys, () => ci);

if (import.meta.env.PROD && "serviceWorker" in navigator && isSecureContext) {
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
    showFilePicker("Select the original game files to play. They stay on this device.");
  }
} catch (error) {
  showFilePicker(error.message);
}
