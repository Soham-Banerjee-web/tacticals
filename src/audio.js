import { radio } from "./announcer.js";
import { clear, eye, dist, clamp } from "./sim.js";
import { indoors, footMaterial } from "./surface.js";
let inside = false,
  nextBed = 0,
  master,
  send,
  impulse,
  bounce,
  spaceKey = "";
// Distance to two dominant reflecting surfaces, in seconds. Distinguish the
// tight street canyons from the much broader tree line and lake shore.
const reflections = [
  [0.056, 0.083, 0.16],
  [0.125, 0.208, 0.085],
  [0.142, 0.236, 0.072],
  [0.126, 0.191, 0.052],
  [0.054, 0.092, 0.17],
  [0.142, 0.239, 0.12],
  [0.168, 0.277, 0.084],
  [0.039, 0.072, 0.21],
  [0.071, 0.11, 0.15],
];
function setSpace(map, room) {
  const key = map + (room ? 100 : 0);
  if (key === spaceKey) return;
  spaceKey = key;
  inside = room;
  const shape = room
    ? [0.012, 0.021, 0.19]
    : reflections[map] || reflections[4];
  const t = ctx.currentTime;
  send.gain.setTargetAtTime(room ? 0.29 : 0.038, t, 0.052);
  bounce.taps.forEach(({ time, gain, filter }, i) => {
    time.setTargetAtTime(shape[i], t, 0.018);
    gain.setTargetAtTime(shape[2] * (i ? 0.62 : 1), t, 0.025);
    filter.setTargetAtTime(room ? 3700 : map === 3 ? 920 : 2100, t, 0.018);
  });
}
export function acoustics(m, p) {
  const indoor = indoors(m, p);
  if (!ctx || muted || ctx.state !== "running") return;
  setSpace(m.id, indoor);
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
  // Shared, bounded stereo taps. The tail stays in the environment while
  // the direct sound retains the shooter's azimuth and occlusion filtering.
  bounce = ctx.createGain();
  bounce.taps = [-0.62, 0.62].map((pan) => {
    const delay = ctx.createDelay(0.38),
      level = ctx.createGain(),
      filter = ctx.createBiquadFilter(),
      side = ctx.createStereoPanner?.() || ctx.createGain();
    if (side.pan) side.pan.value = pan;
    level.gain.value = 0;
    delay.delayTime.value = pan < 0 ? 0.054 : 0.092;
    filter.type = "lowpass";
    bounce
      .connect(delay)
      .connect(filter)
      .connect(level)
      .connect(side)
      .connect(master);
    return {
      time: delay.delayTime,
      gain: level.gain,
      filter: filter.frequency,
    };
  });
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
  const projectile =
    ["boom", "ignite", "bounce", "burn"].includes(e.type) ||
    (e.type === "tick" && !!e.pos);
  if (
    !self &&
    !footsteps &&
    !projectile &&
    !["shot", "throw", "pin"].includes(e.type)
  )
    return;
  const d = dist(at, ear);
  if (footsteps && !self && d > 24) return;
  if (["bounce", "throw", "pin", "tick"].includes(e.type) && d > 14) return;
  if (e.type === "burn" && d > 22) return;
  const suppress = e.type === "shot" && p.k.mods[0] && p.k.brake === 2;
  if (e.type === "shot") {
    setSpace(sim.m.id, indoors(sim.m, listener));
    if (!self) {
      const near = closest(e.o, e.pos, ear),
        miss = dist(near, ear);
      if (miss < 1.9 && near.t > 0.01 && near.t < 0.995)
        sound(
          "zip",
          (suppress ? 0.25 : 0.8) * (1 - miss / 1.9),
          pan(near),
          0,
          null,
          20000,
          dist(near, e.o) / 850,
        );
    }
    if (e.wall && dist(e.pos, ear) < 21) {
      sound(
        "strike",
        Math.min(0.78, 3 / Math.max(1, dist(e.pos, ear))),
        pan(e.pos),
        0,
        e.material,
        17500,
        dist(e.pos, e.o) / 850 + dist(e.pos, ear) / 343,
      );
    }
  }
  const occluded = (!self || projectile) && !clear(sim.m, ear, at);
  // Three short alternative paths around a near opening avoid a binary
  // hard muffling jump when the listener crosses a door edge.
  let obstruction=occluded?1:0;
  if(occluded && d<32) {
    const dx=at.x-ear.x, dz=at.z-ear.z, n=Math.max(.01,Math.hypot(dx,dz));
    for(const sign of [-1,1]) {
      const offset=sign*.28;
      const probe={x:ear.x+offset*dz/n,y:ear.y+.08,z:ear.z-offset*dx/n};
      if(clear(sim.m,probe,at)) obstruction-=.26;
    }
  }
  const range = self && !projectile ? 0 : d;
  const level =
    (suppress ? 0.44 : 1) *
    (footsteps && p.pose && !p.slide ? 0.56 : 1) *
    (1-.62*obstruction) *
    (range ? Math.min(0.76, 4 / Math.max(1, range)) : 1);
  const cutoff = occluded
    ? 990+4200*(1-obstruction)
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
    footsteps
      ? footMaterial(sim.m, p)
      : suppress
        ? "suppressed"
        : e.material || null,
    cutoff,
    range / 343,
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
  arrival = 0,
) {
  if (!ctx || muted) return;
  let output = ctx.createGain();
  const bus = [output];
  let active = 0,
    scheduled = false;
  function disposeBus() {
    if (scheduled && active === 0) for (const node of bus) node.disconnect();
  }
  function track(source, ...nodes) {
    active++;
    source.onended = () => {
      source.disconnect();
      for (const node of nodes) node.disconnect();
      active--;
      disposeBus();
    };
  }
  output.connect(master);
  output.connect(send);
  if ((key === "shot" && material !== "suppressed") || key === "boom")
    output.connect(bounce);
  if (cutoff < 16500) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = Math.min(ctx.sampleRate * 0.45, cutoff);
    filter.connect(output);
    bus.push(filter);
    output = filter;
  }
  if (pan && ctx.createStereoPanner) {
    const channel = ctx.createStereoPanner();
    channel.pan.value = Math.max(-1, Math.min(1, pan));
    channel.connect(output);
    bus.push(channel);
    output = channel;
  }
  function voice(f, to, len, amp, delay = 0, n = false, hold = 0) {
    let t = ctx.currentTime + arrival + delay,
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
    if (hold) g.gain.linearRampToValueAtTime(amp * v * 0.76, t + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    a.connect(g);
    g.connect(output);
    track(s, ...(n ? [a, g] : [g]));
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
      if (material === "water") {
        voice(820, 168, 0.145, 0.34, 0, true);
        voice(4400, 1800, 0.41, 0.23, 0.047, true);
        voice(265, 510, 0.089, 0.049, 0.078);
      } else if (material === "snow" || material === "grass") {
        voice(310, 105, 0.105, 0.33, 0, true);
        voice(material === "snow" ? 5200 : 1900, 760, 0.18, 0.21, 0.009, true);
      } else if (material === "metal" || material === "glass") {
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
    case "shot": {
      // Use a cached source for each transient. Distant automatic fire then
      // costs one source per shot, regardless of how many layers it contains.
      const profile = reports[gun] || reports[0];
      const suppressed = material === "suppressed";
      const pop = ctx.createBufferSource();
      const g = ctx.createGain();
      pop.buffer = reportBuffer(profile, suppressed);
      pop.playbackRate.value = 0.968 + Math.random() * 0.064;
      g.gain.value = v;
      pop.connect(g).connect(output);
      track(pop, g);
      pop.start(ctx.currentTime + arrival);
      if (v > 0.4) {
        // Receiver and feed action in the near field only.
        const [bolt, cycle] = profile;
        voice(bolt, bolt * 0.33, 0.049, 0.17, cycle, true);
        if (gun === 3 || gun === 4) {
          voice(2940, 1690, 0.068, 0.12, cycle * 0.63, true);
          voice(1320, 1280, 0.053, 0.022, cycle * 0.72);
        } else if (gun === 2) {
          voice(2400, 910, 0.14, 0.22, cycle + 0.16, true);
          voice(3100, 360, 0.092, 0.29, cycle + 0.36, true);
        }
      }
      break;
    }
    case "pin":
      voice(720, 4300, 0.138, 0.29, 0.04, true);
      voice(4900, 1120, 0.08, 0.37, 0.21, true);
      voice(2130, 1920, 0.171, 0.038, 0.227);
      voice(3200, 2870, 0.114, 0.017, 0.243);
      break;
    case "throw":
      voice(480, 2400, 0.182, 0.31, 0, true);
      voice(3500, 890, 0.1, 0.19, 0.078, true);
      voice(1620, 1270, 0.133, 0.041, 0.091);
      break;
    case "bounce": {
      const soft = ["grass", "snow", "cloth", "water"].includes(material);
      const metal = material === "metal";
      voice(soft ? 310 : metal ? 1940 : 1090, 200, 0.143, 0.29, 0, true);
      voice(255, 65, 0.142, 0.093);
      if (!soft)
        voice(
          metal ? 1330 : 776,
          metal ? 1190 : 612,
          metal ? 0.29 : 0.116,
          0.031,
        );
      break;
    }
    case "boom": {
      const shift = 0.93 + Math.random() * 0.15;
      voice(3600 * shift, 530, 0.11, 0.85, 0, true);
      voice(107 * shift, 26, 0.76, 0.56, 0.009);
      voice(1180 * shift, 63, 1.12, 1.07, 0.01, true, 0.044);
      voice(244, 52, 1.4, 0.59, 0.09, true, 0.179);
      if (v > 0.25)
        for (let i = 0; i < 6; i++)
          voice(
            1900 + 3400 * Math.random(),
            370,
            0.09,
            0.13,
            0.13 + i * 0.066 + 0.06 * Math.random(),
            true,
          );
      break;
    }
    case "ignite":
      voice(410, 73, 0.23, 0.15);
      voice(3900, 500, 0.73, 0.57, 0.014, true, 0.11);
      break;
    case "burn":
      // Short overlapping emissions track a moving target. No five-second
      // source remains scheduled when a player leaves the room or dies.
      voice(840 + 320 * Math.random(), 530, 0.455, 0.166, 0, true, 0.309);
      voice(4800, 2720, 0.432, 0.052, 0.02, true, 0.28);
      for (let i = 0; i < 3; i++)
        voice(
          2700 + Math.random() * 2600,
          810,
          0.067,
          0.18,
          0.105 * i + Math.random() * 0.09,
          true,
        );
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
      voice(6400, 1300, 0.16, 0.41, 0, true);
      voice(2500, 430, 0.18, 0.46, 0.2, true);
      break;
    default:
      voice(830, 440, 0.08, 0.064);
  }
  scheduled = true;
  disposeBus();
}

// Original layered impulse synthesis. Each row controls the action, bass pitch,
// blast duration, crack bandwidth, receiver resonance and overall gain.
const reports = [
  [3220, 0.049, 143, 0.34, 0.65, 498, 1.03], // AK
  [4550, 0.028, 205, 0.19, 0.88, 920, 0.76], // Vector
  [2040, 0.237, 99, 0.61, 0.68, 284, 1.35], // Locus
  [2420, 0.073, 121, 0.39, 0.51, 345, 1.12], // MK-62
  [3610, 0.051, 167, 0.305, 0.76, 581, 0.95], // M249
  [4080, 0.046, 181, 0.28, 0.79, 664, 0.9], // SAK
];
const reportsByProfile = new Map();
function reportBuffer(profile, suppressed) {
  const key = 2 * reports.indexOf(profile) + Number(suppressed);
  if (reportsByProfile.has(key)) return reportsByProfile.get(key);
  const [, , bass, tail, crack, ring, level] = profile,
    rate = ctx.sampleRate,
    duration = suppressed ? tail * 0.55 : tail,
    buf = ctx.createBuffer(1, Math.ceil(rate * duration), rate),
    pcm = buf.getChannelData(0);
  let low = 0,
    mid = 0,
    phase = 0;
  const filter = 1 - Math.exp((-2 * Math.PI * ring) / rate);
  for (let i = 0; i < pcm.length; i++) {
    const t = i / rate,
      u = t / duration;
    const white = Math.random() * 2 - 1;
    mid += (white - mid) * crack;
    low += (mid - low) * filter;
    phase += (2 * Math.PI * (41 + bass * Math.exp(-u * 8))) / rate;
    const body = 0.33 * Math.sin(phase) * Math.exp(-u * 11);
    const shock = (suppressed ? 0.21 : 0.82) * (mid - low) * Math.exp(-u * 36);
    const tailNoise = 1.42 * low * Math.exp(-u * 5.4);
    const metal = Math.sin(t * ring * 2 * Math.PI) * 0.096 * Math.exp(-92 * t);
    pcm[i] =
      Math.tanh((body + shock + metal + tailNoise) * level) *
      Math.min(1, t * 4600, (1 - u) * 20);
  }
  reportsByProfile.set(key, buf);
  return buf;
}
