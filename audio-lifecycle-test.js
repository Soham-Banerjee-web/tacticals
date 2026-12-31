import assert from "node:assert/strict";
import { unlock, sound } from "./src/audio.js";
const created = [],
  sources = [];
class Param {
  value = 0;
  setValueAtTime() {}
  linearRampToValueAtTime() {}
  exponentialRampToValueAtTime() {}
  setTargetAtTime() {}
}
class Node {
  constructor(kind) {
    this.kind = kind;
    this.edges = new Set();
    for (const k of [
      "gain",
      "frequency",
      "pan",
      "threshold",
      "ratio",
      "attack",
      "release",
      "delayTime",
      "playbackRate",
    ])
      this[k] = new Param();
    created.push(this);
    if (kind === "source") sources.push(this);
  }
  connect(n) {
    this.edges.add(n);
    return n;
  }
  disconnect() {
    this.edges.clear();
  }
  start() {}
  stop() {}
}
class Context {
  currentTime = 1;
  sampleRate = 8000;
  state = "running";
  destination = new Node("destination");
  createDynamicsCompressor() {
    return new Node("compressor");
  }
  createGain() {
    return new Node("gain");
  }
  createConvolver() {
    return new Node("convolver");
  }
  createDelay() {
    return new Node("delay");
  }
  createBiquadFilter() {
    return new Node("filter");
  }
  createStereoPanner() {
    return new Node("panner");
  }
  createBufferSource() {
    return new Node("source");
  }
  createOscillator() {
    return new Node("source");
  }
  createBuffer(channels, size) {
    const data = Array.from({ length: channels }, () => new Float32Array(size));
    return { getChannelData: (i) => data[i] };
  }
}
globalThis.window = { AudioContext: Context };
globalThis.AudioContext = Context;
unlock();
const base = created.length;
for (let i = 0; i < 100; i++) {
  sound("shot", 0.7, 0.3, i % 6, null, 3500, 0.01);
  sound("step", 0.5, -0.4, 0, "metal");
  sound("boom", 0.8, 0.4);
  sound("reload", 0.5);
}
assert(sources.length > 400);
assert(created.slice(base).some((n) => n.edges.size));
for (const source of sources) source.onended();
assert(created.slice(base).every((n) => n.edges.size === 0));
assert(created.slice(0, base).some((n) => n.edges.size));
console.log(
  "PASS",
  sources.length,
  "transient sources and",
  created.length - base,
  "temporary nodes disconnected, shared audio buses intact",
);
