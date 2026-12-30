import { MathUtils } from "three";
import takes from "./weapon-takes.json" with { type: "json" };
import { tuneWeapon } from "./sim.js";

// Fitting the takes to our receivers. Camera offsets use metres followed by
// intrinsic pitch, yaw and roll in radians. The shoulder solve uses its own
// angles because the third-person stock rotates about the clavicle.
export const handling = {
  ar: {
    take: "ak",
    carry: [0.051, 0.035, 0.065, 0.88, 0.2, -0.32],
    shoulder: [0.79, 0.3, -0.36],
    kick: 0.17,
    power: 1,
    tilt: 0.96,
    reload: [0.14, 0.226, 0.4, 0.51, 0.624, 0.8, 0.92],
  },
  sak: {
    take: "sak",
    carry: [0.035, 0.022, 0.055, 0.66, 0.3, -0.45],
    shoulder: [0.62, 0.36, -0.39],
    kick: 0.142,
    power: 0.78,
    tilt: 0.77,
    reload: [0.12, 0.216, 0.383, 0.496, 0.621, 0.78, 0.9],
  },
  smg: {
    take: "vector",
    carry: [0.031, 0.026, 0.063, 0.33, 0.51, -0.54],
    shoulder: [0.43, 0.47, -0.45],
    kick: 0.109,
    power: 0.5,
    tilt: 0.58,
    reload: [0.1, 0.211, 0.357, 0.47, 0.616, 0.755, 0.889],
  },
  sniper: {
    take: "locus",
    carry: [0.069, 0.019, 0.069, -0.212, 0.57, 0.29],
    shoulder: [-0.14, 0.41, 0.2],
    kick: 0.32,
    power: 1.58,
    tilt: 0.68,
    reload: [0.135, 0.224, 0.422, 0.52, 0.622, 0.805, 0.932],
  },
  lmg: {
    take: "mk",
    carry: [0.062, -0.005, 0.047, -0.09, 0.49, 0.21],
    shoulder: [0.067, 0.36, 0.15],
    kick: 0.207,
    power: 1.17,
    tilt: 0.49,
    reload: [0.157, 0.227, 0.407, 0.518, 0.625, 0.77, 0.91],
  },
  minimi: {
    take: "m249",
    carry: [0.038, -0.005, 0.028, -0.045, 0.44, 0.12],
    shoulder: [0.094, 0.31, 0.115],
    kick: 0.185,
    power: 1.05,
    tilt: 0.53,
    reload: [0.168, 0.228, 0.393, 0.501, 0.625, 0.79, 0.92],
  },
};
const sat = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => MathUtils.smoothstep(x, 0, 1);
function mixTrack(out, track, t, amount) {
  const f = sat(t) * (track.length - 1);
  const i = Math.min(Math.floor(f), track.length - 2);
  const a = track[i],
    b = track[i + 1],
    u = f - i;
  for (let c = 1; c < a.length; c++)
    out[c] += (a[c] + u * (b[c] - a[c])) * 0.001 * amount;
  return (a[0] + u * (b[0] - a[0])) * 0.001;
}
// Retiming is piecewise to keep the captured belt reach, magazine insertion
// and fore-end return in sync with each magazine and charging mechanism.
const source = [
  0,
  5 / 66,
  10 / 66,
  22 / 66,
  30 / 66,
  40 / 66,
  48 / 66,
  58 / 66,
  1,
];
function resample(phase, markers) {
  let i = 0;
  while (i < markers.length && markers[i] < phase) i++;
  const start = markers[i - 1] ?? 0,
    end = markers[i] ?? 1;
  return MathUtils.lerp(
    source[i],
    source[i + 1],
    sat((phase - start) / (end - start)),
  );
}
// Observe replicated slot changes without changing the authoritative fire
// delay or resurrecting an old kit on respawn, spectator or replay cuts.
export function exchange(state, p, key, clock) {
  const change = state.key !== key || state.slot !== p.slot;
  const reset =
    state.id !== p.id ||
    !state.k ||
    clock < state.last ||
    clock - state.last > 0.42 ||
    !p.hp;
  if (change || reset) {
    state.from = reset ? null : state.k;
    state.start = clock;
    state.key = key;
    state.id = p.id;
    state.slot = p.slot;
    state.k = { ...p.k };
  }
  state.last = clock;
  if (!state.from) return p;
  const u = (clock - state.start) / 0.32;
  if (u >= 1 || p.action > 0 || p.reload || p.slash || p.cook) {
    state.from = null;
    return p;
  }
  const lower = u < 0.39;
  const part = lower ? u / 0.39 : (u - 0.39) / 0.61;
  return {
    ...p,
    k: lower ? state.from : p.k,
    lower,
    part,
    ads: (p.ads || 0) * (lower ? 1 - ease(part) : ease(part)),
    sprint: 0,
  };
}

export function performancePose(p, key, age = 1) {
  const spec = handling[key] || handling.ar;
  const { take, kick, power, tilt } = spec;
  const v = new Float32Array(15);
  const raw = sat(p.ads || 0);
  let aim = raw;
  if (raw > 0 && raw < 1) {
    const rise = mixTrack(v, takes[take + "Aim"], raw, 0.87);
    aim = 0.43 * ease(raw) + 0.57 * rise;
  }
  const phase = p.reload ? sat(1 - p.reload / tuneWeapon(p.k).reload) : 0;
  const charge = phase > 0 ? Math.sin(phase * Math.PI) : 0;
  if (phase) {
    mixTrack(v, takes.change, resample(phase, spec.reload), tilt);
    if (key === "minimi" || key === "lmg") {
      mixTrack(v, takes.check, phase, 0.57);
    }
  }
  const fire = age >= 0 && age < kick && !p.reload;
  if (fire)
    mixTrack(
      v,
      takes[take + "Fire"],
      age / kick,
      power * (p.pose === 2 ? 0.18 : 1),
    );
  let swap = 0;
  if (p.part !== undefined) {
    const track = takes[take + (p.lower ? "Lower" : "Draw")];
    const t = 0.64 * mixTrack(v, track, p.part, 1) + 0.36 * ease(p.part);
    swap = p.lower ? t : 1 - t;
  }
  // A restrained handoff with the old stock leaving before the new one
  // rises. The solver continues to hold both palms throughout the swap.
  const run =
    sat(p.sprint || 0) * (1 - raw) * (p.reload || p.cook || p.slash ? 0 : 1);
  const seq = p.seq || 0;
  const step = Math.sin(seq),
    bounce = Math.sin(2 * seq + 0.45);
  const c = spec.carry,
    heavy = key === "lmg" || key === "minimi" || key === "sniper";
  const amp = heavy ? 0.57 : key === "smg" ? 1.12 : 1;
  const roll = (heavy ? 1 : -1) * run * 0.046 * step * amp;
  return {
    v,
    spec,
    aim,
    run,
    swap,
    phase,
    x:
      0.021 * v[1] +
      0.014 * v[13] * charge +
      run * (c[0] + 0.019 * step * amp) -
      0.035 * swap,
    y:
      0.03 * v[2] +
      0.013 * v[14] * charge +
      run * (c[1] + 0.014 * bounce * amp) -
      0.395 * swap,
    z: 0.037 * v[3] + run * c[2] + 0.05 * swap,
    pitch:
      0.081 * v[4] +
      0.026 * v[2] +
      run * (c[3] + 0.052 * bounce * amp) -
      0.52 * swap,
    yaw: 0.065 * v[5] + run * c[4] - 0.235 * swap,
    roll: 0.122 * v[6] + roll + run * c[5] + 0.49 * swap,
    elbowR: 0.26 * v[7] + 0.095 * run,
    elbowL: 0.29 * v[8] - 0.075 * run,
    chest: 0.055 * v[9] - 0.081 * swap,
    head: 0.083 * v[10] - 0.055 * swap,
    release: 0.12 * v[11] * charge,
    curl: fire ? 0.22 * Math.abs(v[12]) : 0,
  };
}
export function applyView(g, pose, motion) {
  const a = motion * 0.01;
  // Mechanical action and weapon clearance remain visible at zero sway.
  const f = MathUtils.lerp(0.36, 1, a);
  const physical = pose.run || pose.swap || pose.phase ? 1 : f;
  g.position.x += pose.x * physical;
  g.position.y += pose.y * physical;
  g.position.z += pose.z * physical;
  g.rotation.x += pose.pitch * physical;
  g.rotation.y += pose.yaw * physical;
  g.rotation.z += pose.roll * physical;
  g.grips && (g.grips.performance = pose);
}
