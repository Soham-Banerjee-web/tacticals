import assert from "node:assert/strict";
import {
  Match,
  layout,
  floor,
  kit,
  maps,
  vec,
  region,
  recoil,
  spread,
  eye,
  ground,
  cap,
  dist,
  clear,
} from "./src/sim.js";
let count = 0;
function check(name, test) {
  test();
  console.log("PASS", name);
  count++;
}
const dt = 1 / 90;
const setup = (i = 0) => {
  let s = new Match(i, kit(), kit()),
    [p, q] = s.players;
  Object.assign(p, { x: 0, y: 0, z: 9, yaw: 0, pitch: 0 });
  Object.assign(q, { x: 0, y: 0, z: 4, yaw: 0, pitch: 0 });
  return { s, p, q };
};
function run(s, n, u = {}) {
  for (let i = 0; i < n; i++) s.step([u], dt);
}
check("Hit zones and multipliers", () => {
  let { q } = setup();
  for (let [x, y, r] of [
    [0, 1.65, 2],
    [0, 1.22, 1.15],
    [0.31, 1.2, 0.85],
    [0, 0.28, 0.85],
  ])
    assert.equal(region(q, vec(x, y, 9), vec(0, 0, -1), 12).mul, r);
});
check("Fire, ADS, recoil control, attachments and reload", () => {
  const { s, p, q } = setup();
  p.k.mods = [true, true, true, true];
  assert.equal(cap(p), 45);
  run(s, 2, { fire: true });
  assert.ok(p.pitch > 0 && p.ads > 0 && q.hp < 125);
  let kick = p.pitch;
  p.pitch -= kick;
  assert.equal(p.pitch, 0);
  run(s, 16, { aim: true });
  assert.equal(p.ads, 1);
  run(s, 1, { reload: true });
  run(s, 170);
  assert.equal(p.ammo, 29);
  run(s, 12);
  assert.equal(p.ammo, 45);
});
check(
  "Hip fire stays unzoomed, interrupts sprint and preserves explicit ADS",
  () => {
    const { s, p, q } = setup();
    run(s, 16, { hip: true, run: true, f: 1 });
    assert.ok(p.ammo < 30 && q.hp < 125 && !p.sprinting && p.burst > 0);
    assert.equal(p.ads, 0);
    run(s, 18, { hip: true, aim: true });
    assert.equal(p.ads, 1);
    run(s, 18, { hip: true });
    assert.equal(p.ads, 0);
    run(s, 1);
    assert.equal(p.burst, 0);
  },
);
check("Completed slide rises smoothly and stays standing", () => {
  const { s, p } = setup();
  run(s, 1, { run: true, f: 1, crouch: true });
  run(s, 59);
  assert.ok(p.slide > 0 && p.pose === 1);
  run(s, 4);
  assert.ok(!p.slide && p.pose === 0 && p.h > 0.79 && p.h < 1.8);
  run(s, 30);
  assert.equal(p.h, 1.8);
  assert.ok(!p.standAfterSlide);
});
check("Auto-stand waits for slide clearance and respects manual crouch", () => {
  const { s, p } = setup();
  run(s, 1, { run: true, crouch: true, f: 1 });
  run(s, 45);
  const roof = { base: 1.07, x: p.x, z: p.z, w: 2, d: 2, h: 0.1, kind: "roof" };
  s.m.boxes.push(roof);
  run(s, 22);
  assert.ok(p.standAfterSlide && p.pose === 1 && p.h < 1.07);
  s.m.boxes.pop();
  run(s, 21);
  assert.equal(p.h, 1.8);
  run(s, 1, { crouch: true });
  run(s, 85);
  assert.equal(p.pose, 1);
});
check("Sliding into prone, then stand", () => {
  let { s, p } = setup();
  run(s, 1, { run: true, crouch: true, f: 1 });
  run(s, 12);
  assert.ok(p.slide > 0 && p.h < 1.2);
  run(s, 1, { prone: true });
  run(s, 21);
  assert.equal(p.slide, 0);
  assert.equal(p.h, 0.62);
  run(s, 1, { jump: true });
  run(s, 24);
  assert.equal(p.h, 1.8);
});
check("Prone against a tight corner cannot leave the arena", () => {
  let { s, p } = setup();
  Object.assign(p, { x: 16.63, z: 20.63, yaw: Math.PI * 0.75 });
  run(s, 1, { prone: true });
  run(s, 120, { f: 1 });
  assert.ok(p.x <= 16.64 && p.z <= 20.64 && p.h === 0.62);
});
check("Climb highrise steps and cross elevated bridge", () => {
  let { s, p } = setup(1);
  Object.assign(p, { x: 12, z: 16 });
  run(s, 280, { f: 1 });
  assert.equal(p.y, 3);
  run(s, 440, { r: -1 });
  assert.equal(p.y, 3);
  assert.ok(p.x < -7.5);
});
check("Knife lunge rejects weapon switch mid-melee, then permits swap", () => {
  const { s, p, q } = setup();
  q.z = 7.1;
  run(s, 1, { melee: true });
  run(s, 1, { swap: true });
  assert.equal(p.k.w, 0);
  run(s, 35);
  assert.equal(q.hp, 0);
  assert.equal(s.events.find((e) => e.type === "death").why, "backstab");
  run(s, 1, { swap: true });
  assert.equal(p.k.w, 1);
});
check("Front strike 100 and melee range limit", () => {
  let { s, p, q } = setup();
  q.yaw = Math.PI;
  q.z = 7.1;
  run(s, 1, { melee: true });
  run(s, 14);
  assert.equal(s.events.find((e) => e.type === "hit").amount, 100);
  let a = setup();
  run(a.s, 1, { melee: true });
  run(a.s, 15);
  assert.equal(a.q.hp, 125);
});
check("Frag cooked in hand self-detonates once and resets on respawn", () => {
  const { s, p } = setup();
  run(s, 1, { pin: true, hold: true });
  run(s, 315, { hold: true });
  assert.equal(p.hp, 0);
  assert.equal(p.kills, 0);
  assert.equal(s.bombs.length, 0);
  assert.equal(s.events.filter((e) => e.type === "boom").length, 1);
  run(s, 244);
  assert.equal(p.hp, 125);
  assert.equal(p.cook, 0);
});
check("Frag bounces off wall, blast damage falls off", () => {
  const { s, p, q } = setup();
  p.z = 18;
  p.yaw = Math.PI;
  run(s, 1, { pin: true });
  run(s, 19);
  assert.ok(s.bombs[0].v.z < 0);
  q.z = 14;
  s.blast(p, vec(0, 1, 18), 6, 110, "frag");
  assert.ok(p.hp > 0 && p.hp < 20);
  assert.ok(q.hp > 50 && q.hp < 125);
});
check(
  "Thermite sticks to player, follows movement and burns for five seconds",
  () => {
    const { s, p, q } = setup();
    p.k.gren = 1;
    p.pitch = -0.13;
    run(s, 1, { pin: true });
    run(s, 28);
    let b = s.bombs[0];
    assert.equal(b.follow, 1);
    let x = b.x;
    q.x += 0.75;
    run(s, 1);
    assert.equal(b.x, x + 0.75);
    assert.ok(q.hp < 125);
    run(s, 399);
    assert.equal(q.hp, 0);
    assert.equal(s.bombs.length, 1);
    run(s, 55);
    assert.equal(s.bombs.length, 0);
  },
);
for (let [name, pitch] of [
  ["floor", -1.35],
  ["wall", 0],
])
  check("Thermite sticks to " + name, () => {
    const { s, p, q } = setup();
    p.k.gren = 1;
    p.z = 18;
    p.yaw = Math.PI;
    p.pitch = pitch;
    run(s, 1, { pin: true });
    run(s, 30);
    let b = s.bombs[0];
    assert.ok(b.stuck);
    let pos = vec(b.x, b.y, b.z);
    run(s, 40);
    assert.equal(dist(pos, b), 0);
    if (name === "floor") assert.ok(b.y < 0.1);
    else assert.ok(b.z > 20.8);
  });
check(
  "Recon, airstrike and drone unlocks, impacts and charge consumption",
  () => {
    const { s, p, q } = setup(2);
    p.z = 29;
    q.z = 15;
    q.y = -0.31;
    for (let i = 0; i < 7; i++) {
      q.hp = 100;
      s.damage(p, q, 120, eye(q), "head");
    }
    assert.ok(p.uav > 0 && p.air && p.drone);
    assert.equal(s.events.filter((e) => e.type === "award").length, 3);
    p.pitch = -0.125;
    q.hp = 100;
    run(s, 1, { air: true });
    assert.equal(s.strikes.length, 4);
    run(s, 190);
    assert.equal(q.hp, 0);
    run(s, 1, { drone: true });
    run(s, 210);
    assert.equal(s.events.filter((e) => e.type === "boom").length, 9);
    assert.ok(!p.air && !p.drone);
  },
);
check("Cycle weapons without replenishing magazines", () => {
  let { s, p } = setup();
  p.ammo = 2;
  for (let i = 0; i < 4; i++) run(s, 1, { swap: true });
  assert.equal(p.ammo, 2);
});
check("Jumping against a low rooftop parapet stays in bounds", () => {
  let { s, p } = setup(1);
  Object.assign(p, { x: 20.4, z: 0, yaw: Math.PI / 2 });
  run(s, 1, { jump: true });
  run(s, 112, { f: 1, run: true });
  assert.ok(p.x <= s.m.X - 0.36);
});
let seed = 7041;
Math.random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
for (let i = 0; i < maps.length; i++)
  check("Full six-combatant match on " + maps[i], () => {
    let s = new Match(i, kit());
    s.players[0].bot = true;
    let shots = 0,
      kills = 0;
    for (let j = 0; j < 27100 && !s.over; j++) {
      s.step([], dt);
      for (let e of s.events) {
        if (e.type === "shot") shots++;
        if (e.type === "death") kills++;
      }
      s.events.length = 0;
      for (let p of s.players)
        assert.ok(
          Number.isFinite(p.y) &&
            Math.abs(p.x) <= s.m.X &&
            Math.abs(p.z) <= s.m.Z,
        );
    }
    console.log(
      "  ",
      s.t.toFixed(1) + " s, " + shots + " shots, " + kills + " eliminations",
    );
    assert.ok(s.over && kills >= 10);
  });
check(
  "Tactical sprint stamina, slide roll and friction, hold C, prone rear limb and recovery",
  () => {
    const { s, p } = setup(2);
    p.x = 4.5;
    p.z = 37;
    run(s, 45, { run: true, f: 1 });
    assert.ok(p.sprint > 0.94 && p.stamina < 92);
    run(s, 1, { run: true, crouch: true, low: true, f: 1 });
    const initial = p.z;
    run(s, 12, { low: true });
    let mid = p.z;
    run(s, 12, { low: true });
    assert.ok(p.roll > 0.04 && initial - mid > mid - p.z);
    run(s, 32, { low: true });
    assert.equal(p.pose, 2);
    assert.equal(p.h, 0.62);
    const rear = region(
      p,
      vec(p.x + 1, p.y + 0.2, p.z + 1.1),
      vec(-1, 0, 0),
      5,
    );
    assert.equal(rear.mul, 0.85);
    run(s, 200);
    assert.equal(p.stamina, 100);
  },
);
check("Wall behind hips prevents prone, tap C reduces spread", () => {
  const { s, p } = setup();
  p.z = 20.5;
  run(s, 1, { prone: true });
  assert.ok(p.blocked && p.pose === 0);
  let wide = spread(p);
  run(s, 1, { crouch: true, low: true });
  run(s, 25);
  assert.ok(p.pose === 1 && p.h === 1.22 && spread(p) < wide);
});
check("Jump, landing camera dip and scaled fall damage", () => {
  const { s, p } = setup();
  run(s, 1, { jump: true });
  run(s, 42);
  assert.ok(p.y > 1 && p.y < 1.16);
  run(s, 49);
  assert.ok(p.dip > 0 && p.hp === 125);
  for (let y of [4, 6]) {
    Object.assign(p, { y, fallOrigin: y, grounded: false, hp: 125, vy: 0 });
    run(s, 110);
    assert.equal(p.hp, 125 - Math.round((y - 2.8) * 23));
    assert.ok(p.grounded);
  }
});
check(
  "MK-62 continuous burst, looping horizontal pattern, prone and attachment control",
  () => {
    const { s, p } = setup();
    p.k.w = 3;
    p.k.mods.fill(false);
    p.ammo = cap(p);
    const curve = Array.from({ length: 32 }, (_, i) => recoil(p, i));
    assert.deepEqual(curve.slice(8, 20), curve.slice(20));
    assert.ok(curve[0].y > curve[8].y && curve[0].x > 0 && curve[9].x < 0);
    run(s, 300, { fire: true });
    assert.ok(p.burst >= 29 && p.burst <= 32);
    for (const [axis, key] of [
      ["x", "rx"],
      ["y", "ry"],
    ]) {
      const sum = curve.slice(0, p.burst).reduce((n, v) => n + v[axis], 0);
      assert.ok(Math.abs(p[key] - sum) < 1e-8);
    }
    p.k.mods.fill(true);
    assert.equal(cap(p), 98);
    assert.ok(recoil(p, 0).x < 0.4 * curve[0].x);
    p.pose = 2;
    assert.ok(recoil(p, 0).y < 0.04 * curve[0].y);
  },
);
check(
  "Human seats 2 through 12 on every map, no bot fill and no 13th player",
  () => {
    for (let i = 0; i < maps.length; i++)
      for (let n = 2; n <= 12; n++) {
        const s = new Match(i, kit(), Array.from({ length: n - 1 }, kit), {
          mode: "tdm",
        });
        assert.ok(
          !s.teams && s.players.length === n && !s.players.some((v) => v.bot),
        );
        assert.equal(new Set(s.players.map((p) => p.x + "," + p.z)).size, n);
      }
    assert.throws(
      () => new Match(0, kit(), Array.from({ length: 12 }, kit)),
      RangeError,
    );
  },
);
function complete(s) {
  s.players.forEach((p) => (p.bot = true));
  while (!s.over && s.t < 301) {
    s.step([], dt);
    s.events.length = 0;
  }
  console.log(
    "  ",
    s.t.toFixed(1) + "s,",
    s.score.join("–"),
    JSON.stringify(s.decisions),
  );
  assert.ok(s.over && s.score[0] + s.score[1] > 9);
  assert.ok(s.score.includes(50) || s.t >= 300);
  assert.ok(s.players.every((p) => Number.isFinite(p.x + p.y + p.z)));
}
check(
  "Full Canal 6v6 with controlled LMG opening, five eliminations, airstrike and bot finish",
  () => {
    let s = new Match(2, { ...kit(), w: 3, gren: 1 }, null, {
      mode: "tdm",
      difficulty: 1,
    });
    const [p] = s.players;
    s.players.forEach((v) => (v.bot = false));
    Object.assign(p, { x: 4.5, y: 0, z: 36, yaw: 0 });
    run(s, 32, { f: 1, run: true });
    run(s, 1, { f: 1, run: true, crouch: true });
    run(s, 14);
    assert.ok(p.slide > 0);
    run(s, 1, { prone: true });
    run(s, 24);
    assert.equal(p.pose, 2);
    run(s, 1, { prone: true });
    run(s, 24);
    Object.assign(p, { x: 0, y: 0, z: 29, yaw: 0 });
    run(s, 30, { aim: true });
    for (let i = 1; i <= 9; i += 2) {
      const q = s.players[i];
      Object.assign(q, { x: 0, y: -0.31, z: 19 });
      for (let j = 0; j < 90 && q.hp > 0; j++) {
        p.yaw = 0;
        p.pitch = Math.atan2(q.y + q.h * 0.67 - eye(p).y, 10);
        run(s, 1, { fire: true });
      }
      assert.equal(q.hp, 0);
    }
    assert.ok(p.uav && p.air && p.kills === 5);
    p.pitch = -0.125;
    p.yaw = 0;
    run(s, 1, { air: true });
    assert.equal(s.strikes.length, 4);
    run(s, 196);
    assert.equal(s.events.filter((e) => e.type === "boom").length, 4);
    assert.ok(!p.air);
    p.pitch = -0.42;
    run(s, 1, { pin: true });
    run(s, 45);
    assert.ok(s.bombs[0].stuck);
    complete(s);
  },
);
for (let i = 0; i < maps.length; i++)
  check(
    "6v6 " + ["Recruit", "Regular", "Veteran"][i % 3] + " on " + maps[i],
    () => {
      const s = new Match(i, kit(), null, { mode: "tdm", difficulty: i % 3 });
      assert.equal(s.players.filter((p) => p.team === 0).length, 6);
      assert.equal(s.players.filter((p) => p.team === 1).length, 6);
      s.damage(s.players[0], s.players[2], 120, eye(s.players[2]), "head");
      assert.equal(s.players[2].hp, 125);
      complete(s);
    },
  );
check(
  "Identical snapped cover and clear routes from every spawn on all nine maps",
  () => {
    for (let i = 0; i < maps.length; i++) {
      const m = layout(i);
      assert.deepEqual(m, layout(i));
      const props = m.boxes.filter((b) => b.key);
      assert.equal(props.length, [8, 8, 8, 10, 12, 10, 8, 10, 8][i]);
      for (const o of props) {
        assert.equal(o.base, floor(m, o.x, o.z));
        for (const [x, z] of m.spawns)
          assert.ok(
            Math.hypot(
              Math.max(0, Math.abs(o.x - x) - o.w / 2),
              Math.max(0, Math.abs(o.z - z) - o.d / 2),
            ) >= 2.15,
          );
        for (const b of m.boxes)
          if (b !== o)
            assert.ok(
              Math.abs(o.x - b.x) >= (o.w + b.w) / 2 ||
                Math.abs(o.z - b.z) >= (o.d + b.d) / 2,
            );
      }
      // Flood-fill a standing player's walkable ground using a 0.5 metre grid.
      const q = [[0, 0]],
        seen = new Set();
      for (let n = 0; n < q.length; n++) {
        const [x, z] = q[n],
          key = x + "," + z;
        if (
          seen.has(key) ||
          Math.abs(x) >= m.X ||
          Math.abs(z) >= m.Z ||
          m.boxes.some(
            (b) =>
              b.base < 1.8 &&
              Math.abs(b.x - x) < b.w / 2 + 0.36 &&
              Math.abs(b.z - z) < b.d / 2 + 0.36,
          )
        )
          continue;
        seen.add(key);
        q.push([x + 0.5, z], [x - 0.5, z], [x, z + 0.5], [x, z - 0.5]);
      }
      for (const [x, z] of m.spawns)
        assert.ok(
          seen.has(Math.round(x * 2) / 2 + "," + Math.round(z * 2) / 2),
          [i, x, z].join(),
        );
    }
  },
);
check(
  "Independent weapon slots, interrupted reload, attachments and re-equip",
  () => {
    const s = new Match(
      1,
      {
        ...kit(),
        second: { ...kit(), w: 1, optic: 3, mods: [false, true, true, false] },
      },
      kit(),
    );
    const p = s.players[0];
    p.ammo = 8;
    run(s, 1, { reload: true });
    assert(p.reload > 0);
    run(s, 1, { swap: true });
    assert.equal(p.ammo, 48);
    assert.equal(p.k.optic, 3);
    assert.equal(p.reload, 0);
    p.ammo = 17;
    run(s, 1, { swap: true });
    assert.equal(p.ammo, 8);
    run(s, 1, { swap: true });
    assert.equal(p.ammo, 17);
  },
);
check("Co-op bot fill and opposed team damage", () => {
  for (const side of [0, 1]) {
    let s = new Match(3, kit(), [kit()], {
      party: true,
      sides: [0, side],
      fill: 6,
    });
    let [a, b] = s.players;
    assert.equal(s.players.filter((p) => p.bot).length, 4);
    a.inv = b.inv = 0;
    s.damage(a, b, 15, eye(b), "head");
    assert.equal(b.hp, side ? 110 : 125);
    assert(s.players.some((p) => p.team === 1));
  }
});
console.log(count + " checks passed");
