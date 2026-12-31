import assert from "node:assert/strict";
import { Match, kit, floor, maps } from "./src/sim.js";
import { surfaceLayout } from "./src/surface-detail.js";
import { inlet } from "./src/surface.js";
import { momentum, presentRemote } from "./src/momentum.js";
for (const id of [4, 3, 5, 6, 7, 8]) {
  const m = new Match(id, kit(), null, { mode: "tdm", size: 6 }).m;
  for (const lite of [true, false]) {
    const n = surfaceLayout(m, lite);
    assert(n.length > 100 && n.length <= (lite ? 420 : 1240));
    assert.deepEqual(n, surfaceLayout(m, lite));
    for (const p of n) {
      assert(p.h <= 0.06 && p.w <= 0.14);
      assert(Math.abs(p.y - p.h * 0.19 - floor(m, p.x, p.z)) < 1e-8);
      assert(m.spawns.every(([x, z]) => Math.hypot(x - p.x, z - p.z) >= 1.7));
      assert(
        m.boxes.every(
          (b) =>
            Math.abs(p.x - b.x) >= b.w * 0.5 + 0.13 ||
            Math.abs(p.z - b.z) >= b.d * 0.5 + 0.13,
        ),
      );
      if (id === 6) assert(inlet(p.x, p.z) >= 1.12);
    }
  }
  console.log(
    "PASS",
    maps[id],
    "deterministic terrain-grounded clutter clear of collisions/spawns",
  );
}
const input = { x: 0, z: 0, yaw: 0, hp: 100 };
for (const fps of [30, 60, 120]) {
  const m = {};
  momentum(m, input, 1 / fps);
  for (let i = 1; i <= fps; i++)
    momentum(m, { ...input, x: (i * 4) / fps }, 1 / fps);
  assert(m.side > 3.9 && m.side < 4.1);
  assert(Math.abs(m.lateral) < 0.01);
  for (let i = 0; i < fps; i++) momentum(m, { ...input, x: 4 }, 1 / fps);
  assert(Math.abs(m.side) < 0.001);
  assert(Math.abs(m.lateral) < 0.01);
  momentum(m, { ...input, x: 100 }, 1 / fps);
  assert.equal(m.side, 0);
}
const c = new Map(),
  q = {
    id: 1,
    x: 0,
    y: 0,
    z: 0,
    yaw: 3.13,
    pitch: 0,
    h: 1.75,
    hp: 100,
    offline: 0,
  };
presentRemote(c, q, 0.016);
const actual = { ...q, x: 0.5, yaw: -3.13 };
const next = presentRemote(c, actual, 0.016);
assert.equal(actual.x, 0.5);
assert(next.x < actual.x && actual.x - next.x <= 0.2800001);
assert(Math.abs(next.yaw - 3.13) < 0.1);
assert.equal(presentRemote(c, { ...q, x: 20 }, 0.016).x, 20);
assert.equal(presentRemote(c, { ...q, x: 1, hp: 0 }, 0.016).x, 1);
console.log(
  "PASS frame-rate independent movement settling and bounded replicated presentation, death and teleport",
);
