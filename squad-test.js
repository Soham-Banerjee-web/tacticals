// Headless movement, decision and replay regressions. No renderer or peers required.
import assert from "node:assert/strict";
import { Match, kit, eye, dist, vec } from "./src/sim.js";
import { Replay } from "./src/replay.js";
let seed = 1201323;
Math.random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const dt = 1 / 90;
const move = (s, u, n = 1) => {
  for (let i = 0; i < n; i++) s.step([u], dt);
};
function arena() {
  const s = new Match(4, kit(), kit());
  s.m.boxes = [];
  Object.assign(s.players[0], { x: 0, y: 0, z: 0, yaw: 0 });
  return s;
}
{
  const s = arena(),
    [p] = s.players;
  move(s, { jump: true });
  move(s, {}, 82);
  assert(!p.grounded && p.vy < 0);
  move(s, { jump: true });
  move(s, {}, 8);
  assert(p.vy > 3 && !p.grounded && !p.jumpBuffer);
  const ledge = arena(),
    [v] = ledge.players;
  ledge.m.boxes = [{ x: 0, z: 0, w: 2, d: 2, h: 1, base: 0 }];
  Object.assign(v, { x: 0, y: 1, z: -1.34, mz: -4 });
  move(ledge, { f: 1 }, 3);
  assert(!v.grounded);
  move(ledge, { jump: true });
  assert(v.vy > 4);
  move(ledge, {}, 5);
  move(ledge, { jump: true });
  assert(v.vy < 4.2);
  console.log("PASS buffered landing input and single late ledge jump");
}
{
  const s = arena(),
    [p] = s.players;
  move(s, { f: 1 }, 2);
  assert(p.mz < -2.5);
  move(s, { f: -1 }, 3);
  assert(p.mz > 0);
  move(s, {}, 10);
  assert(Math.abs(p.mz) < 0.04);
  move(s, { hip: true });
  move(s, {}, 3);
  move(s, { hip: true });
  assert.equal(p.queued, "hip");
  move(s, {}, 20);
  assert.equal(p.shots, 2);
  assert.equal(p.ads, 0);
  move(s, { run: true, f: 1, crouch: true });
  move(s, { r: 1 }, 58);
  assert(p.heading > 0.19 && p.heading < 0.35);
  move(s, {}, 20);
  assert(!p.pose && !p.slide);
  console.log(
    "PASS initial acceleration, counter-strafe, shot buffer and bounded slide steering",
  );
}
{
  const match = new Match(4, kit(), null, { mode: "tdm" });
  const [scout, enemy, support] = match.players;
  for (const p of match.players) p.hp = 0;
  Object.assign(scout, { x: 0, y: 0, z: 8, yaw: 0, bot: true, hp: 125 });
  Object.assign(enemy, { x: 0, y: 0, z: 0, hp: 125 });
  Object.assign(support, { x: 9, y: 0, z: 1, yaw: Math.PI / 2, hp: 125 });
  match.m.boxes = [{ x: 5, z: 0, w: 0.7, d: 3, h: 2, base: 0 }];
  match.bot(scout, dt);
  assert.equal(scout.target, enemy.id);
  match.t = 0.2;
  enemy.z = -3;
  const u = match.bot(support, dt);
  assert.equal(support.target, null);
  assert.equal(match.tactics.relays, 1);
  assert.equal(support.memory.z, 0);
  assert(!u.fire);
  assert(Math.abs(support.yaw - Math.PI / 2) < 0.1);
  match.t = 3;
  support.expires = 0;
  support.yaw = Math.PI / 2;
  support.ammo = 2;
  assert(match.bot(support, dt).reload);
  assert.equal(match.tactics.relays, 1);
  match.t = 4;
  match.bombs = [{ id: enemy.id, x: 9, y: 0.1, z: 2, life: 0.67 }];
  assert(!match.bot(support, dt).fire);
  assert.equal(support.task, "evade");
  assert(support.goal.z < support.z);
  console.log(
    "PASS line-of-sight team reports, occlusion, bounded turning, stale contacts, tactical reload and grenade evasion",
  );
}
for (const map of [4, 3, 5, 6, 7, 8]) {
  const s = new Match(map, kit(), null, { mode: "hardpoint" });
  const keys = (t) =>
    s.players
      .filter((p) => p.team === t)
      .map((p) => [p.k.w, !!p.k.sak, !!p.k.minimi]);
  assert.deepEqual(keys(0), keys(1));
  const active = s.sites.find((a) => a.active);
  for (const p of s.players) p.inv = 1; // isolate the initial objective assignment
  for (const p of s.players) {
    s.bot(p, dt);
    assert(dist(p.goal, active) < 3.6);
  }
  for (const team of [0, 1]) {
    const positions = new Set(
      s.players
        .filter((p) => p.team === team)
        .map((p) => p.goal.x + "," + p.goal.z),
    );
    assert(positions.size >= 4);
  }
}
console.log(
  "PASS six districts, mirrored bot kit distribution and separate capture stations",
);
for (const fps of [15, 30, 60, 90, 120]) {
  const s = arena(),
    [p, q] = s.players,
    r = new Replay();
  for (let i = 0; i < 500; i++) {
    move(s, {});
    if (i === 490) s.damage(q, p, 40, eye(p), "torso");
    if (i === 499) s.damage(q, p, 100, eye(p), "head");
    r.record(s, 0, s.events);
    s.events = [];
  }
  const t = s.t,
    tape = [];
  let frames = 0;
  while (r.clip && frames++ < fps * 6) {
    const f = r.next(s, 1 / fps);
    if (f) tape.push(...f.state.events);
  }
  assert.equal(s.t, t);
  assert.equal(tape.filter((e) => e.type === "hit").length, 2);
  assert.equal(tape.filter((e) => e.type === "death").length, 1);
  assert(!r.clip && frames / fps < 5.15);
}
console.log(
  "PASS all replay hits delivered once before respawn at 15/30/60/90/120 Hz",
);
