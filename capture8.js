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
    viewport: { width: 640, height: 360 },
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

  for (const version of ["before7", "Tacticals"]) {
    await p.goto("http://localhost:8090/" + version + ".html?local=1");
    await p.evaluate(async () => {
      const t = testGame;
      await t.view.assets.ready;
      await document.fonts.ready;
      skipLoad.click();
      t.begin(3, t.kit(), null, 0, [], { mode: "range" });
      window.elapsed = t.sim.t;
      window.time = performance.now();
    });
    const start = Date.now();
    for (let i = 0; i < 12; i++) {
      await p.evaluate((i) => {
        const t = testGame,
          s = t.sim;
        if (i === 2) document.getElementById("taim").click();
        for (let j = 0; j < 4; j++) {
          s.step([{ aim: i > 1, fire: i > 5 && i < 10 }], 1 / 90);
          for (let e of s.events) t.feedback(e);
          s.events.length = 0;
        }
        tick((time += 123));
        if (i === 6 && s.players[0].ads < 0.99) throw Error("Aim released");
      }, i);
      await p.screenshot({
        path: "../recording/" + version + i + ".jpg",
        quality: 88,
      });
    }
    console.log(version, 12000 / (Date.now() - start), "capture fps");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
