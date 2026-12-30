import assert from "node:assert/strict";
import { Match, kit, maps } from "./src/sim.js";
let seed = 9787;
Math.random = () =>
  (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
for (const mode of ["hardpoint", "domination"]) {
  for (let map = 3; map < maps.length; map++) {
    const s = new Match(map, kit(), null, { mode, limit: 10, duration: 60 });
    assert.equal(new Set(s.sites.map((a) => a.x + "," + a.z)).size, 3);
    const r = new Match(map, kit(), [kit()], {
      mode,
      party: true,
      sides: [0, 1],
      regen: 0,
    });
    assert.deepEqual(r.sites, s.sites);
    const [a, b] = r.players,
      site = r.sites[1];
    for (const p of [a, b])
      Object.assign(p, { x: site.x, z: site.z, y: site.y });
    for (let i = 0; i < 181; i++) r.objectives(1 / 60);
    assert.deepEqual(r.score, [0, 0]);
    assert(site.contested);
    b.offline = true;
    for (let i = 0; i < 181; i++) r.objectives(1 / 60);
    assert(r.score[0] > 0);
    r.t = 31;
    r.objectives(1 / 60);
    assert.equal(r.sites[1].active, mode === "domination");
    a.hp = 60;
    a.last = 0;
    r.act(a, {}, 1 / 60);
    assert.equal(a.hp, 60);
    s.players[0].bot = true;
    while (!s.over) {
      s.step([], 1 / 45);
      s.events.length = 0;
    }
    console.log(mode, maps[map], s.t.toFixed(2), s.score);
    assert(s.score.some(Boolean));
  }
}
