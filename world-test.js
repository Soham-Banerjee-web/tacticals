import assert from "node:assert/strict";
import { Match, kit, maps, floor, clear } from "./src/sim.js";
for (const id of [4, 3, 5, 6, 7, 8]) {
  const game = new Match(id, kit(), null, { mode: "domination" }),
    m = game.m;
  const roof = m.boxes.filter((b) => b.kind === "roof");
  assert.equal(roof.length, 2);
  const reachable = new Set([m.grid.get(0)]);
  for (const node of reachable) for (const next of node.n) reachable.add(next);
  function accessible(x, z) {
    const found = Array.from(reachable).some(
      (n) => Math.hypot(n.x - x, n.z - z) < 1.1,
    );
    assert(found, maps[id] + " inaccessible at " + x + "," + z);
  }
  for (const [x, z] of m.spawns) {
    const y = floor(m, x, z);
    assert(
      !m.boxes.some(
        (b) =>
          Math.abs(x - b.x) < b.w * 0.5 + 0.36 &&
          Math.abs(z - b.z) < b.d * 0.5 + 0.36 &&
          b.base < y + 1.8 &&
          b.base + b.h > y + 0.3,
      ),
      maps[id] + " spawn blocked",
    );
    accessible(x, z);
  }
  for (const { x, z, d, base } of roof) {
    accessible(x, z);
    const y = floor(m, x, z) + 1.58,
      eye = { x, y, z };
    assert(
      clear(
        m,
        { x, y, z: z - d * 0.5 - 0.44 },
        { x, y, z: z + d * 0.5 + 0.44 },
      ),
      maps[id] + " doorway blocked",
    );
    assert(
      !clear(m, eye, { x, y: base + 1, z }),
      maps[id] + " roof has no collision",
    );
    const shelf = m.boxes.find(
      (b) => b.kind === "shelf" && Math.sign(x) === Math.sign(b.x),
    );
    assert(!clear(m, eye, { x: shelf.x, y, z: shelf.z }));
  }
  for (const { x, z } of game.sites) accessible(x, z);
  console.log(
    maps[id],
    m.spawns.length,
    "spawns,",
    roof.length,
    "interiors, 3 objectives accessible",
  );
}
