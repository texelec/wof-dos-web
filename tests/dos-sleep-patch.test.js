import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { patchWdosboxJs } from "../src/dos-sleep-patch.js";

test("makes the pinned js-dos worker wake from sleep with a timer instead of a page round trip", () => {
  const source = readFileSync(new URL("../node_modules/js-dos/dist/emulators/wdosbox.js", import.meta.url), "utf8");
  const patched = patchWdosboxJs(source);
  assert.ok(!patched.includes('if(worker){postMessage({name:"ws-sync-sleep"'));
  assert.ok(patched.includes("Math.max(0,Module.wakeUpAt-Date.now())"));
  assert.doesNotThrow(() => new Function(patched));
  assert.throws(() => patchWdosboxJs("var x=1;"), /sync sleep not found/);
});
