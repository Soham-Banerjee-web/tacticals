import { materialAt } from "./surface.js";
import { districts, ridge } from "./districts.js";
export const maps = [
    "Killhouse",
    "Highrise Rooftop",
    "Desert Canal Outpost",
    "Pine Ridge Airfield",
    "Mill Creek",
    "Arctic Station",
    "Lakewatch",
    "Neon Exchange",
    "Ash Quarter",
  ],
  types = [
    "Close quarters",
    "Vertical",
    "Long range",
    "Woodland",
    "Street combat",
    "Polar",
    "Shoreline",
    "Night ops",
    "Ruins",
  ];
export const weapons = [
  {
    name: "AK-47",
    type: "Assault Rifle",
    mag: 30,
    rpm: 700,
    dmg: 32,
    kick: 0.016,
    ads: 6,
  },
  {
    name: "KRISS Vector",
    type: "SMG",
    mag: 32,
    rpm: 960,
    dmg: 24,
    kick: 0.012,
    ads: 8,
  },
  {
    name: "Locus Demonic",
    type: "Sniper Rifle",
    mag: 6,
    rpm: 55,
    dmg: 90,
    kick: 0.068,
    ads: 3.7,
  },
  {
    name: "MK-62",
    type: "LMG",
    mag: 65,
    rpm: 560,
    dmg: 38,
    kick: 0.022,
    ads: 4,
  },
];
const support = {
  ...weapons[3],
  name: "M249",
  mag: 80,
  dmg: 32,
  rpm: 745,
  kick: 0.0175,
  ads: 3.65,
};
export const spec = (k) => (k.w === 3 && k.minimi ? support : weapons[k.w]);
export const kit = () => ({
  w: 0,
  sak: 0,
  brake: 0,
  operator: 0,
  optic: 1,
  mods: [true, false, false, false],
  skin: 0,
  gren: 0,
});
export const cap = (p) => Math.ceil(spec(p.k).mag * (p.k.mods[2] ? 1.5 : 1));
export const clamp = (x, l, h) => Math.max(l, Math.min(h, x)),
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z),
  vec = (x, y, z) => ({ x, y, z }),
  add = (o, d, t) => vec(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t),
  eye = (p) => vec(p.x, p.y + p.h - 0.14, p.z),
  dir = (p) =>
    vec(
      Math.sin(p.yaw) * Math.cos(p.pitch),
      Math.sin(p.pitch),
      -Math.cos(p.yaw) * Math.cos(p.pitch),
    );
export function layout(id) {
  const boxes = [],
    X = [17, 21, 28, 34, 27, 28, 31, 24, 26][id],
    Z = [21, 23, 41, 41, 31, 34, 36, 30, 32][id];
  function block(x, z, w, d, h, kind = "wall", base = 0) {
    boxes.push({ x, z, w, d, h, kind, base });
  }
  for (let s of [-1, 1]) {
    block(s * (X + 0.25), 0, 0.5, Z * 2 + 1, id === 1 ? 1 : 3, "edge");
    block(0, s * (Z + 0.25), X * 2, 0.5, id === 1 ? 1 : 3, "edge");
    if (id === 0) {
      block(10 * s, 6 * s, 4, 11, 3, "cargo");
      block(5 * s, -8 * s, 7, 0.45, 3.6);
      block(8 * s, -11 * s, 0.45, 6, 3.6);
      block(-12 * s, -6 * s, 4, 2, 1.45, "crate");
      block(s * 3.3, s * 3, 3, 0.5, 2.7);
      block(s * 2, s * 1, 0.45, 4.5, 2.7);
      block(0, 13 * s, 3.5, 2, 1.25, "crate");
      block(-12 * s, 14 * s, 4, 3, 2.8, "cargo");
      block(-5 * s, 5 * s, 2, 2, 1.65, "crate");
      block(s * 13, -1 * s, 3, 0.5, 2.2);
      block(s * 6, s * 15, 2, 2, 2, "crate");
    } else if (id === 1) {
      block(s * 12, 0, 9, 17, 3, "roof");
      for (let j = 0; j < 12; j++)
        for (let a of [-1, 1])
          block(s * 12, a * (14.25 - j * 0.5), 4, 0.5, 0.25 * (j + 1), "step");
      block(s * 14, s * 3, 3, 4, 2.3, "vent", 3);
      block(s * 9, -s * 5, 2, 2, 1.35, "crate", 3);
      block(s * 3, s * 8, 4, 4, 2.4, "vent");
      block(-s * 16, s * 17, 5, 3, 2, "vent");
      block(s * 5, -15 * s, 4, 0.6, 1.5);
      block(-s * 4, s * 2, 2, 3, 1.2, "crate");
    } else if (id === 2) {
      for (let j = 0; j < 4; j++) {
        block(
          s * (j % 2 ? 18 : 11),
          s * (-26 + j * 16),
          j % 2 ? 8 : 5,
          6,
          j % 2 ? 4.6 : 3,
          "sand",
        );
        block(s * (j % 2 ? 9 : 21), s * (-24 + j * 16), 3, 2, 1.55, "crate");
      }
      block(s * 16, s * 32, 8, 3, 3, "cargo");
      block(s * 6, -s * 14, 2, 4, 1.15, "sand");
      block(s * 7, s * 14, 3, 2, 1.6, "crate");
      block(s * 22, -s * 8, 4, 2, 1.3, "crate");
    }
  }
  if (id >= 3) districts(id, block, boxes, X, Z);
  if (id === 1) block(0, 0, 15, 4, 0.35, "bridge", 2.65);
  const spawns = [
    [-X + 2, Z - 3],
    [X - 2, -Z + 3],
    [X - 2, Z - 3],
    [-X + 2, -Z + 3],
    [-4, Z - 2],
    [4, -Z + 2],
    [-X + 1, 3],
    [X - 1, -3],
    [4, Z - 2],
    [-4, -Z + 2],
    [-X * 0.59, Z - 1.55],
    [X * 0.59, -Z + 1.55],
    [X * 0.59, Z - 1.55],
    [-X * 0.59, -Z + 1.55],
  ];
  if (id >= 3) {
    // Put the point man near the road and preserve paired team spawns.
    for (const [a, b] of [
      [0, 4],
      [1, 5],
    ])
      [spawns[a], spawns[b]] = [spawns[b], spawns[a]];
    spawns[0][0] = id === 3 ? -1.3 : 1.6;
    spawns[1][0] = -spawns[0][0];
  }
  // Reproducible on every peer. Keep the centre channels, bridges, stairs,
  // spawn clearances and a pedestrian gap around every new footprint open.
  const m = { id, boxes, X, Z, spawns };
  let state = 9813 + id * 19;
  const random = () =>
    (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const [key, width, depth, h] of [
    ["vehicle", 4.3, 2.14, 1.6],
    ["barrier", 4.2, 0.54, 0.84],
    ["barrel", 0.8, 0.8, 0.95],
    ["crate", 1.28, 1.2, 1.2],
  ]) {
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 180; j++) {
        const side = random() > 0.5;
        const [w, d] = side ? [depth, width] : [width, depth];
        const x =
          sign * (side ? X - w / 2 - 0.23 : 3 + random() * (X - w / 2 - 3.3));
        const z =
          sign *
          (random() > 0.5 ? -1 : 1) *
          (side ? 3 + random() * (Z - d / 2 - 3.3) : Z - d / 2 - 0.23);
        if (X - Math.abs(x) - w / 2 < 2.2 && Z - Math.abs(z) - d / 2 < 2.2)
          continue;
        if (
          Math.abs(x) - w / 2 < (id === 2 ? 5.2 : 2.15) ||
          Math.abs(z) - d / 2 < 2.1
        )
          continue;
        if (
          spawns.some(
            ([sx, sz]) =>
              Math.hypot(
                Math.max(0, Math.abs(x - sx) - w / 2),
                Math.max(0, Math.abs(z - sz) - d / 2),
              ) < 2.15,
          )
        )
          continue;
        if (
          boxes.some(
            (b) =>
              b.kind !== "edge" &&
              Math.abs(b.x - x) < (b.w + w) / 2 + 1.45 &&
              Math.abs(b.z - z) < (b.d + d) / 2 + 1.45,
          )
        )
          continue;
        const base = ground(m, x, z);
        if (
          ![-1, 1].every((i) =>
            [-1, 1].every(
              (k) => ground(m, x + (i * w) / 2, z + (k * d) / 2) === base,
            ),
          )
        )
          continue;
        block(x, z, w, d, h, "prop", base);
        Object.assign(boxes.at(-1), { key, side, sign });
        break;
      }
    }
  }
  return m;
}
export function floor(m, x, z) {
  if (m.id === 3) return ridge(x, z);
  return m.id === 2 &&
    Math.abs(x) < 4 &&
    Math.min(...[-29, 0, 29].map((v) => Math.abs(v - z))) > 2.6
    ? -0.31
    : 0;
}
function overlap(b, x, z, r) {
  return Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r;
}
export function ground(m, x, z, y = 100) {
  let g = floor(m, x, z);
  for (let b of m.boxes)
    if (overlap(b, x, z, 0.001) && b.base + b.h <= y)
      g = Math.max(g, b.base + b.h);
  return g;
}
export function rayBox(o, d, b, r = 0) {
  let lo = 0,
    hi = 1e4,
    axis = "y";
  for (const a of ["x", "y", "z"]) {
    let mid = a === "y" ? b.base + b.h * 0.5 : b[a],
      delta = (a === "x" ? b.w : a === "y" ? b.h : b.d) * 0.5 + r;
    if (Math.abs(d[a]) < 1e-7) {
      if (Math.abs(o[a] - mid) > delta) return null;
      continue;
    }
    let n = (mid - Math.sign(d[a]) * delta - o[a]) / d[a],
      f = (mid + Math.sign(d[a]) * delta - o[a]) / d[a];
    if (n > lo) {
      lo = n;
      axis = a;
    }
    hi = Math.min(hi, f);
    if (hi < lo) return null;
  }
  return { t: lo, axis };
}
export function cast(m, o, d, t = 150, r = 0) {
  let axis = "y",
    box = null;
  if (m.id === 3 && (o.y - r < 1.75 || o.y + d.y * t - r < 1.75)) {
    // Limit ground intersection work to the height band occupied by the hills.
    const delta = (u) =>
      o.y + u * d.y - r - ridge(o.x + u * d.x, o.z + u * d.z);
    let u = 0,
      gap = delta(0);
    for (let i = 0; i < 80 && u < t; i++) {
      if (gap < -0.00001) break;
      if (d.y >= 0 && o.y + u * d.y - r > 1.75) break;
      const prev = u;
      u += Math.max(0.15, gap / (0.55 + Math.abs(d.y)));
      gap = delta(u);
      if (gap <= 0) {
        let lo = prev,
          hi = u;
        for (let j = 0; j < 9; j++) {
          const h = (lo + hi) * 0.5;
          if (delta(h) > 0) lo = h;
          else hi = h;
        }
        t = Math.min(t, hi);
        break;
      }
    }
  } else if (d.y < 0) {
    let a = (r - o.y) / d.y,
      v = add(o, d, a);
    a += floor(m, v.x, v.z) / d.y;
    if (a >= 0 && a < t) t = a;
  }
  for (let b of m.boxes) {
    const h = rayBox(o, d, b, r);
    if (h && h.t < t) {
      t = h.t;
      axis = h.axis;
      box = b;
    }
  }
  return { t, axis, box, point: add(o, d, t) };
}
export function region(p, o, d, t) {
  let hit = null;
  for (const [name, mul, low, top, w] of [
    ["head", 2, 0.805, 1, 0.365],
    ["torso", 1.15, 0.49, 0.805, 0.49],
    ["limbs", 0.85, 0.45, 0.78, 0.74],
    ["limbs", 0.85, 0, 0.49, 0.46],
  ]) {
    const h = rayBox(o, d, {
      x: p.x,
      z: p.z,
      w,
      d: name === "limbs" ? 0.31 : 0.4,
      base: p.y + p.h * low,
      h: p.h * (top - low),
    });
    if (h && h.t < t) {
      t = h.t;
      hit = { name, mul, t };
    }
  }
  // A prone operator extends behind the camera even when a wall limits leg rotation.
  if (p.pose === 2 && p.h < 1.2) {
    const mix = clamp((1.2 - p.h) / 0.58, 0, 1);
    for (const r of [0.35, 0.67, 0.96, 1.18]) {
      const a = r * mix;
      const h = rayBox(o, d, {
        x: p.x - a * Math.sin(p.legYaw),
        z: p.z + a * Math.cos(p.legYaw),
        w: 0.42,
        d: 0.42,
        base: p.y + 0.04,
        h: (r < 0.7 ? 0.42 : 0.32) * mix,
      });
      if (h && h.t < t) {
        t = h.t;
        hit =
          r < 0.7
            ? { name: "torso", mul: 1.15, t }
            : { name: "limbs", mul: 0.85, t };
      }
    }
  }
  return hit;
}
export function clear(m, a, b) {
  let l = dist(a, b);
  return (
    l < 0.01 ||
    cast(m, a, vec((b.x - a.x) / l, (b.y - a.y) / l, (b.z - a.z) / l), l).t >=
      l - 0.001
  );
}
// Follow three points behind the shoulders. A wall may stop the legs
// rotating while the viewpoint continues turning.
export function proneSpace(m, p, x = p.x, z = p.z, yaw = p.yaw) {
  for (const length of [0.38, 0.79, 1.18]) {
    const u = x - Math.sin(yaw) * length,
      v = z + Math.cos(yaw) * length;
    if (Math.abs(u) > m.X - 0.24 || Math.abs(v) > m.Z - 0.24) return false;
    if (
      m.boxes.some(
        (b) =>
          overlap(b, u, v, 0.24) &&
          b.base < p.y + 0.55 &&
          b.base + b.h > p.y + 0.32,
      )
    )
      return false;
  }
  return true;
}
function move(m, p, x, z, dy) {
  if (
    p.pose === 2 &&
    dy === undefined &&
    (x !== p.x || z !== p.z) &&
    !proneSpace(m, p, x, z, p.legYaw)
  )
    return false;
  if (Math.abs(x) > m.X - 0.36 || Math.abs(z) > m.Z - 0.36) return false;
  let bottom = floor(m, x, z),
    top = 100,
    step = p.grounded ? 0.32 : 0.005;
  for (let b of m.boxes)
    if (overlap(b, x, z, 0.36)) {
      if (b.base + b.h <= p.y + step) bottom = Math.max(bottom, b.base + b.h);
      else if (b.base >= p.y + p.h - 0.001) top = Math.min(top, b.base);
      else return false;
    }
  if (top - bottom < p.h) return false;
  p.x = x;
  p.z = z;
  if (dy !== undefined) {
    p.y = clamp(p.y + dy, bottom, top - p.h);
    p.grounded = p.y <= bottom + 0.0001;
    if (p.grounded || p.y + p.h >= top) p.vy = 0;
  } else if (p.y < bottom || (m.id === 3 && p.grounded && p.y - bottom < 0.06))
    p.y = bottom;
  return true;
}
// Choose a physically clear route before committing to traversal. A narrow rail
// can be cleared in one motion. For deep cover, settle on the leading edge.
function planVault(m, p) {
  const f = vec(Math.sin(p.yaw), 0, -Math.cos(p.yaw));
  const probe = vec(p.x, p.y + 0.45, p.z);
  const h = cast(m, probe, f, 1.32);
  const b = h.box;
  if (!b || b.kind === "edge" || h.axis === "y") return null;
  const ledge = b.base + b.h;
  if (ledge - p.y < 0.45 || ledge - p.y > 1.58) return null;
  const apex = ledge + 0.09;
  // Vertical sections must be clear across the entire player footprint.
  const vertical = (x, z, y) =>
    !m.boxes.some(
      (o) =>
        overlap(o, x, z, 0.36) &&
        o.base + o.h > y + 0.001 &&
        o.base < apex + 1.8,
    );
  if (!vertical(p.x, p.z, p.y)) return null;
  // Test the horizontal sweep against boxes expanded by the actor radius.
  let reach = 2.85;
  for (const o of m.boxes) {
    if (o.base + o.h <= apex || o.base >= apex + 1.8) continue;
    const hit = rayBox(vec(p.x, apex, p.z), f, {
      x: o.x,
      z: o.z,
      w: o.w + 0.72,
      d: o.d + 0.72,
      base: apex - 0.2,
      h: 0.4,
    });
    if (hit) reach = Math.min(reach, hit.t - 0.02);
  }
  const far = Math.min(
    ...["x", "z"].map((k) =>
      Math.abs(f[k]) < 1e-6
        ? Infinity
        : (b[k] -
            p[k] +
            Math.sign(f[k]) * ((k === "x" ? b.w : b.d) / 2 + 0.42)) /
          f[k],
    ),
  );
  for (const [span, over] of [
    [far, true],
    [h.t + 0.42 / Math.abs(f[h.axis]), false],
  ]) {
    if (span > reach) continue;
    const { x, z } = add(p, f, span);
    if (Math.abs(x) > m.X - 0.38 || Math.abs(z) > m.Z - 0.38) continue;
    const y = ground(m, x, z, apex);
    if (over ? Math.abs(y - p.y) > 0.43 : Math.abs(ledge - y) > 0.001) continue;
    if (!vertical(x, z, y)) continue;
    return {
      from: vec(p.x, p.y, p.z),
      to: vec(x, y, z),
      apex,
      t: 0,
      duration: 0.34 + 0.076 * span + 0.07 * (ledge - p.y),
    };
  }
  return null;
}
function vaultStep(match, p, dt) {
  const a = p.traversal;
  const t = (a.t = Math.min(1, a.t + dt / a.duration));
  function ease(x) {
    const u = clamp(x, 0, 1);
    return u * u * (3 - 2 * u);
  }
  const u = ease((t - 0.32) / 0.38);
  p.x = a.from.x + (a.to.x - a.from.x) * u;
  p.z = a.from.z + (a.to.z - a.from.z) * u;
  p.y =
    a.from.y +
    (a.apex - a.from.y) * ease(t / 0.32) +
    (a.to.y - a.apex) * ease((t - 0.7) / 0.3);
  p.vault = Math.sin(Math.PI * t);
  p.roll = 0.075 * p.vault;
  p.motion = 0;
  p.ads = Math.max(0, p.ads - dt * 9);
  p.sprinting = false;
  p.sprint *= Math.exp(-16 * dt);
  if (t === 1) {
    p.vault = p.roll = 0;
    p.traversal = null;
    p.grounded = true;
    p.landing = 0.28;
    p.fallOrigin = p.y;
    match.noise(p, 16);
    match.event("land", p, { pos: eye(p) });
  }
}
const streaks = {
  3: "Recon UAV",
  5: "Precision Airstrike",
  7: "Tactical Drone Strike",
};
export const levels = [
  {
    reaction: 0.91,
    spread: 0.1,
    pace: 3.5,
    damage: 0.39,
    hearing: 0.69,
    grenade: 0.14,
  },
  {
    reaction: 0.55,
    spread: 0.054,
    pace: 2.44,
    damage: 0.53,
    hearing: 1,
    grenade: 0.32,
  },
  {
    reaction: 0.29,
    spread: 0.028,
    pace: 1.76,
    damage: 0.7,
    hearing: 1.32,
    grenade: 0.52,
  },
];
const lmgX = [
  0.18, 0.24, 0.38, 0.52, 0.36, 0.12, -0.14, -0.42, -0.55, -0.46, -0.26, -0.05,
  0.11, 0.29, 0.46, 0.39, 0.24, 0.06, -0.15, -0.31,
];
const lmgY = [
  1.16, 1.08, 1, 0.94, 0.89, 0.86, 0.84, 0.78, 0.75, 0.71, 0.69, 0.67, 0.69,
  0.72, 0.69, 0.66, 0.65, 0.66, 0.67, 0.66,
];
export function recoil(p, shot) {
  const w = spec(p.k),
    k =
      w.kick *
      tuneWeapon(p.k).kick *
      (p.k.mods[0] ? 0.68 : 1) *
      (p.pose === 2 ? 0.05 : p.pose === 1 && !p.slide ? 0.74 : 1);
  const i = shot % 12,
    j = shot < 20 ? shot : 8 + ((shot - 20) % 12);
  const drift =
    p.k.w === 3
      ? lmgX[j]
      : [0.14, 0.2, 0.44, 0.55, 0.18, -0.35, -0.67, -0.5, -0.1, 0.3, 0.56, 0.2][
          i
        ];
  return {
    x: k * drift * (p.k.mods[1] ? 0.52 : 1),
    y: k * (p.k.w === 3 ? lmgY[j] : i < 4 ? 1 : 0.74),
  };
}
export function spread(p, level = levels[1]) {
  return (
    (p.bot ? level.spread : (1 - p.ads) * 0.022 + 0.001) *
    (p.k.mods[1] ? 0.66 : 1) *
    tuneWeapon(p.k).cone *
    (p.pose === 2 ? 0.27 : p.pose === 1 && !p.slide ? 0.65 : 1)
  );
}
// Shared stat model. Distances in metres, durations in seconds, angles in radians.
export function tuneWeapon(k) {
  const base = spec(k),
    [brake, grip, mag, quick] = k.mods;
  const heavy = k.barrel === 1,
    short = k.barrel === 2,
    steady = k.stockType === 1,
    light = k.stockType === 2;
  const reload =
    (base === support ? 3.85 : reloadTimes[k.w]) *
    (mag ? 1.13 : 1) *
    (k.skill === 1 ? 0.81 : 1);
  const speed =
    1 -
    (k.rear === 1 ? 0.04 : 0) -
    0.04 * grip -
    0.04 * mag -
    0.06 * heavy +
    0.04 * short +
    0.07 * light -
    0.035 * steady -
    0.05 * !!k.overkill;
  const ads =
    base.ads *
    (brake && k.brake === 2 ? 0.9 : 1) *
    (k.rear === 2 ? 1.15 : 1) *
    (quick ? 1.52 : 1) *
    (heavy ? 0.92 : short ? 1.08 : 1) *
    (light ? 1.11 : steady ? 0.93 : 1) *
    (k.optic >= 2 ? 0.87 : 1) *
    (k.skill === 1 ? 0.93 : 1);
  const range =
    [31, 19, 80, 43][k.w] *
    (heavy ? 1.31 : short ? 0.74 : 1) *
    (brake ? (k.brake === 2 ? 0.87 : 0.94) : 1);
  const kick =
    (k.rear === 1 ? 0.87 : k.rear === 2 ? 1.09 : 1) *
    (heavy ? 0.85 : short ? 1.15 : 1) *
    (steady ? 0.88 : light ? 1.17 : 1) *
    (quick ? 1.06 : 1) *
    (brake && k.brake ? (k.brake === 2 ? 1.32 : 1.09) : 1);
  const cone =
    (k.laser === 1 ? 0.7 : k.laser === 2 ? 0.86 : 1) *
    (short ? 0.9 : 1) *
    (k.skill === 2 ? 1.1 : 1);
  const delay =
    (k.laser === 2 ? 0.64 : k.laser === 1 ? 1.18 : 1) *
    [0.11, 0.065, 0.21, 0.16][k.w] *
    (k.skill === 2 ? 0.65 : 1);
  const sway =
    (light ? 1.4 : steady ? 0.7 : 1) *
    (quick ? 1.23 : 1) *
    (brake && k.brake ? 0.72 : 1);
  return { speed, ads, kick, range, cone, delay, sway, reload };
}
export function stats(k) {
  const t = tuneWeapon(k),
    p = { k, ads: 0, pose: 0 };
  return [
    spec(k).dmg,
    spec(k).rpm,
    100 * (1 - spread(p)),
    4.7 * t.speed,
    t.range,
    1000 * recoil(p, 0).y,
    1000 / t.ads,
    t.reload,
    cap(p),
    1000 * t.delay,
    1000 * spread(p),
    3.2 * t.sway,
    1000 * Math.abs(recoil(p, 0).x),
  ];
}
export function activate(p, i) {
  if (!p.slots) return;
  p.slot = i ? 1 : 0;
  p.k = p.slots[p.slot];
}
export class Match {
  constructor(id, k, guest = null, settings = {}) {
    this.mode = ["domination", "hardpoint"].includes(settings.mode)
      ? settings.mode
      : null;
    this.teams =
      !!this.mode ||
      (guest ? settings.party === true : settings.mode === "tdm");
    this.regen = [0, 8, 16, 25].includes(settings.regen) ? settings.regen : 16;
    this.delay = [2, 4, 6, 8].includes(settings.regenDelay)
      ? settings.regenDelay
      : 4;
    this.maxHP = [100, 125, 150].includes(settings.maxHP)
      ? settings.maxHP
      : 125;
    this.range = !guest && settings.mode === "range";
    this.duration = [60, 180, 300, 600].includes(settings.duration)
      ? settings.duration
      : 300;
    this.limit = [10, 20, 30, 60].includes(settings.limit)
      ? settings.limit
      : this.teams
        ? 50
        : 15;
    this.level = levels[settings.difficulty] || levels[1];
    this.score = [0, 0];
    this.noises = [];
    this.contacts = [new Map(), new Map()];
    this.tactics = { relays: 0, evades: 0, bursts: 0, resupply: 0 };

    this.decisions = {
      cover: 0,
      flank: 0,
      heard: 0,
      grenades: 0,
      crouch: 0,
      strafe: 0,
    };
    const guests = Array.isArray(guest) ? guest : guest ? [guest] : [];
    const humans = guests.length + 1;
    const count = guest
      ? Math.max(humans, Math.min(12, settings.fill || 0))
      : this.range
        ? 6
        : this.teams
          ? 2 * (settings.size || 6)
          : (settings.bots || 5) + 1;
    const teams = [0, 0];
    if (count > 12) throw new RangeError("Too many players");
    this.m = layout(id);
    this.sites = [];
    this.tick = 0;
    if (this.mode) {
      const m = this.m;
      route(m, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
      const points = Array.from(m.grid.values());
      for (const [i, z] of [0.48, 0, -0.48].entries()) {
        let best = Infinity,
          chosen;
        for (const a of points) {
          if (a.n.length < 3 || Math.abs(a.y - floor(m, a.x, a.z)) > 0.1)
            continue;
          const cost =
            Math.hypot(
              a.x - (i === 1 ? 0 : (i === 0 ? -1 : 1) * m.X * 0.15),
              a.z - m.Z * z,
            ) +
            2 * (4 - a.n.length);
          if (cost < best) {
            chosen = a;
            best = cost;
          }
        }
        const { x, y, z: depth } = chosen;
        this.sites.push({
          x,
          y,
          z: depth,
          name: "ABC"[i],
          owner: -1,
          active: this.mode === "domination" || i === 1,
          progress: 0,
          contested: false,
        });
      }
    }
    this.t = 0;
    this.events = [];
    this.bombs = [];
    this.strikes = [];
    this.players = [];
    this.over = false;
    this.uid = 0;
    for (let i = 0; i < count; i++) {
      let p = {
        id: i,
        team: this.teams ? i % 2 : i,
        name: (guest
          ? ["HOST", ...guests.map((_, j) => "GUEST " + (j + 1))]
          : [
              "YOU",
              "KITE",
              "NOVA",
              "HAVOC",
              "VEX",
              "ONYX",
              "DUNE",
              "ECHO",
              "ASH",
              "PIKE",
              "RAVEN",
              "LUX",
            ])[i],
        bot: i >= humans,
        shots: 0,
        hits: 0,
        dealt: 0,
        assists: 0,
        contributors: {},
        k: structuredClone(
          i
            ? guests[i - 1] || {
                ...kit(),
                operator: i % 3,
                sak: +(i % 8 === 4),
                w: i % 4,
                gren: +(i % 3 === 0),
              }
            : k,
        ),
        kills: 0,
        deaths: 0,
      };
      if (p.k.second) {
        const { second, ...primary } = p.k;
        p.slots = [
          primary,
          {
            ...second,
            gren: primary.gren,
            operator: primary.operator,
            overkill: primary.overkill,
          },
        ];
        activate(p, 0);
      }
      if (guest && this.teams) {
        p.team =
          i < humans ? +(settings.sides?.[i] === 1) : +(teams[1] < teams[0]);
        if (teams[p.team] >= 6) p.team = 1 - p.team;
      }
      const seat = this.teams ? teams[p.team]++ * 2 + p.team : i;
      p.assignment = this.teams ? Math.floor(seat / 2) : i;
      if (p.bot && !this.range) {
        // Mirror the equipment distribution across the teams, including
        // public lobbies where the human seats may belong to either side.
        const slot = p.assignment % 6;
        p.k.w = [0, 1, 3, 2, 0, 3][slot];
        p.k.sak = +(slot === 4);
        p.k.minimi = +(slot === 5);
        p.k.optic = p.k.w === 2 ? 2 : 1;
        p.k.gren = +(slot === 1 || slot === 4);
      }
      this.players.push(p);
      this.spawn(
        p,
        this.teams ? [0, 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13][seat] : i,
      );
    }
  }
  allies(p, q) {
    return this.teams && p !== q && p.team === q.team;
  }
  noise(p, radius) {
    this.noises.push({ id: p.id, x: p.x, y: p.y, z: p.z, t: this.t, radius });
  }
  spawn(p, n) {
    if (n === undefined) {
      let best = -1;
      this.m.spawns.forEach(([x, z], i) => {
        if (this.teams && z * (p.team ? -1 : 1) < 0) return;
        if (
          this.players.some(
            (a) => a !== p && a.hp > 0 && Math.hypot(a.x - x, a.z - z) < 1.3,
          )
        )
          return;
        let v =
          Math.min(
            150,
            ...this.players
              .filter((a) => a.hp > 0 && a !== p)
              .map((a) => Math.hypot(a.x - x, a.z - z)),
          ) +
          Math.random() * 4;
        if (v > best) {
          best = v;
          n = i;
        }
      });
    }
    activate(p, 0);
    p.contributors = {};
    p.raise = 0;
    const [x, z] = this.m.spawns[n ?? p.team];
    Object.assign(p, {
      x,
      z,
      y: ground(this.m, x, z),
      yaw:
        !this.teams && this.m.id === 0 && Math.abs(x) > 14 && Math.abs(z) > 14
          ? Math.sign(-x) * (z > 0 ? 1.41 : Math.PI - 1.41)
          : Math.atan2(-x, z),
      pitch: 0,
      h: 1.8,
      hp: this.maxHP,
      vy: 0,
      mx: 0,
      mz: 0,
      vault: 0,
      traversal: null,
      trigger: false,
      queued: null,
      grounded: true,
      jumpBuffer: 0,
      ledgeGrace: 0,
      reserves: {},
      ammo: cap(p),
      stock: cap(p) * 4,
      reload: 0,
      cd: 0,
      streak: 0,
      uav: 0,
      air: false,
      drone: false,
      slash: 0,
      cook: 0,
      grenades: 2,
      ads: 0,
      burst: 0,
      slide: 0,
      standAfterSlide: false,
      pose: 0,
      lowTime: 0,
      sprinting: false,
      sprint: 0,
      stamina: 100,
      winded: false,
      recover: 0,
      dip: 0,
      landing: 0,
      roll: 0,
      legYaw: 0,
      blocked: 0,
      fallOrigin: ground(this.m, x, z),
      stride: 0,
      motion: 0,
      target: null,
      memory: null,
      expires: 0,
      visible: false,
      goal: null,
      task: "",
      until: 0,
      damageSource: null,
      burstEnd: 0,
      burstStart: 0,
      throwAt: this.t + 2.2,
      heard: null,
      aim: 0,
      last: -10,
      respawn: 0,
      action: 0,
      inv: this.t ? 1.3 : 0,
      path: null,
      next: 0,
      seq: 0,
      returnX: 0,
      returnY: 0,
      prevYaw: 0,
      prevPitch: 0,
      rx: 0,
      ry: 0,
    });
  }
  event(type, p, data = {}) {
    this.events.push({ type, id: p.id, ...data });
  }
  damage(p, q, amt, pos, why) {
    if (this.allies(p, q) || q.hp <= 0 || (q.inv > 0 && p !== q) || this.over)
      return;
    if (p !== q) {
      p.dealt += Math.min(q.hp, amt);
      q.contributors[p.id] = this.t;
    }
    q.hp = Math.max(0, q.hp - amt);
    q.last = this.t;
    if (q.bot && p !== q) {
      // Direction of incoming damage lets an ambushed bot turn toward the
      // attacker. Retain a snapshot, never a live reference through cover.
      q.damageSource = { id: p.id, x: p.x, y: p.y, z: p.z, t: this.t };
      q.next = Math.min(q.next, this.t + 0.08);
    }
    if (why !== "thermite" || q.hp <= 0 || this.t >= (q.burnFx || 0)) {
      this.event("hit", p, {
        victim: q.id,
        pos,
        why,
        amount: Math.round(why === "thermite" ? 4 : amt),
      });
      if (why === "thermite") q.burnFx = this.t + 0.1;
    }
    if (q.hp) return;
    for (const [i, time] of Object.entries(q.contributors))
      if (+i !== p.id && this.t - time < 8) this.players[i].assists++;
    q.respawn = q.bot || q === p ? 2.6 : 5.15;
    q.deaths++;
    q.streak = 0;
    q.cook = q.slash = q.ads = q.slide = 0;
    if (p !== q) {
      p.kills++;
      if (["head", "torso", "limb", "body", "chest", "limbs"].includes(why)) {
        const label = p.k.w === 0 && p.k.sak ? "SAK-21" : spec(p.k).name;
        p.byWeapon ??= {};
        p.byWeapon[label] = (p.byWeapon[label] || 0) + 1;
      }
      if (p.hp > 0) {
        p.streak++;
        if (p.streak === 3) p.uav = 18;
        if (p.streak === 5) p.air = true;
        if (p.streak === 7) p.drone = true;
        if (streaks[p.streak])
          this.event("award", p, { text: streaks[p.streak] });
      }
    }
    this.event("death", p, { victim: q.id, why });
    if (this.mode) return;
    if (p !== q) this.score[this.teams ? p.team : 0]++;
    if (this.teams ? this.score[p.team] >= this.limit : p.kills >= this.limit)
      this.over = true;
  }
  shoot(p) {
    let w = spec(p.k),
      o = eye(p),
      d = dir(p),
      rnd = spread(p, this.level);
    d.x += (Math.random() - 0.5) * rnd;
    d.y += (Math.random() - 0.5) * rnd;
    d.z += (Math.random() - 0.5) * rnd;
    let h = cast(this.m, o, d),
      victim,
      part;
    for (let q of this.players)
      if (q !== p && !this.allies(p, q) && q.hp > 0) {
        let a = region(q, o, d, h.t);
        if (a) {
          h.t = a.t;
          part = a;
          victim = q;
        }
      }
    let pos = add(o, d, h.t);
    p.shots++;
    if (victim) p.hits++;
    p.ammo--;
    p.cd = (60 / w.rpm) * (p.bot ? this.level.pace : 1);
    p.action = 0.09;
    this.noise(p, p.k.mods[0] && p.k.brake === 2 ? 16 : 43);
    p.inv = 0;
    const contact = !victim && h.t < 150 && h.box?.kind !== "edge";
    this.event("shot", p, {
      o,
      pos,
      wall: contact,
      ...(contact
        ? {
            material: materialAt(this.m, pos, h.box),
            axis: h.axis,
            sign: -Math.sign(d[h.axis]) || 1,
          }
        : {}),
    });
    if (victim)
      this.damage(
        p,
        victim,
        w.dmg *
          clamp(
            1 - Math.max(0, h.t / tuneWeapon(p.k).range - 1) * 0.3,
            0.55,
            1,
          ) *
          part.mul *
          (p.bot ? this.level.damage : 1),
        pos,
        part.name,
      );
    if (!p.bot) {
      const { x, y } = recoil(p, p.burst++);
      p.yaw += x;
      p.pitch = clamp(p.pitch + y, -1.48, 1.48);
      p.returnX = clamp(p.returnX + 0.42 * x, -0.017, 0.017);
      p.returnY = clamp(p.returnY + 0.42 * y, 0, 0.046);
      p.rx += x;
      p.ry += y;
    }
  }
  knife(p) {
    let a = eye(p),
      d = dir(p),
      v,
      t = 2.2;
    for (let q of this.players)
      if (q !== p && !this.allies(p, q) && q.hp > 0) {
        let b = eye(q),
          l = dist(a, b);
        if (
          l <= t &&
          (b.x - a.x) * d.x + (b.z - a.z) * d.z + (b.y - a.y) * d.y >
            0.42 * l &&
          clear(this.m, a, b)
        ) {
          t = l;
          v = q;
        }
      }
    if (v) {
      let f = dir(v),
        back = (p.x - v.x) * f.x + (p.z - v.z) * f.z < -0.15;
      this.damage(p, v, back ? 999 : 100, eye(v), back ? "backstab" : "melee");
      this.event("clang", p);
    }
  }
  blast(p, o, r, amt, why) {
    this.event("boom", p, { pos: o, r });
    for (let q of this.players)
      if (q.hp > 0) {
        let b = vec(q.x, q.y + q.h * 0.53, q.z),
          l = dist(o, b);
        if (l < r && clear(this.m, o, b))
          this.damage(p, q, amt * (1 - l / r), b, why);
      }
  }
  grenade(p) {
    const d = dir(p),
      o = eye(p);
    this.bombs.push({
      ...o,
      v: vec(d.x * 19, d.y * 19 + 2.3, d.z * 19),
      id: p.id,
      key: ++this.uid,
      hot: p.k.gren,
      life: 3.5 - p.cook,
      age: 0,
      stuck: false,
    });
    p.cook = 0;
    p.cd = 0.35;
    this.event("throw", p, { pos: o });
  }
  bomb(b, dt) {
    let p = this.players[b.id];
    b.age += dt;
    if (!b.stuck && !b.rest) {
      b.v.y -= 13 * dt;
      let h = cast(this.m, b, b.v, dt, 0.085),
        q;
      for (let a of this.players)
        if (a.hp > 0 && !this.allies(p, a) && (a !== p || b.age > 0.28)) {
          let f = rayBox(
            b,
            b.v,
            { x: a.x, z: a.z, w: 0.6, d: 0.55, base: a.y, h: a.h },
            0.085,
          );
          if (f && f.t < h.t) {
            q = a;
            h = f;
          }
        }
      Object.assign(b, add(b, b.v, Math.max(0, h.t - 0.00005)));
      if (h.t < dt) {
        const impact = Math.abs(b.v[h.axis]);
        b.axis = h.axis;
        b.sign = -Math.sign(b.v[h.axis]) || 1;
        const pos = vec(b.x, b.y, b.z);
        if (b.hot) {
          b.life = 5;
          b.stuck = true;
          if (q) {
            b.follow = q.id;
            b.off = vec(b.x - q.x, b.y - q.y, b.z - q.z);
          }
          this.event("ignite", p, { pos, axis: b.axis, sign: b.sign });
          return true;
        }
        // Preserve tangential momentum. Soil damps the impact much more
        // than sheet metal. A resting grenade still runs its fuse.
        const mat = q ? "cloth" : materialAt(this.m, pos, h.box);
        const soft = ["water", "snow", "grass", "cloth"].includes(mat);
        if (impact > 1.3 && b.age >= (b.contact || 0)) {
          this.event("bounce", p, { pos, material: mat, axis: b.axis, sign: b.sign });
          b.contact = b.age + 0.078;
        }
        const bounce = soft ? 0.23 : mat === "metal" ? 0.57 : 0.46;
        const friction = impact < 1.15 ? Math.exp(-dt * (soft ? 10 : 6)) : soft ? 0.56 : 0.76;
        for (const k of ["x", "y", "z"]) b.v[k] *= k === h.axis ? -bounce : friction;
        if (!q && b.axis === "y" && b.sign > 0 && b.v.y < 0.74) {
          b.v.y = 0;
          if (Math.hypot(b.v.x, b.v.z) < 0.24) {
            b.v.x = b.v.z = 0;
            b.rest = true;
          }
        }
      }
    }
    if (b.stuck) {
      const a = this.players[b.follow];
      if (a?.hp > 0) Object.assign(b, add(a, b.off, 1));
      else b.follow = null;
      if (Math.floor((b.life - dt) * 3) !== Math.floor(b.life * 3) && b.life > 0.25)
        this.event("burn", p, { pos: vec(b.x, b.y, b.z) });
      for (let q of this.players)
        if (q.hp > 0) {
          let o = vec(q.x, q.y + q.h * 0.5, q.z);
          if (dist(b, o) < 3.1 && clear(this.m, b, o))
            this.damage(p, q, 38 * Math.min(b.life, dt), o, "thermite");
        }
    }
    if (!b.hot && Math.floor((b.life - dt) * 3) !== Math.floor(b.life * 3))
      this.event("tick", p, { pos: vec(b.x, b.y, b.z) });
    if (!b.hot || b.stuck) b.life -= dt;
    if (b.life <= 0) {
      if (!b.hot) this.blast(p, b, 6, 175, "frag");
      return false;
    }
    return b.age < 15;
  }
  strike(p, drone) {
    let d = dir(p),
      o = eye(p),
      h = cast(this.m, o, d, 40),
      v = h.point;
    for (let q of this.players)
      if (q !== p && !this.allies(p, q) && q.hp > 0) {
        let part = region(q, o, d, h.t);
        if (part) {
          v = eye(q);
          h.t = part.t;
        }
      }
    if (drone) p.drone = false;
    else p.air = false;
    for (let i = 0; i < (drone ? 5 : 4); i++) {
      let x = clamp(
          v.x + (drone ? Math.sin(i * 2.51) * 2 : (i - 1.5) * 2.4),
          -this.m.X,
          this.m.X,
        ),
        z = clamp(
          v.z + (drone ? Math.cos(i * 2.51) * 2 : 0),
          -this.m.Z,
          this.m.Z,
        );
      this.strikes.push({
        x,
        z,
        y: ground(this.m, x, z) + 0.18,
        id: p.id,
        wait: 1.15 + i * 0.23,
        drone,
      });
    }
    this.event("inbound", p, {
      drone,
      pos: vec(v.x, ground(this.m, v.x, v.z), v.z),
      yaw: p.yaw,
    });
  }
  act(p, u, dt) {
    if (p.offline) return;
    if (p.hp <= 0) {
      if ((p.respawn -= dt) <= 0) this.spawn(p);
      return;
    }
    const dxInput = p.yaw - p.prevYaw,
      dyInput = p.pitch - p.prevPitch;
    if (dxInput * p.returnX < 0)
      p.returnX =
        Math.sign(p.returnX) *
        Math.max(0, Math.abs(p.returnX) - Math.abs(dxInput));
    if (dyInput < 0) p.returnY = Math.max(0, p.returnY + dyInput);
    const cooldownRemainder = p.cd > 0 ? Math.max(0, dt - p.cd) : 0;
    const pressed = (u.fire || u.hip) && !p.trigger;
    p.trigger = !!(u.fire || u.hip);
    const sliding = p.slide > 0;
    for (let f of [
      "cd",
      "inv",
      "uav",
      "action",
      "slide",
      "blocked",
      "landing",
      "recover",
    ])
      p[f] = Math.max(0, p[f] - dt);
    if (this.t - p.last > this.delay)
      p.hp = Math.min(this.maxHP, p.hp + dt * this.regen);
    // A fresh trigger press interrupts a tactical reload while rounds remain.
    // Holding fire through an empty magazine still completes the reload.
    if (pressed && p.ammo && p.reload && !p.bot) p.reload = 0;
    if (p.reload > 0 && (p.reload = Math.max(0, p.reload - dt)) === 0) {
      let n = Math.min(p.stock, cap(p) - p.ammo);
      p.ammo += n;
      p.stock -= n;
    }
    if (p.slash > 0) {
      let prev = p.slash;
      p.slash = Math.max(0, p.slash - dt);
      if (prev > 0.19 && p.slash <= 0.19) this.knife(p);
    }
    p.dip = 0.12 * Math.sin((Math.PI * p.landing) / 0.28);
    if (p.traversal) return vaultStep(this, p, dt);
    let oldPose = p.pose,
      holdProne = u.low && p.lowTime < 0.36 && p.lowTime + dt >= 0.36;
    p.lowTime = u.low ? p.lowTime + dt : 0;
    if (sliding && !p.slide && p.pose === 1) p.standAfterSlide = true;
    if (u.crouch || u.prone || holdProne || u.jump) p.standAfterSlide = false;
    if (p.standAfterSlide) p.pose = 0;
    if (u.prone || holdProne) {
      if (p.pose === 2 && !holdProne) {
        p.pose = 0;
        p.slide = 0;
      } else if (p.grounded && proneSpace(this.m, p)) {
        p.slide = 0;
        p.pose = 2;
        p.legYaw = p.yaw;
      } else p.blocked = 0.75;
    } else if (u.crouch) {
      if (
        u.run &&
        u.f > 0 &&
        p.grounded &&
        p.pose === 0 &&
        p.stamina > 8 &&
        !p.winded
      ) {
        p.slide = 0.68;
        p.heading = p.yaw + Math.atan2(u.r || 0, u.f);
        p.pose = 1;
        p.stamina -= 8;
        p.recover = 0.85;
      } else {
        p.slide = 0;
        p.pose = p.pose === 1 ? 0 : 1;
      }
    }
    // A late press can still take off from a ledge and a slightly early
    // press survives the landing. Consume both windows on takeoff.
    p.jumpBuffer = u.jump ? 0.105 : Math.max(0, p.jumpBuffer - dt);
    p.ledgeGrace = p.grounded ? 0.075 : Math.max(0, p.ledgeGrace - dt);
    if (p.jumpBuffer && p.ledgeGrace) {
      p.jumpBuffer = p.ledgeGrace = 0;
      if (p.pose) {
        p.pose = 0;
        p.slide = 0;
      } else {
        if (
          p.grounded &&
          u.f > 0.3 &&
          p.h >= 1.79 &&
          p.stamina >= 9 &&
          !p.slash &&
          !p.cook &&
          !p.reload &&
          !u.fire &&
          !u.hip &&
          (p.traversal = planVault(this.m, p))
        ) {
          p.queued = null;
          p.stamina -= 9;
          p.recover = 1;
          p.grounded = false;
          p.mx = p.mz = p.vy = p.stride = 0;
          this.event("vault", p, { pos: eye(p) });
          return vaultStep(this, p, dt);
        }
        p.vy = 4.72;
        p.grounded = false;
        p.fallOrigin = p.y;
      }
    }
    if (p.pose === 2 && proneSpace(this.m, p)) p.legYaw = p.yaw;
    let target = p.slide ? 0.79 : [1.8, 1.22, 0.62][p.pose],
      old = p.h;
    // Check full intended height first, so blocked standing leaves the
    // previous stance and hitboxes intact under a low roof.
    if (
      target > old &&
      this.m.boxes.some(
        (b) =>
          overlap(b, p.x, p.z, 0.36) &&
          b.base >= p.y + old - 0.001 &&
          b.base < p.y + target,
      )
    ) {
      p.pose = oldPose;
      p.blocked = 0.75;
      target = old;
    }
    p.h += clamp(target - p.h, -dt * 6, dt * 6);
    if (!move(this.m, p, p.x, p.z)) {
      p.h = old;
      p.pose = oldPose;
    }
    // Retry after exiting low cover, but never override a deliberate stance change.
    if (p.pose === 0) p.standAfterSlide = false;
    p.roll +=
      ((p.slide ? Math.sin((Math.PI * p.slide) / 0.68) * 0.118 : 0) - p.roll) *
      Math.min(1, dt * 18);
    const busy = p.slash > 0 || p.cook > 0;
    if (u.swap && !busy) {
      p.reserves[p.slots ? p.slot : p.k.w] = [p.ammo, p.stock];
      if (p.slots) activate(p, 1 - p.slot);
      else p.k.w = (p.k.w + 1) % 4;
      p.reload = 0;
      [p.ammo, p.stock] = p.reserves[p.slots ? p.slot : p.k.w] || [
        cap(p),
        4 * cap(p),
      ];
      p.cd = 0.32;
      p.burst = 0;
      this.event("swap", p);
    }
    if (!busy && !p.cd && u.melee) {
      p.slash = 0.31;
      p.cd = 0.51;
      p.reload = 0;
      p.inv = 0;
      this.event("slash", p);
    }
    if (!p.slash && !p.cook && p.grenades > 0 && u.pin) {
      p.cook = 0.001;
      p.grenades--;
      p.reload = 0;
      p.inv = 0;
      this.event("pin", p);
    }
    if (p.cook) {
      let old = p.cook;
      p.cook += dt;
      if (!p.k.gren && Math.floor(old * 3) !== Math.floor(p.cook * 3))
        this.event("tick", p);
      if (!p.k.gren && p.cook >= 3.5) {
        p.cook = 0;
        this.blast(p, eye(p), 6, 175, "frag");
        return;
      }
      if (!u.hold) this.grenade(p);
    }
    if (u.air && p.air) this.strike(p, false);
    if (u.drone && p.drone) this.strike(p, true);
    const w = tuneWeapon(p.k);
    // A short tap while sprinting must survive the weapon raise, including
    // on a low-rate touch device. One pending shot at most, invalidated by
    // a switch, reload, melee, vault or grenade.
    if (u.swap || u.reload || p.cook || p.slash || p.reload || !p.ammo)
      p.queued = null;
    else if (p.sprinting && pressed) {
      p.raise = w.delay;
      if (!p.bot && p.cd <= w.delay) p.queued = u.fire ? "ads" : "hip";
    } else if (!p.bot && pressed && p.cd > 0 && p.cd <= 0.065) {
      // Preserve an early follow-up tap, without buffering long cooldowns.
      p.queued = u.fire ? "ads" : "hip";
    }
    const firing = p.trigger || !!p.queued;
    let ads =
      !p.slash &&
      !p.reload &&
      !p.cook &&
      (u.fire || u.aim || p.queued === "ads");
    p.raise = Math.max(0, (p.raise || 0) - dt);
    p.ads = clamp(p.ads + (ads ? 1 : -1) * w.ads * dt, 0, 1);
    if (!p.slash && !p.cook && !p.reload) {
      if ((u.reload || !p.ammo) && p.stock && p.ammo < cap(p)) {
        p.reload = w.reload;
        this.event("reload", p);
      } else if (firing && !p.cd && !p.raise && p.ammo) {
        this.shoot(p);
        p.queued = null;
        // Carry the fractional shot interval over the 90 Hz boundary.
        if (!p.bot && !pressed) p.cd = Math.max(0, p.cd - cooldownRemainder);
      }
    }
    if (!firing) {
      p.burst = 0;
      // Recover a small part of the kick once the burst has settled.
      // Player input against the kick subtracts from the remaining recovery.
      if (!p.bot && !p.action) {
        const blend = 1 - Math.exp(-14 * dt);
        p.yaw -= p.returnX * blend;
        p.pitch = clamp(p.pitch - p.returnY * blend, -1.48, 1.48);
        p.returnX *= 1 - blend;
        p.returnY *= 1 - blend;
      }
    }
    p.prevYaw = p.yaw;
    p.prevPitch = p.pitch;
    const moving = (u.f || 0) > 0;
    if (p.stamina >= 24) p.winded = false;
    p.sprinting = !!(
      moving &&
      u.run &&
      !ads &&
      !firing &&
      p.pose === 0 &&
      !p.winded &&
      p.grounded &&
      p.stamina > 0 &&
      !p.slash &&
      !p.cook &&
      !p.reload
    );
    if (p.sprinting) {
      p.stamina = Math.max(0, p.stamina - dt * 20);
      p.recover = 0.8;
      if (!p.stamina) p.winded = true;
    } else if (!p.recover) p.stamina = Math.min(100, p.stamina + dt * 17);
    p.sprint +=
      ((p.sprinting ? 1 : 0) - p.sprint) *
      (1 - Math.exp(-dt * (ads || firing ? 30 : p.sprinting ? 11 : 17)));
    let x = u.r || 0,
      z = u.f || 0,
      len = Math.max(1, Math.hypot(x, z)),
      speed =
        ((p.pose === 2 ? 1.35 : p.pose ? 2.6 : p.sprinting ? 8.2 : 4.7) *
          (1 - 0.48 * p.ads) *
          w.speed) /
        len,
      yaw = p.yaw;
    if (p.slide) {
      x = 0;
      z = 1;
      // Let a small amount of lateral pressure steer the slide without
      // rotating its momentum when the camera turns to track a target.
      p.heading += clamp(u.r || 0, -1, 1) * dt * p.slide * 1.24;
      yaw = p.heading;
      speed = 10.7 * Math.exp(-1.95 * (0.68 - p.slide));
    }
    if (p.slash > 0.2) {
      x = 0;
      z = 1;
      speed = 4.5;
    }
    const ox = p.x,
      oz = p.z,
      dx = (x * Math.cos(yaw) + z * Math.sin(yaw)) * speed,
      dz = (x * Math.sin(yaw) - z * Math.cos(yaw)) * speed;
    // Quick initial response, controlled counter-strafe and longer follow-
    // through on a sprint. In the air, releasing movement retains momentum.
    const reverse = dx * p.mx + dz * p.mz < 0;
    const response = !p.grounded
      ? dx || dz
        ? 6
        : 2.1
      : !dx && !dz
        ? 52
        : reverse
          ? 33
          : p.sprinting
            ? 25
            : 45;
    const blend = p.slide || p.slash ? 1 : 1 - Math.exp(-response * dt);
    p.mx += (dx - p.mx) * blend;
    p.mz += (dz - p.mz) * blend;
    if (!move(this.m, p, p.x + p.mx * dt, p.z)) p.mx = 0;
    if (!move(this.m, p, p.x, p.z + p.mz * dt)) p.mz = 0;
    const wasGrounded = p.grounded;
    if (wasGrounded || p.vy > 0) p.fallOrigin = p.y;
    p.vy -= 9.81 * dt;
    move(this.m, p, p.x, p.z, p.vy * dt);
    if (!wasGrounded && p.grounded) {
      const drop = p.fallOrigin - p.y;
      if (drop > 0.4) {
        p.landing = 0.28;
        this.event("land", p, { pos: eye(p) });
        this.noise(p, 13);
      }
      if (drop > 2.8)
        this.damage(p, p, Math.round((drop - 2.8) * 23), eye(p), "fall");
    }
    const traveled = Math.hypot(p.x - ox, p.z - oz);
    p.seq += traveled * 2;
    p.stride += traveled;
    const effort = clamp(traveled / (Math.max(dt, 0.0001) * 1.95), 0, 1);
    p.motion += (effort - p.motion) * (1 - Math.exp(-dt * 18));
    if (p.slide) p.stride = 0;
    if (p.slide && !sliding) this.event("slide", p, { pos: eye(p) });
    if (p.stride > (p.sprinting ? 1.65 : 1.22) && p.grounded) {
      p.stride = 0;
      if (p.pose !== 2) {
        this.noise(p, p.sprinting ? 22 : p.pose ? 5 : 12);
        this.event("step", p, { pos: eye(p) });
      }
    }
  }
  bot(p, dt) {
    if (!p.hp) return {};
    let q = this.players[p.target],
      o = eye(p);
    const difficulty = this.level,
      now = this.t;
    if (now >= p.next || (q && q.hp <= 0)) {
      p.next = now + 0.18 + Math.random() * 0.095;
      let enemies = this.players.filter(
        (v) =>
          v !== p && !v.offline && !this.allies(v, p) && v.hp > 0 && !v.inv,
      );
      enemies.sort((a, b) => dist(a, p) - dist(b, p));
      const source = p.damageSource;
      const recent = source && now - source.t < 1.6;
      const sees = (v) => {
        const dx = v.x - p.x,
          dz = v.z - p.z;
        // Peripheral awareness does not give a silent target behind the
        // operator away. Recent attackers, close quarters and UAV override.
        if (
          Math.hypot(dx, dz) > 3 &&
          !p.uav &&
          !(recent && source.id === v.id) &&
          p.target !== v.id &&
          dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw) <
            -0.12 * Math.hypot(dx, dz)
        )
          return false;
        return clear(this.m, o, eye(v));
      };
      // Maintain a firing solution unless a closer threat enters melee range.
      let seen =
        q &&
        enemies.includes(q) &&
        dist(p, enemies[0]) + 3 > dist(p, q) &&
        sees(q)
          ? q
          : enemies.find(sees);
      if (!seen || p.target !== seen.id) p.aim = p.burstEnd = p.burstStart = 0;
      p.target = seen?.id ?? null;
      q = seen;
      p.visible = !!q;
      if (q) {
        p.memory = vec(q.x, q.y, q.z);
        p.expires = now + 3.8;
        if (this.teams) {
          this.contacts[p.team].set(p.id, {
            point: p.memory,
            enemy: q.id,
            t: now,
          });
        }
      } else if (recent && source.t > (p.heard ?? -1)) {
        p.memory = vec(source.x, source.y, source.z);
        p.heard = source.t;
        p.expires = source.t + 2;
      } else {
        for (let i = this.noises.length - 1; i >= 0; i--) {
          const sound = this.noises[i],
            source = this.players[sound.id];
          if (
            source === p ||
            this.allies(p, source) ||
            !source.hp ||
            dist(p, sound) > sound.radius * difficulty.hearing
          )
            continue;
          if (sound.t > (p.heard ?? -1)) {
            p.heard = sound.t;
            p.memory = vec(sound.x, sound.y, sound.z);
            p.expires = now + 3;
            this.decisions.heard++;
          }
          break;
        }
      }
      // Share short-lived sightings within the squad. Hand off a location,
      // never a target ID to shoot. A relay must be confirmed visually.
      if (!q && this.teams && now >= p.expires) {
        let best = 40,
          report;
        for (const [who, contact] of this.contacts[p.team]) {
          const age = now - contact.t;
          if (
            who === p.id ||
            age > 1.55 ||
            age < 0.16 ||
            !this.players[contact.enemy]?.hp
          )
            continue;
          const cost = dist(p, contact.point) + age * 6;
          if (cost < best) {
            best = cost;
            report = contact;
          }
        }
        if (report) {
          p.memory = report.point;
          p.expires = report.t + 2.3;
          this.tactics.relays++;
        }
      }
      const focus = now < p.expires ? p.memory : null;
      if (focus && p.task === "patrol") p.until = now;
      if (p.task === "evade") p.until = now;
      if (
        p.goal &&
        Math.hypot(p.x - p.goal.x, p.z - p.goal.z) <
          (p.task === "cover" ? 0.58 : 1.1)
      ) {
        p.goal = null;
        if (p.task === "cover") {
          // Stay low long enough to finish reloading before peeking again.
          p.task = "shelter";
          p.until = now + Math.max(0.54, p.reload);
        } else p.until = now;
      }
      if (p.until <= now) {
        p.goal = null;
        p.task = "";
        if (focus && (p.hp < 68 || p.reload || (q && Math.random() < 0.18))) {
          p.goal = cover(this.m, p, focus);
          if (p.goal) {
            p.task = "cover";
            p.until = now + 1.9;
            this.decisions.cover++;
          }
        }
        if (
          !p.goal &&
          focus &&
          dist(focus, p) > 5 &&
          Math.random() < [0.5, 0.78, 0.16, 0.28][p.k.w]
        ) {
          // Alternating assignments split each squad across both flanks.
          let side = p.assignment % 2 ? 1 : -1,
            theta = Math.atan2(focus.z - p.z, focus.x - p.x);
          p.goal = vec(
            clamp(
              focus.x * 0.64 + p.x * 0.36 - side * 6 * Math.sin(theta),
              1 - this.m.X,
              this.m.X - 1,
            ),
            focus.y,
            clamp(
              focus.z * 0.64 + p.z * 0.36 + side * 6 * Math.cos(theta),
              1 - this.m.Z,
              this.m.Z - 1,
            ),
          );
          p.task = "flank";
          p.until = now + 2.2;
          this.decisions.flank++;
        }
        if (!p.goal && !focus && !q) {
          const patrol =
            this.m.spawns[Math.floor(Math.random() * this.m.spawns.length)];
          p.goal = vec(patrol[0] * 0.58, 0, patrol[1] * 0.57);
          p.task = "patrol";
          p.until = now + 4;
        }
        if (!p.goal) p.until = now + 0.78;
      }
      if (
        this.mode &&
        (!q || p.hp > 42) &&
        p.task !== "cover" &&
        p.task !== "shelter"
      ) {
        const active = this.sites.filter((a) => a.active);
        const target =
          active.length === 1 ? active[0] : active[(p.assignment + 1) % 3];
        // Capture from independent reachable positions. A team must still
        // occupy the actual scoring radius, including when contesting it.
        const station = stationFor(this.m, target, p.assignment, p.team);
        if (dist(p, station) > 1 || dist(p, target) > 3.25) {
          p.goal = station;
          p.task = "objective";
          p.until = now + 0.4;
        } else {
          p.goal = null;
          p.task = "hold";
        }
      }
      for (const b of this.bombs) {
        if (
          (b.hot ? !b.stuck || b.follow === p.id : b.life > 1.5) ||
          this.allies(p, this.players[b.id])
        )
          continue;
        const dx = p.x - b.x,
          dz = p.z - b.z;
        const range = Math.max(0.02, Math.hypot(dx, dz));
        if (range > (b.hot ? 3.6 : 5.2) || !clear(this.m, o, b)) continue;
        p.goal = vec(p.x + (6 * dx) / range, p.y, p.z + (6 * dz) / range);
        p.task = "evade";
        p.until = now + 0.3;
        this.tactics.evades++;
        break;
      }
      const dest =
        p.task === "hold" || p.task === "shelter"
          ? null
          : p.goal || (!q && focus);
      p.path = dest ? route(this.m, p, dest) : null;
    }
    let u = {};
    const fleeing = p.task === "evade";
    const orient = (x, z, pitch) => {
      const d = Math.atan2(x - p.x, p.z - z) - p.yaw,
        error = Math.atan2(Math.sin(d), Math.cos(d)),
        step = dt * (q ? 7.9 : 6);
      p.yaw += clamp(error, -step, step);
      p.pitch += clamp(pitch - p.pitch, -step * 0.55, step * 0.55);
      return Math.abs(error) < step + 0.012;
    };
    const follow = (speed) => {
      const dx = p.path.x - p.x,
        dz = p.path.z - p.z;
      const angle = Math.atan2(dx, -dz) - p.yaw;
      // Brake at the end of a nav segment instead of repeatedly overshooting
      // a one-metre node while waiting for the next navigation update.
      if (Math.hypot(dx, dz) < 0.24) {
        p.next = Math.min(p.next, now + 0.035);
        speed *= 0.42;
      }
      u.f = Math.cos(angle) * speed;
      u.r = Math.sin(angle) * speed;
    };
    if (!q || fleeing) {
      const low = p.task === "shelter";
      if (low !== (p.pose === 1)) {
        u.crouch = true;
        if (low) this.decisions.crouch++;
      }
      if (low && p.memory) {
        orient(p.memory.x, p.memory.z, 0);
      } else if (p.path) {
        const look = !fleeing && !q && p.expires > now ? p.memory : p.path;
        orient(look.x, look.z, 0);
        follow(fleeing ? 1 : 0.86);
        u.run =
          u.f > 0.6 &&
          (fleeing || p.task === "flank" || p.task === "objective");
      } else if (p.task === "hold") {
        // Guard a captured area by scanning the approaches.
        p.yaw += dt * (p.assignment % 2 ? 0.76 : -0.76);
      }
      if (
        !fleeing &&
        !p.reload &&
        p.stock &&
        p.ammo > 0 &&
        p.ammo <= 0.26 * cap(p)
      ) {
        u.reload = true;
        this.tactics.resupply++;
      }
      return u;
    }
    const target = eye(q),
      l = Math.hypot(q.x - p.x, q.z - p.z);
    const aligned = orient(
      q.x,
      q.z,
      Math.atan2(target.y - o.y - 0.17 * q.h, l),
    );
    p.aim += dt;
    const crouching =
      p.task === "shelter" ||
      (!p.path && l > 4 && Math.sin(now * 1.88 + p.id) > 0.19);
    if (crouching !== (p.pose === 1)) {
      u.crouch = true;
      if (crouching) this.decisions.crouch++;
    }
    if (p.path) follow(1);
    else if (p.task !== "shelter") {
      const reach = [15, 8, 26, 19][p.k.w];
      u.f =
        p.task === "hold" ? 0 : l > reach ? 0.54 : l < reach * 0.32 ? -0.62 : 0;
      u.r = Math.sin(now * 2.25 + p.id) * (p.task === "hold" ? 0.32 : 0.64);
      if (Math.abs(u.r) > 0.4) this.decisions.strafe++;
    }
    u.aim = p.aim > difficulty.reaction * 0.44;
    if (aligned && p.aim > difficulty.reaction && !p.reload) {
      if (p.cd <= dt && !clear(this.m, o, target)) {
        p.next = now;
        return u;
      }
      if (now > p.throwAt && l > 6 && l < 24 && p.grenades && !p.cd) {
        p.throwAt = now + 3;
        if (Math.random() < difficulty.grenade) {
          p.pitch += Math.atan2(l * 0.34 - 2.3, 19);
          u.pin = true;
          p.throwAt = now + 10;
          this.decisions.grenades++;
          return u;
        }
      }
      if (now >= p.burstStart && !p.cd && p.ammo) {
        const interval = (60 / spec(p.k).rpm) * difficulty.pace;
        const rounds =
          [3, 5, 1, 6][p.k.w] +
          (p.k.w === 2 ? 0 : Math.floor(Math.random() * 3));
        p.burstEnd = now + interval * (rounds - 0.5);
        p.burstStart =
          now +
          interval * rounds +
          (p.k.w === 2 ? 0 : 0.17 + Math.random() * 0.27);
        this.tactics.bursts++;
      }
      u.fire = now < p.burstEnd;
      if (p.air && l > 8) u.air = true;
      else if (p.drone && l > 9) u.drone = true;
    }
    return u;
  }
  objectives(dt) {
    const hard = this.mode === "hardpoint";
    this.tick += dt;
    const award = this.tick >= 1 - 1e-8;
    if (award) this.tick = Math.max(0, this.tick - 1);
    for (const [index, s] of this.sites.entries()) {
      s.active = !hard || index === (1 + Math.floor(this.t / 30)) % 3;
      if (!s.active) {
        s.owner = -1;
        s.contested = false;
        s.progress = 0;
        continue;
      }
      let mask = 0;
      for (const p of this.players)
        if (p.hp && !p.offline && dist(p, s) <= 3.6) mask |= 1 << p.team;
      s.contested = mask === 3;
      const side = mask === 1 ? 0 : mask === 2 ? 1 : -1;
      if (hard) s.owner = side;
      else if (side >= 0) {
        s.progress = clamp(
          s.progress + ((side === 0 ? 1 : -1) * dt) / 2,
          -1,
          1,
        );
        if (Math.abs(s.progress) >= 0.99999) s.owner = side;
        else if (
          (s.owner === 0 && s.progress <= 0) ||
          (s.owner === 1 && s.progress >= 0)
        )
          s.owner = -1;
      }
      if (award && s.owner >= 0 && !s.contested) this.score[s.owner]++;
    }
    this.over = Math.max(...this.score) >= this.limit;
  }
  step(inputs, dt) {
    if (this.over) return;
    this.t += dt;
    while (this.noises.length && this.noises[0].t < this.t - 1)
      this.noises.shift();
    this.players.forEach((p) =>
      this.act(
        p,
        p.bot ? (this.range ? {} : this.bot(p, dt)) : inputs[p.id] || {},
        dt,
      ),
    );
    this.bombs = this.bombs.filter((b) => this.bomb(b, dt));
    this.strikes = this.strikes.filter((s) => {
      if ((s.wait -= dt) > 0) return true;
      this.blast(
        this.players[s.id],
        s,
        s.drone ? 6 : 4.8,
        s.drone ? 220 : 175,
        s.drone ? "drone" : "airstrike",
      );
      return false;
    });
    if (this.mode) this.objectives(dt);
    if (this.t >= this.duration) this.over = true;
  }
}

// Resolve slots once per map and side. Keep this cache out of the network
// objective objects so the host sends only the score and capture state.
function stationFor(m, site, seat, team) {
  const key = site.name + seat + team;
  m.stations ??= new Map();
  if (m.stations.has(key)) return m.stations.get(key);
  const angle = (seat * Math.PI) / 3 + team * Math.PI;
  const x = site.x + Math.cos(angle) * 1.85,
    z = site.z + Math.sin(angle) * 1.85;
  let best = Infinity,
    choice = site;
  for (const a of m.grid.values()) {
    if (a.n.length < 2 || dist(a, site) > 2.4) continue;
    const d = (a.x - x) ** 2 + (a.z - z) ** 2;
    if (d < best) {
      choice = vec(a.x, a.y, a.z);
      best = d;
    }
  }
  m.stations.set(key, choice);
  return choice;
}
// Cache a navigable grid for the bots. Steps and cover share the movement collision model.
function route(m, p, q) {
  if (!m.grid) {
    let g = (m.grid = new Map());
    for (let x = -m.X + 1; x < m.X; x++)
      for (let z = -m.Z + 1; z < m.Z; z++) {
        let y = ground(m, x, z, m.id >= 3 ? floor(m, x, z) + 0.32 : 100);
        if (m.id === 1)
          for (const b of m.boxes) {
            if (b.kind === "step" && overlap(b, x, z, 0.36))
              y = Math.max(y, b.h);
          }
        if (
          !m.boxes.some(
            (b) =>
              overlap(b, x, z, 0.36) && b.base + b.h > y && b.base < y + 1.8,
          )
        )
          g.set(x * 256 + z, { x, z, y, n: [] });
      }
    for (let [i, a] of g)
      for (let j of [1, -1, 256, -256]) {
        let b = g.get(i + j);
        if (b && b.y - a.y <= (Math.abs(j) === 1 ? 0.52 : 0.32)) a.n.push(b);
      }
  }
  let key = (v) => Math.round(v.x) * 256 + Math.round(v.z),
    root = m.grid.get(key(p));
  if (!root || root.y > p.y + 0.55) {
    let best = Infinity,
      candidate;
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++) {
        const node = m.grid.get(key(p) + 256 * a + b);
        if (node && node.y <= p.y + 0.32 && dist(p, node) < best) {
          best = dist(p, node);
          candidate = node;
        }
      }
    if (candidate) return vec(candidate.x, candidate.y, candidate.z);
  }
  if (!root) return vec(q.x, q.y, q.z);
  // Reuse the frontier and visit stamps. No per-cell allocations per bot.
  const queue = (m.frontier ??= []);
  queue.length = 0;
  queue.push(root);
  const stamp = (m.stamp = (m.stamp || 0) + 1);
  root.step = null;
  root.seen = stamp;
  let best = root,
    bestD = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const v = queue[i],
      d = (v.x - q.x) ** 2 + (v.y - q.y) ** 2 + (v.z - q.z) ** 2;
    if (d < bestD) {
      best = v;
      bestD = d;
    }
    if (bestD < 0.74) break;
    for (let b of v.n)
      if (b.seen !== stamp) {
        b.seen = stamp;
        b.step = v.step || b;
        queue.push(b);
      }
  }
  let step = best.step || q;
  return vec(step.x, step.y, step.z);
}
function cover(m, p, threat) {
  let choice,
    score = 10;
  for (let b of m.boxes) {
    if (
      b.h < 1.15 ||
      b.kind === "edge" ||
      Math.hypot(p.x - b.x, p.z - b.z) > 12
    )
      continue;
    const dx = b.x - threat.x,
      dz = b.z - threat.z;
    const side = Math.abs(dx) > Math.abs(dz);
    let x =
      b.x +
      (side
        ? Math.sign(dx) * (b.w * 0.5 + 0.7)
        : clamp(p.x - b.x, -b.w * 0.45, b.w * 0.45));
    let z =
      b.z +
      (!side
        ? Math.sign(dz) * (b.d * 0.5 + 0.7)
        : clamp(p.z - b.z, -b.d * 0.45, b.d * 0.45));
    let y = ground(m, x, z, m.id >= 3 ? floor(m, x, z) + 0.32 : 100),
      d = Math.hypot(p.x - x, p.z - z);
    if (
      d >= score ||
      Math.abs(y - p.y) > 0.7 ||
      m.boxes.some(
        (o) =>
          overlap(o, x, z, 0.36) &&
          o.base + o.h > y + 0.001 &&
          o.base < y + 1.8,
      ) ||
      Math.abs(x) > m.X - 0.6 ||
      Math.abs(z) > m.Z - 0.6
    )
      continue;
    if (clear(m, vec(x, y + 1.05, z), vec(threat.x, threat.y + 1.48, threat.z)))
      continue;
    choice = vec(x, y, z);
    score = d;
  }
  return choice;
}

export const reloadTimes = [1.75, 1.32, 2.2, 3.3];
