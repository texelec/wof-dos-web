// Replaces js-dos's time-stretching worklet, whose 256-sample splices make
// PC-speaker square waves warble. This one keeps ~100 ms buffered, resamples
// at the measured input rate (DOSBox can deliver more samples per second than
// it declares) and trims any backlog with a short crossfade instead of a jump.
export const audioWorkletCode = `
class Processor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = 1 << 17;
    this.ring = new Float32Array(this.size);
    this.reset(sampleRate);
    this.port.onmessage = ({ data }) => {
      if (data instanceof Float32Array) this.push(data);
      else if (data && data.type === "init") this.reset(data.sourceRate);
    };
  }

  reset(sourceRate) {
    this.sourceRate = sourceRate > 0 ? sourceRate : sampleRate;
    this.target = Math.round(this.sourceRate * 0.1);
    this.rate = this.sourceRate;
    this.write = 0;
    this.read = 0;
    this.frac = 0;
    this.ratio = 1;
    this.started = false;
    this.last = 0;
    this.blendFrom = 0;
    this.blendLeft = 0;
    this.windowIn = 0;
    this.windowOut = 0;
    this.longIn = 0;
    this.longOut = 0;
    this.locked = false;
  }

  trim() {
    this.read = this.write - this.target;
    this.frac = 0;
    this.blendFrom = this.last;
    this.blendLeft = 64;
  }

  push(samples) {
    for (let i = 0; i < samples.length; ++i) this.ring[(this.write + i) % this.size] = samples[i];
    this.write += samples.length;
    this.windowIn += samples.length;
    if (this.write - this.read > this.size - 4096) this.trim();
  }

  measure(frames) {
    this.windowOut += frames;
    if (this.windowOut < sampleRate / 2) return;
    // Averages over ~16 s so bursty delivery can't make the pitch wobble.
    this.longIn = this.longIn * 0.97 + this.windowIn;
    this.longOut = this.longOut * 0.97 + this.windowOut;
    this.windowIn = 0;
    this.windowOut = 0;
    if (this.longOut < sampleRate * 1.5) return;
    const measured = this.longIn * sampleRate / this.longOut;
    this.rate += (measured - this.rate) * (this.locked ? 0.2 : 1);
    this.locked = true;
    this.rate = Math.max(this.sourceRate * 0.5, Math.min(this.sourceRate * 2, this.rate));
  }

  fadeOut(out, from) {
    const count = out.length - from;
    for (let i = 0; i < count; ++i) out[from + i] = this.last * (1 - (i + 1) / count);
    this.last = 0;
  }

  process(inputs, outputs) {
    const channels = outputs[0];
    const out = channels[0];
    if (!this.started && this.write - this.read >= this.target) {
      this.started = true;
      this.windowIn = 0;
      this.windowOut = 0;
    }

    let i = 0;
    if (this.started) {
      this.measure(out.length);
      if (this.write - this.read > this.target * 4) this.trim();
      const available = this.write - this.read;
      const error = Math.max(-1, Math.min(1, (available - this.target) / this.target));
      this.ratio += (1 + error * 0.02 - this.ratio) * 0.01;
      const step = this.rate / sampleRate * this.ratio;
      for (; i < out.length && this.write - this.read >= 2; ++i) {
        const a = this.ring[this.read % this.size];
        const b = this.ring[(this.read + 1) % this.size];
        let value = a + (b - a) * this.frac;
        if (this.blendLeft > 0) {
          const w = this.blendLeft-- / 64;
          value = value * (1 - w) + this.blendFrom * w;
        }
        out[i] = this.last = value;
        this.frac += step;
        const whole = Math.floor(this.frac);
        this.read += whole;
        this.frac -= whole;
      }
      if (i < out.length) {
        this.started = false;
        // Bursty sources (e.g. phones) need more headroom; grow the buffer after each underrun.
        this.target = Math.min(Math.round(this.target * 1.5), Math.round(this.sourceRate * 0.25));
      }
    }
    if (i < out.length) this.fadeOut(out, i);
    for (let channel = 1; channel < channels.length; ++channel) channels[channel].set(out);
    return true;
  }
}

registerProcessor("jsdos-audio", Processor);
`;

const workletStart = "n.audioWorkletCode='";
const workletEnd = "registerProcessor(\"jsdos-audio\", Processor);\\n'";
const contextCode = 'new AudioContext({latencyHint:"interactive"})';
// 44.1 kHz matches the DOSBox mixer; on high-rate devices (e.g. 384 kHz) the
// default context would call the worklet ~3000 times per second.
const contextPatch = '(()=>{try{return new AudioContext({latencyHint:"interactive",sampleRate:44100})}' +
  'catch(e){return new AudioContext({latencyHint:"interactive"})}})()';
// Routes the output through a gain node the page uses for its mute button.
const outputCode = "s.connect(t.destination)";
const outputPatch = "(window.wofAudioOutput=t.createGain(),window.wofAudioOutput.gain.value=window.wofAudioMuted?0:1," +
  "s.connect(window.wofAudioOutput).connect(t.destination))";

export function patchEmulatorsJs(source) {
  const start = source.indexOf(workletStart);
  const end = source.indexOf(workletEnd, start);
  if (start < 0 || end < 0) throw new Error("js-dos audio worklet not found; check the pinned js-dos version.");
  const patched = source.slice(0, start) + "n.audioWorkletCode=" + JSON.stringify(audioWorkletCode) +
    source.slice(end + workletEnd.length);
  if (patched.split(contextCode).length !== 2) throw new Error("js-dos AudioContext not found; check the pinned js-dos version.");
  if (patched.split(outputCode).length !== 2) throw new Error("js-dos audio output not found; check the pinned js-dos version.");
  return patched.replace(contextCode, contextPatch).replace(outputCode, outputPatch);
}