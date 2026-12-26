import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { audioWorkletCode, patchEmulatorsJs } from "../src/dos-audio-worklet.js";

function loadProcessor(outputRate) {
  let Processor;
  class AudioWorkletProcessor {
    constructor() {
      this.port = {};
    }
  }
  new Function("AudioWorkletProcessor", "sampleRate", "registerProcessor", audioWorkletCode)(
    AudioWorkletProcessor, outputRate, (name, value) => { Processor = value; });
  return new Processor();
}

test("patches the pinned js-dos bundle with the replacement worklet and a 44.1 kHz context", () => {
  const source = readFileSync(new URL("../node_modules/js-dos/dist/emulators/emulators.js", import.meta.url), "utf8");
  const patched = patchEmulatorsJs(source);
  assert.ok(patched.includes(JSON.stringify(audioWorkletCode)));
  assert.ok(patched.includes('sampleRate:44100'));
  assert.doesNotThrow(() => new Function(patched));
});

// The emulator pushes 512-sample chunks with uneven timing; `production` is the
// measured delivered/declared sample ratio (1.12 with default mixer settings).
function simulate(outputRate, production) {
  const processor = loadProcessor(outputRate);
  processor.port.onmessage({ data: { type: "init", sourceRate: 44100 } });
  const tone = (n) => Math.sin(2 * Math.PI * 440 * n / 44100);
  const out = new Float32Array(128);
  const blocks = Math.round(20 * outputRate / 128);
  let sent = 0;
  let underruns = 0;
  let maxBuffered = 0;
  let maxStep = 0;
  let previous;
  for (let block = 0; block < blocks; ++block) {
    const due = Math.floor((block * 128 / outputRate) * 44100 * production) + 4410;
    while (sent + 512 <= due + (block % 7) * 300) {
      processor.port.onmessage({ data: Float32Array.from({ length: 512 }, (_, i) => tone(sent + i)) });
      sent += 512;
    }
    processor.process([], [[out]]);
    if (!processor.started) {
      if (block > blocks / 10) underruns++;
      continue;
    }
    if (block > blocks / 2) maxBuffered = Math.max(maxBuffered, processor.write - processor.read);
    for (const value of out) {
      if (previous !== undefined) maxStep = Math.max(maxStep, Math.abs(value - previous));
      previous = value;
    }
  }
  return { underruns, maxBuffered, maxStep };
}

for (const [outputRate, production] of [[48000, 0.995], [44100, 1.12], [44100, 1.3]]) {
  test(`plays ${production}x 44.1 kHz input at ${outputRate} Hz smoothly with bounded latency`, () => {
    const { underruns, maxBuffered, maxStep } = simulate(outputRate, production);
    assert.equal(underruns, 0);
    assert.ok(maxBuffered < 44100 * 0.2, `buffer grew to ${maxBuffered} samples`);
    const step = 2 * Math.PI * 440 / outputRate * production;
    assert.ok(maxStep <= step * 1.05, `output has a discontinuity (${maxStep} > ${step})`);
  });
}