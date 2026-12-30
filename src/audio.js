import { radio } from "./announcer.js";
import { clear, eye, dist, clamp } from "./sim.js";
import { indoors, footMaterial } from "./surface.js";
let inside = false,
  nextBed = 0,
  master,
  send,
  impulse;
export function acoustics(m, p) {
  const indoor = indoors(m, p);
  if (!ctx || muted || ctx.state !== "running") return;
  if (indoor !== inside) {
    inside = indoor;
    send.gain.setTargetAtTime(inside ? 0.3 : 0.025, ctx.currentTime, 0.052);
  }
  // Only schedule while playing. No persistent sound source survives a match.
  if (ctx.currentTime >= nextBed) {
    nextBed = ctx.currentTime + 0.74;
    sound(
      "weather",
      inside ? 0.18 : 1,
      0.18 * Math.sin(ctx.currentTime * 0.51),
      m.id,
    );
  }
}
// A short stereo impulse, generated from a diffuse decay and early reflections.
// Every voice feeds the same room bus, avoiding a convolver per sound.
function mix() {
  master = ctx.createDynamicsCompressor();
  master.threshold.value = -13;
  master.ratio.value = 6;
  master.attack.value = 0.003;
  master.release.value = 0.18;
  master.connect(ctx.destination);
  send = ctx.createGain();
  send.gain.value = 0.025;
  impulse = ctx.createConvolver();
  const ir = ctx.createBuffer(
    2,
    Math.floor(ctx.sampleRate * 0.44),
    ctx.sampleRate,
  );
  for (let channel = 0; channel < 2; channel++) {
    const a = ir.getChannelData(channel);
    for (let i = Math.floor(0.017 * ctx.sampleRate); i < a.length; i++)
      a[i] = (Math.random() - 0.5) * Math.exp((-7 * i) / a.length);
    for (const t of [0.014, 0.027, 0.049, 0.082])
      a[Math.floor((t + channel * 0.0012) * ctx.sampleRate)] =
        3 * Math.exp(-t * 18);
  }
  impulse.buffer = ir;
  send.connect(impulse).connect(master);
}
function closest(o, p, ear) {
  const x = p.x - o.x,
    y = p.y - o.y,
    z = p.z - o.z;
  const t = clamp(
    ((ear.x - o.x) * x + (ear.y - o.y) * y + (ear.z - o.z) * z) /
      Math.max(0.001, x * x + y * y + z * z),
    0,
    1,
  );
  return { x: o.x + x * t, y: o.y + y * t, z: o.z + z * t, t };
}
export function combatAudio(e, sim, id) {
  if (!ctx || muted) return;
  const p = sim.players[e.id],
    listener = sim.players[id],
    self = p === listener;
  if (!p || !listener) return;
  const at = e.o || e.pos || eye(p),
    ear = eye(listener);
  const pan = (pos) =>
    ((pos.x - ear.x) * Math.cos(listener.yaw) +
      (pos.z - ear.z) * Math.sin(listener.yaw)) /
    Math.max(0.5, Math.hypot(pos.x - ear.x, pos.z - ear.z));
  const footsteps = ["step", "land", "vault", "slide"].includes(e.type);
  if (!self && !footsteps && !["shot", "boom", "ignite"].includes(e.type))
    return;
  const d = dist(at, ear);
  if (footsteps && !self && d > 24) return;
  if (e.type === "shot") {
    if (!self) {
      const near = closest(e.o, e.pos, ear),
        miss = dist(near, ear);
      if (miss < 1.9 && near.t > 0.01 && near.t < 0.995)
        sound("zip", 0.8 * (1 - miss / 1.9), pan(near));
    }
    if (e.wall && dist(e.pos, ear) < 21) {
      sound(
        "strike",
        Math.min(0.78, 3 / Math.max(1, dist(e.pos, ear))),
        pan(e.pos),
        0,
        e.material,
      );
    }
  }
  const suppress = e.type === "shot" && p.k.mods[0] && p.k.brake === 2;
  const occluded = !self && !clear(sim.m, ear, at);
  const range = self && e.type !== "boom" && e.type !== "ignite" ? 0 : d;
  const level =
    (suppress ? 0.44 : 1) *
    (footsteps && p.pose && !p.slide ? 0.56 : 1) *
    (occluded ? 0.38 : 1) *
    (range ? Math.min(0.76, 4 / Math.max(1, range)) : 1);
  const cutoff = occluded
    ? 990
    : suppress
      ? 2100
      : Math.max(1550, 18500 * Math.exp(-range * 0.043));
  const weapon =
    p.k.w === 3 && p.k.minimi ? 4 : p.k.w === 0 && p.k.sak ? 5 : p.k.w;
  sound(
    e.type,
    level,
    range ? pan(at) * 0.94 : 0,
    weapon,
    footsteps ? footMaterial(sim.m, p) : null,
    cutoff,
  );
}
let ctx,
  noise,
  muted = false;
export function unlock() {
  if (!window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    mix();
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    let y = noise.getChannelData(0);
    for (let i = 0; i < y.length; i++) y[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") ctx.resume();
}
export function toggle() {
  muted = !muted;
  radio.mute(muted);
  if (master) {
    if (muted) master.disconnect();
    else master.connect(ctx.destination);
  }
  return muted;
}
export function sound(
  key,
  v = 1,
  pan = 0,
  gun = 0,
  material = null,
  cutoff = 20000,
) {
  if (!ctx || muted) return;
  let output = ctx.createGain();
  output.connect(master);
  output.connect(send);
  if (cutoff < 16500) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = Math.min(ctx.sampleRate * 0.45, cutoff);
    filter.connect(output);
    output = filter;
  }
  if (pan && ctx.createStereoPanner) {
    const channel = ctx.createStereoPanner();
    channel.pan.value = Math.max(-1, Math.min(1, pan));
    channel.connect(output);
    output = channel;
  }
  function voice(f, to, len, amp, delay = 0, n = false) {
    let t = ctx.currentTime + delay,
      g = ctx.createGain(),
      s = n ? ctx.createBufferSource() : ctx.createOscillator(),
      a = n ? ctx.createBiquadFilter() : s;
    if (n) {
      s.buffer = noise;
      a.type = "bandpass";
      s.connect(a);
    }
    a.frequency.setValueAtTime(f, t);
    a.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    if (key === "weather") g.gain.linearRampToValueAtTime(amp * v, t + 0.5);
    else g.gain.linearRampToValueAtTime(amp * v, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    a.connect(g);
    g.connect(output);
    if (n) s.start(t, Math.random() * 0.44);
    else s.start(t);
    s.stop(t + len + 0.01);
  }
  switch (key) {
    case "eject":
      voice(2600, 400, 0.123, 0.46, 0, true);
      voice(432, 81, 0.08, 0.11);
      break;
    case "insert":
      voice(230, 48, 0.12, 0.28);
      voice(3240, 510, 0.105, 0.62, 0.014, true);
      break;
    case "rack":
      voice(1100, 4600, 0.112, 0.43, 0, true);
      voice(4500, 320, 0.117, 0.52, 0.08, true);
      break;
    case "weather": {
      const wind = gun === 5 || gun === 6,
        urban = gun === 4 || gun === 7;
      voice(
        wind ? 380 : urban ? 120 : 260,
        wind ? 640 : urban ? 72 : 510,
        1.42,
        0.055,
        0,
        true,
      );
      voice(
        urban ? 810 : 1600,
        urban ? 580 : 2530,
        1.3,
        wind ? 0.024 : 0.012,
        0.18,
        true,
      );
      break;
    }
    case "zip":
      voice(6200, 800, 0.105, 0.38, 0, true);
      voice(1690, 480, 0.115, 0.035, 0.011);
      break;
    case "strike":
      if (material === "metal" || material === "glass") {
        voice(4230, 950, 0.1, 0.38, 0, true);
        voice(
          material === "metal" ? 1940 : 4820,
          material === "metal" ? 1800 : 3940,
          0.17,
          0.044,
        );
        if (material === "glass") voice(5820, 2740, 0.27, 0.32, 0.055, true);
      } else {
        voice(material === "wood" ? 430 : 840, 175, 0.1, 0.4, 0, true);
        voice(2320, 540, 0.19, 0.15, 0.013, true);
      }
      break;
    case "vault":
      voice(240, 55, 0.133, 0.14);
      voice(2450, 640, 0.28, 0.24, 0.018, true);
      break;
    case "slide":
      voice(810, 220, 0.58, 0.35, 0, true);
      voice(2900, 430, 0.5, 0.21, 0.065, true);
      break;
    case "land":
    case "step": {
      const stomp = key === "land" ? 2.1 : 1;
      const shift = 0.93 + 0.14 * Math.random();
      voice(128 * shift, 41, 0.16, 0.073 * stomp);
      const [freq, tail, grain] = {
        snow: [3890, 0.29, 0.19],
        grass: [2180, 0.2, 0.16],
        water: [1220, 0.25, 0.31],
        wood: [510, 0.18, 0.27],
        metal: [1490, 0.14, 0.2],
        concrete: [910, 0.126, 0.19],
      }[material] || [910, 0.126, 0.18];
      voice(freq * shift, 200, tail, grain * stomp, 0, true);
      voice(freq * 1.4, freq * 0.46, tail * 0.68, 0.095 * stomp, 0.057, true);
      if (material === "metal") voice(792 * shift, 709, 0.2, 0.03 * stomp);
      if (material === "wood")
        voice(251 * shift, 192, 0.12, 0.045 * stomp, 0.02);
      break;
    }
    case "shot":
      {
        if (inside)
          for (let i = 1; i <= 5; i++)
            voice(1550 / i, 190, 0.16, 0.15 / i, 0.027 * i, true);
        const rate =
          ([1, 1.31, 0.69, 0.84, 1.12, 1.17][gun] || 1) *
          (0.974 + Math.random() * 0.052);
        if (gun === 3 || gun === 4) voice(3720, 1630, 0.068, 0.19, 0.031, true);
        if (gun === 5) voice(630, 130, 0.094, 0.12, 0.012, true);
        if (gun === 2) voice(2800, 170, 0.29, 0.55, 0.26, true);
        voice(165 * rate, 35, 0.18 / rate, 0.27);
        voice(3800 * rate, 135, 0.22 / rate, 0.59, 0, true);
        voice(415 * rate, 72, 0.35 / rate, 0.43, 0.018, true);
        voice(3100, 500, 0.07, 0.17, 0.049, true);
        voice(920 * rate, 226, 0.39 / rate, 0.093, 0.119, true);
      }
      break;
    case "boom":
      voice(90, 26, 0.79, 0.58);
      voice(1400, 63, 0.98, 1.1, 0, true);
      break;
    case "ignite":
      voice(3500, 500, 0.86, 0.46, 0, true);
      break;
    case "slash":
      voice(440, 4400, 0.21, 0.51, 0, true);
      voice(2600, 1140, 0.14, 0.047, 0.035);
      break;
    case "clang":
      voice(1240, 790, 0.3, 0.17);
      voice(2670, 2540, 0.37, 0.092);
      voice(355, 56, 0.12, 0.3);
      break;
    case "hit":
      voice(870, 337, 0.085, 0.09);
      break;
    case "tick":
      voice(1720, 1100, 0.075, 0.15);
      break;
    case "inbound":
      voice(1240, 126, 0.94, 0.1);
      voice(180, 1470, 1.22, 0.67, 0, true);
      voice(2600, 141, 1.72, 0.85, 0.84, true);
      voice(220, 56, 1.67, 0.18, 0.75);
      break;
    case "award":
      voice(560, 570, 0.23, 0.12);
      voice(970, 990, 0.38, 0.12, 0.14);
      break;
    case "reload":
    case "swap":
    case "pin":
      voice(6400, 1300, 0.16, 0.41, 0, true);
      voice(2500, 430, 0.18, 0.46, 0.2, true);
      break;
    default:
      voice(830, 440, 0.08, 0.064);
  }
}
