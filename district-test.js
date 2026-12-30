import { chromium } from "playwright";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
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
  const p = await b.newPage({ viewport: { width: 868, height: 526 } });
  const errors = [];
  p.on("console", (e) => {
    if (e.type() === "error") {
      console.log(e.text().slice(0, 320));
      errors.push(e.text().slice(0, 120));
    }
  });
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  await p.addInitScript(
    () => (window.requestAnimationFrame = (f) => (window.nextFrame = f)),
  );
  await p.addInitScript(
    () =>
      (localStorage.fieldGraphics = JSON.stringify({
        quality: 2,
        res: 0,
        scale: 100,
        auto: false,
        rate: 60,
        blur: false,
      })),
  );
  await p.goto("http://localhost:8090/Tacticals.html?local=1&map=5", {
    timeout: 120000,
  });
  await p.evaluate(async () => {
    await testGame.view.assets.ready;
  });
  assert.equal(await p.locator("#maps button").count(), 6);
  for (let id of [5, 6, 7, 8]) {
    await p.evaluate((id) => {
      const t = testGame,
        v = t.view;
      t.choose(id);
      v.scale = 0.78;
      v.resize();
      v.fly(0, true);
    }, id);
    await p.waitForTimeout(600);
    const data = await p.evaluate((id) => {
      const v = testGame.view;
      v.fly(0, true);
      return v.r.domElement.toDataURL("image/jpeg", 0.92);
    }, id);
    if (process.env.SNAP)
      writeFileSync(
        "../lastfly" + id + ".jpg",
        Buffer.from(data.split(",")[1], "base64"),
      );
    await p.evaluate((id) => {
      const t = testGame,
        match = document.getElementById("match");
      match.value = "tdm";
      match.onchange();
      t.begin(id, t.kit());
    }, id);
    await p.waitForTimeout(700);
    const report = await p.evaluate(() => {
      const t = testGame,
        v = t.view,
        s = t.sim,
        p = s.players[0];
      p.pitch = -0.085;
      t.advance(0.05);
      v.play(s, 0, 0.1, 0.016);
      return {
        actors: s.players.length,
        map: s.m.id,
        calls: v.r.info.render.calls,
        tris: v.r.info.render.triangles,
        pines: v.world.s.getObjectByName("Pines").count,
        ground:
          v.world.s.getObjectByName("Terrain").geometry.attributes.position
            .count,
      };
    }, id);
    console.log(report);
    assert.equal(report.actors, 12);
    assert.equal(report.map, id);
    assert(report.pines > 0 && report.ground > 2400);
    if (process.env.SNAP)
      await p.screenshot({ path: "../lastbattle" + id + ".jpg", quality: 92 });
    await p.evaluate(() => {
      const t = testGame,
        p = t.sim.players[0];
      p.reload = 0.98;
      t.view.play(t.sim, 0, 0.6, 0.016);
    });
    if (process.env.SNAP)
      await p.screenshot({ path: "../lastreload" + id + ".jpg" });
    await p.evaluate(() => testGame.leave());
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS four playable new districts, 6v6 roster, reload renders and lobby return",
  );
} finally {
  await b.close();
}
