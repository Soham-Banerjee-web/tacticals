import assert from "node:assert/strict";
import { Match, kit, stats, tuneWeapon, cap, spec, eye } from "./src/sim.js";
import { Replay } from "./src/replay.js";
for (const hp of [100, 125, 150]) {
  const s = new Match(3, kit(), kit(), { maxHP: hp });
  const [p, q] = s.players;
  assert.equal(q.hp, hp);
  s.damage(p, q, 25, eye(q), "torso");
  for (let i = 0; i < 610; i++) s.step([], 1 / 90);
  assert.equal(q.hp, hp);
}
for (const [w, variant] of [
  [0, {}],
  [0, { sak: 1 }],
  [1, {}],
  [2, {}],
  [3, {}],
  [3, { minimi: 1 }],
]) {
  const k = { ...kit(), w, ...variant };
  const s = new Match(3, k, kit());
  const p = s.players[0];
  const stat = stats(k);
  assert.equal(p.ammo, stat[8]);
  assert.equal(cap(p), stat[8]);
  const suppress = { ...k, brake: 2 };
  assert(stats(suppress)[4] < stat[4] && stats(suppress)[6] > stat[6]);
  assert(stats({ ...k, rear: 1 })[5] < stat[5]);
  assert(tuneWeapon({ ...k, rear: 2 }).ads > tuneWeapon(k).ads);
  const shots = Math.ceil(125 / (stat[0] * 1.15));
  console.log(
    variant.sak ? "SAK-21" : spec(k).name,
    shots,
    "upper torso hits,",
    Math.round(((shots - 1) * 60000) / stat[1]),
    "ms ideal",
  );
}
for (const bot of [false, true]) {
  const r = new Replay(),
    s = new Match(3, kit(), kit()),
    [p, q] = s.players;
  for (let i = 0; i < 480; i++) {
    q.bot = false;
    s.step([], 1 / 90);
    q.bot = bot;
    r.record(s, 0, s.events);
    s.events = [];
  }
  q.bot = bot;
  s.damage(q, p, 200, eye(p), "head");
  r.record(s, 0, s.events);
  assert.equal(r.clip.killer, 1);
  assert(r.clip.samples.length > 100);
  const origin = q.x;
  q.x += 1;
  const replay = r.next(s, 0.05);
  assert.equal(replay.state.players[1].x, origin);
  assert.equal(replay.state.players[1].bot, bot);
  r.skip();
  assert(!r.clip);
}
console.log(
  "PASS health, recovery, weapon stats, attachments, replay isolation",
);
