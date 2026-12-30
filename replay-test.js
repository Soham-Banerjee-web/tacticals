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
    viewport: { width: 760, height: 428 },
  });
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text().slice(0, 130));
      console.log(errors.at(-1));
    }
  });
  p.setDefaultTimeout(150000);
  await p.addInitScript(
    () => (window.requestAnimationFrame = (cb) => (window.tick = cb)),
  );
  await p.goto("http://localhost:8090/");
  await p.evaluate(async () => {
    await testGame.view.assets.ready;
    await document.fonts.ready;
    document.querySelector("#skipLoad").click();
    tick(1800);
  });
  async function shot(name) {
    await p.waitForTimeout(400);
    await p.screenshot({ path: "results/" + name + ".jpg", quality: 90 });
    console.log("captured", name);
  }

  await shot("lobby8");
  assert.equal(await p.locator("#maps button").count(), 6);
  console.log(
    await p.evaluate(() => {
      const t = testGame,
        v = t.view;
      if (!v.assets.models.minimi) throw Error("missing minimi");
      let worst = 0,
        count = 0;
      for (const [i, key] of [
        "ar",
        "smg",
        "sniper",
        "lmg",
        "sak",
        "minimi",
      ].entries())
        for (let optic = 0; optic < 4; optic++) {
          const k = {
            ...t.kit(),
            w: i === 5 ? 3 : i % 4,
            sak: +(i === 4),
            minimi: +(i === 5),
            optic,
            brake: 2,
            mods: [true, true, false, false],
          };
          const g = v.gun(k, true);
          if (
            !g.getObjectByName("Suppressor") ||
            !g.userData.sight ||
            !g.getObjectByName("Norko")
          )
            throw Error(key);
          g.position.set(0.21, -0.1, -0.3);
          g.rotation.set(0.04, -0.08, 0.12);
          t.align(g, key, optic, 1, 1);
          worst = Math.max(worst, t.alignmentError(g, v.handcam));
          count++;
        }
      if (!(worst < 1e-5)) throw Error("drift " + worst);
      const k = { ...t.kit(), w: 3, minimi: 1 };
      t.begin(3, k, null, 0, [], { mode: "range" });
      const s = t.sim,
        me = s.players[0];
      if (me.hp !== 125 || me.ammo !== 80) throw Error("kit");
      me.ads = 1;
      v.play(s, 0, 1, 0.016);
      return { worst, count };
    }),
  );
  await shot("aim8");
  await p.evaluate(() => {
    const t = testGame,
      s = t.sim,
      [me, q] = s.players;
    for (let i = 0; i < 150; i++) t.advance(1 / 30);
    s.damage(q, me, 200, { x: me.x, y: me.y + 1, z: me.z }, "head");
    t.advance(0.02);
    if (t.replay.clip?.killer !== 1) throw Error("replay");
    t.playFrame(0.05);
  });
  await shot("killcam8");
  await p.evaluate(() => {
    const t = testGame;
    const now = t.sim.t;
    t.advance(0.1);
    t.playFrame(0.1);
    if (t.sim.t <= now) throw Error("paused");
    document.getElementById("skipReplay").click();
    if (t.replay.clip) throw Error("skip");
  });
  assert.deepEqual(errors, []);
  console.log("PASS six maps, ADS, M249 loadout, bot replay, live clock, skip");
} finally {
  await b.close();
}
