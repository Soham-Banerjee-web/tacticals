import assert from "node:assert/strict";
import { Match, kit, maps, ground, spec, cap } from "./src/sim.js";
import { materialAt, indoors } from "./src/surface.js";
const dt = 1 / 90;
function tick(s, u, n = 1) {
  for (let i = 0; i < n; i++) s.step([u], dt);
}
for (const id of [4, 3, 5, 6, 7, 8]) {
  const s = new Match(id, kit(), kit(), { mode: "domination" });
  const m = s.m,
    p = s.players[0],
    rail = m.boxes.find((b) => b.kind === "barrierLine");
  const x = rail.x,
    z = rail.z + rail.d / 2 + 0.74;
  Object.assign(p, { x, z, y: ground(m, x, z), yaw: 0 });
  tick(s, { jump: true, f: 1 });
  assert.ok(p.traversal, maps[id] + " vault begins");
  tick(s, { fire: true }, 14);
  assert.ok(!p.shots && p.vault > 0.3);
  for (let i = 0; i < 65; i++) {
    tick(s, {});
    assert.ok(
      m.boxes.every(
        (b) =>
          Math.abs(b.x - p.x) >= b.w * 0.5 + 0.36 ||
          Math.abs(b.z - p.z) >= b.d * 0.5 + 0.36 ||
          p.y + 1.8 <= b.base + 0.0001 ||
          p.y >= b.base + b.h - 0.0001,
      ),
      "no vault penetration",
    );
  }
  assert.ok(!p.traversal && p.grounded && p.z < rail.z - rail.d / 2 - 0.36);
  assert.ok(s.events.some((e) => e.type === "land"));
  const reachable = Array.from(m.grid.values()).some(
    (point) => indoors(m, point) && point.n.length > 0,
  );
  if (m.boxes.some((o) => o.kind === "roof" && o.base > 0))
    assert.ok(reachable);
  console.log(
    "PASS",
    maps[id],
    "forward vault and landing",
    reachable ? "with indoor navigation" : "",
  );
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
  const s = new Match(4, k, kit()),
    p = s.players[0];
  tick(s, { f: 1, run: true }, 18);
  assert.ok(p.sprinting);
  tick(s, { hip: true });
  assert.ok(!p.shots);
  tick(s, {}, 29);
  assert.equal(p.shots, 1);
  assert.equal(p.ads, 0);
  tick(s, {}, 90);
  tick(s, { reload: true });
  assert.ok(p.reload);
  tick(s, { fire: true });
  assert.equal(p.reload, 0);
  assert.equal(p.ammo, cap(p) - 2);
  tick(s, {}, 100);
  p.ammo = 0;
  tick(s, { fire: true }, 14);
  assert.ok(p.reload);
  tick(s, {}, 400);
  assert.equal(p.ammo, cap(p));
  const before = p.shots;
  tick(s, { fire: true }, 90);
  assert.equal(p.shots - before, Math.ceil(spec(k).rpm / 60));
  const peak = p.pitch;
  tick(s, {}, 40);
  assert.ok(p.pitch < peak);
  console.log(
    "PASS",
    variant.sak ? "SAK-21" : spec(k).name,
    "sprint tap, reload interruption, empty reload, burst cadence and recoil recovery",
  );
}
for (const blocked of [false, true]) {
  const s = new Match(4, kit(), kit()),
    p = s.players[0];
  s.m.boxes = [{ x: 0, z: 0, w: 3, d: 3, kind: "crate", base: 0, h: 1.35 }];
  if (blocked)
    s.m.boxes.push({ x: 0, z: 0, w: 4, d: 8, kind: "roof", base: 2.4, h: 0.4 });
  Object.assign(p, { x: 0, y: 0, z: 2.1, yaw: 0 });
  tick(s, { jump: true, f: 1 });
  assert.equal(!!p.traversal, !blocked);
  tick(s, {}, 90);
  assert.equal(p.y, blocked ? 0 : 1.35);
}
assert.equal(materialAt({ id: 5, boxes: [] }, { x: 1, y: 0, z: 0 }), "snow");
assert.equal(materialAt({ id: 2 }, { x: 0, y: -0.3, z: 7 }), "water");
console.log("PASS deep mantle, headroom rejection and terrain materials");

// Isolated Web Speech contract test. No synthesized output or network needed.
const { radio } = await import("./src/announcer.js");
const voices = [
  { lang: "en-GB", localService: false },
  { lang: "fr", localService: true },
];
const spoken = [];
let cancels = 0;
globalThis.SpeechSynthesisUtterance = class {
  constructor(text) {
    this.text = text;
  }
};
globalThis.speechSynthesis = {
  getVoices: () => voices,
  speak(msg) {
    spoken.push(msg);
  },
  cancel() {
    cancels++;
  },
};
const team = new Match(4, kit(), kit(), {
  mode: "domination",
  party: true,
  sides: [0, 1],
});
radio.update(team, 0, false);
radio.update(team, 0, true);
assert.equal(spoken.length, 0);
voices.push({ lang: "en-US", localService: true });
team.sites[0].owner = 0;
radio.update(team, 0, true);
assert.equal(spoken[0].text, "Alpha secured.");
assert.equal(spoken[0].voice, voices[2]);
radio.event({ type: "award", id: 0, text: "Precision Airstrike" }, team, 0);
assert.equal(spoken.at(-1).text, "Airstrike ready.");
radio.event({ type: "inbound", id: 1 }, team, 0);
assert.equal(spoken.at(-1).text, "Incoming airstrike.");
radio.mute(true);
assert.equal(cancels, 3);
radio.update(team, 0, true);
assert.equal(spoken.length, 3);
radio.mute(false);
team.t = 7;
radio.update(team, 0, true);
team.score = [10, 0];
radio.end(team, 0);
assert.equal(spoken.at(-1).text, "Victory.");
radio.stop();
assert.equal(cancels, 4);
console.log(
  "PASS optional speech logic with mocked local and remote voices, priorities, mute and stop",
);
