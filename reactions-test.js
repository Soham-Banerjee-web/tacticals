import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
    "--disable-dev-shm-usage",
  ],
});
try {
  const p = await b.newPage({
    hasTouch: true,
    viewport: { width: 860, height: 420 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (e) => {
    if (e.type() === "error") {
      errors.push(e.text());
      console.log(e.text().slice(0, 600));
    }
  });
  await p.addInitScript(
    () => (window.requestAnimationFrame = (f) => (window.frame = f)),
  );
  await p.goto("http://localhost:8090/", { timeout: 120000 });
  console.log(
    await p.evaluate(async () => {
      const t = testGame,
        v = t.view;
      await v.assets.ready;
      t.begin(0, { ...t.kit(), w: 0, mods: [true, true, false, false] });
      const [me, q, r, h] = t.sim.players;
      Object.assign(me, { x: 0, y: 0, z: 8, yaw: 0, pitch: -0.23 });
      for (let j = 1; j <= 3; j++)
        Object.assign(t.sim.players[j], {
          x: (j - 2) * 1.17,
          y: 0,
          z: 5.02,
          yaw: Math.PI,
          pitch: 0,
        });
      const draw = () => v.play(t.sim, 0, t.sim.t, 0.08);
      draw();
      const check = (ok, why) => {
        if (!ok) throw Error(why);
      };
      const a = v.crowd.actors[2];
      const rig = a.rig;
      check(a && rig, "rig");
      const state = rig.spine.scale.z;
      t.sim.t = 0.34;
      draw();
      check(Math.abs(rig.spine.scale.z - state) > 0.0001, "breathing");
      check(Math.abs(v.crowd.actors[1].rig.turn) > 0.01, "tracking");
      for (const id of [1, 2, 3]) {
        const geo =
            v.crowd.actors[id].body.getObjectByName("FieldKit").geometry,
          attr = geo.attributes.surface;
        const rough = new Set();
        for (let i = 0; i < attr.count; i++)
          rough.add(+attr.getX(i).toFixed(2));
        check(
          [0.15, 0.45, 0.9].every((x) => rough.has(x)),
          "PBR surfaces",
        );
      }
      check(
        v.held.getObjectByName("Norko") &&
          v.held.getObjectByName("Ported") &&
          v.held.getObjectByName("MiniDot"),
        "viewmodel pack",
      );
      check(a.held.getObjectByName("MiniDot"), "other operator optic");
      const harm = (why, amount, x, y) => {
        t.sim.damage(me, r, amount, { x, y, z: 5.2 }, why);
        for (const event of t.sim.events.splice(0)) v.event(event, t.sim, 0);
      };
      harm("limbs", 24, 0.25, 1.27);
      t.sim.t += 0.048;
      draw();
      check(
        rig.hit.shoulder && rig.spine.quaternion.angleTo(rig.baseSpine) > 0.04,
        "shoulder flinch",
      );
      harm("head", 42, 0.04, 1.59);
      t.sim.t += 0.05;
      draw();
      check(
        rig.hit.head && rig.head.quaternion.angleTo(rig.baseHead) > 0.12,
        "head flinch",
      );
      check(
        v.traces.mist.m.count && v.traces.decals.m.count,
        "mist and splatter",
      );
      const head = rig.head.getWorldPosition(rig.head.position.clone());
      harm("head", r.hp, 0.04, 1.59);
      const body = v.collapses[0];
      check(
        body.points[2].bone === rig.head &&
          body.points[2].p.distanceTo(head) < 0.0001,
        "continuous skeleton",
      );
      for (let i = 0; i < 100; i++)
        v.effects(t.sim, 1 / 90, (t.sim.t += 1 / 90));
      draw();
      check(
        body.points.every((b) => Number.isFinite(b.p.y) && b.p.y > 0) &&
          body.points[2].p.y < 0.75,
        "gravity and contacts",
      );
      check(!v.crowd.actors[2] && a.g.visible, "no live duplicate");
      return {
        pose: body.points[2].p.y,
        decals: v.traces.decals.m.count,
        attachments: v.assets.sources.attachments,
      };
    }),
  );
  if (process.env.SNAP) await p.screenshot({ path: "../collapse6.jpg" });
  console.log(
    await p.evaluate(() => {
      const t = testGame,
        v = t.view,
        a = v.traces;
      for (let i = 0; i < 150; i++) {
        a.eject(t.sim.players[0], { x: 0, y: 1, z: 8 });
        a.hit({ x: 0, y: 1, z: 8 }, v.cam.position.clone().set(0, -1, 0));
      }
      v.effects(t.sim, 0.016, 2);
      if (
        a.brass.m.count !== 100 ||
        a.decals.m.count !== 64 ||
        a.mist.m.count !== 64
      )
        throw Error("unbounded pools");
      for (let i = 0; i < 160; i++) v.effects(t.sim, 0.05, 2 + i * 0.05);
      if (
        v.ps.length ||
        v.collapses.length ||
        a.mist.m.count + a.brass.m.count + a.decals.m.count
      )
        throw Error("effect expiry");
      const me = t.sim.players[0];
      me.ads = 1;
      me.pitch = 0;
      me.k.optic = 1;
      v.play(t.sim, 0, 5, 0.023);
      return "PASS breathing, tracking, surface values, shoulder and head flinch, connected collapse, pooled effects and expiry";
    }),
  );
  if (process.env.SNAP) await p.screenshot({ path: "../reticle6.jpg" });
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
