import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, searchForWorkspaceRoot } from "vite";
import { DOS_FILES } from "./src/dos-files.js";
import { patchEmulatorsJs } from "./src/dos-audio-worklet.js";
import { patchWdosboxJs } from "./src/dos-sleep-patch.js";

const emulatorDirectory = new URL("./dist/emulators/", import.meta.resolve("js-dos/package.json"));
const emulatorFiles = new Map([
  ["emulators.js", "text/javascript"],
  ["wdosbox.js", "text/javascript"],
  ["wdosbox.wasm", "application/wasm"],
  ["wlibzip.js", "text/javascript"],
  ["wlibzip.wasm", "application/wasm"],
  ["file-explorer.js", "text/javascript"],
  ["file-explorer.css", "text/css"],
  ["fileexplorer_actions.woff", "font/woff"],
  ["fileexplorer_sprites.png", "image/png"],
]);

async function readEmulatorFile(name) {
  const bytes = await readFile(new URL(name, emulatorDirectory));
  if (name === "emulators.js") return patchEmulatorsJs(bytes.toString("utf8"));
  if (name === "wdosbox.js") return patchWdosboxJs(bytes.toString("utf8"));
  return bytes;
}

async function publicFiles() {
  const root = fileURLToPath(new URL("./public/", import.meta.url));
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries.filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).replaceAll("\\", "/"));
}

// Cache-first offline worker; the cache name changes whenever any built file changes.
function serviceWorker(cacheName, files) {
  return `const CACHE = ${JSON.stringify(cacheName)};
const FILES = ${JSON.stringify(["./", ...files.map((name) => `./${name}`)])};

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== location.origin || url.pathname.endsWith("/local-dos.json")) return;
  // The page itself is network-first so updates show on the next launch; hashed assets are cache-first.
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request)
      .catch(() => caches.match("./", { cacheName: CACHE })));
    return;
  }
  event.respondWith(caches.match(event.request, { ignoreSearch: true, cacheName: CACHE })
    .then((cached) => cached || fetch(event.request)));
});
`;
}

function localDosFiles(req, res, next) {
  if (req.method !== "GET" || req.url !== "/local-dos.json") return next();
  const loopback = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress);
  if (!loopback || req.headers["sec-fetch-site"] === "cross-site" ||
      req.headers["sec-fetch-site"] === "same-site") {
    res.statusCode = 403;
    return res.end("Local game files are only available to the local player.");
  }

  res.setHeader("Cache-Control", "no-store");
  Promise.all(DOS_FILES.map(async (name) => [
    name,
    (await readFile(new URL(name, import.meta.url))).toString("base64"),
  ])).then((files) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(Object.fromEntries(files)));
  }).catch((error) => {
    if (error.code !== "ENOENT") console.error("Unable to read local DOS game files:", error);
    res.statusCode = error.code === "ENOENT" ? 404 : 500;
    res.end("Unable to read local DOS game files.");
  });
}

export default defineConfig({
  server: {
    cors: false,
    fs: {
      allow: [searchForWorkspaceRoot(fileURLToPath(new URL(".", import.meta.url)))],
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", ...DOS_FILES.map((name) => `**/${name}`)],
    },
  },
  preview: { cors: false },
  base: "./",
  build: {
    rollupOptions: {
      input: {
        original: fileURLToPath(new URL("./index.html", import.meta.url)),
        remake: fileURLToPath(new URL("./remake.html", import.meta.url)),
      },
    },
  },
  plugins: [{
    name: "local-dosbox",
    configureServer(server) {
      server.middlewares.use(localDosFiles);
      server.middlewares.use((req, res, next) => {
        const name = req.url.split("?")[0].slice("/emulator/".length);
        if (req.method !== "GET" || !req.url.startsWith("/emulator/") || !emulatorFiles.has(name)) {
          return next();
        }
        readEmulatorFile(name).then((bytes) => {
          res.setHeader("Content-Type", emulatorFiles.get(name));
          res.end(bytes);
        }).catch(next);
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(localDosFiles);
    },
    async generateBundle() {
      for (const name of emulatorFiles.keys()) {
        this.emitFile({
          type: "asset",
          fileName: `emulator/${name}`,
          source: await readEmulatorFile(name),
        });
      }
    },
    async writeBundle(options, bundle) {
      const files = Object.keys(bundle).concat(await publicFiles());
      const hash = createHash("sha256");
      for (const item of Object.values(bundle)) hash.update(item.type === "chunk" ? item.code : item.source);
      for (const name of await publicFiles()) hash.update(await readFile(new URL(`./public/${name}`, import.meta.url)));
      await writeFile(join(options.dir, "sw.js"), serviceWorker(`wof-${hash.digest("hex").slice(0, 12)}`, files));
    },
  }],
});
