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
    viewport: { width: 960, height: 540 },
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
  await shot("command");
  await p.evaluate(() => {
    kits.click();
    document.querySelector("#bench input").value = "Delta";
    document.querySelector("#bench input").dispatchEvent(new Event("input"));
    arm.click();
    tick(2200);
  });
  await shot("workbench");
  await p.evaluate(() => {
    document.querySelector('[data-cat="barrel"]').click();
    const buttons = [...document.querySelectorAll("#groups button")];
    buttons.find((e) => e.textContent === "Heavy").click();
    save.click();
    ops.click();
    tick(2700);
  });
  await shot("operator");
  await p.evaluate(() => {
    save.click();
    solo.click();
  });
  assert.equal(await p.evaluate(() => testGame.sim.players[0].k.barrel), 1);
  assert.equal(await p.evaluate(() => testGame.sim.players[0].slots[1].w), 1);
  await p.keyboard.press("q");
  console.log(
    await p.evaluate(() => {
      const { view: v, sim: s, advance } = testGame,
        gl = v.r.getContext();
      const pixel = new Uint8Array(4);
      function draw() {
        advance(0.04);
        v.play(s, 0, s.t, 0.04);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      }
      tick(performance.now() + 3500);
      draw();
      const start = performance.now();
      for (let i = 0; i < 6; i++) draw();
      return {
        fps: 6000 / (performance.now() - start),
        width: gl.drawingBufferWidth,
        height: gl.drawingBufferHeight,
        heap: performance.memory?.usedJSHeapSize,
        ...v.r.info.memory,
      };
    }),
  );
  assert.equal(await p.evaluate(() => testGame.sim.players[0].slot), 1);
  await shot("reserve");
  await p.evaluate(() => {
    const t = testGame,
      v = t.view,
      p = t.sim.players[0];
    const bolt = v.held.getObjectByName("Bolt"),
      initial = bolt.position.z;
    v.cycle = 0;
    v.play(t.sim, 0, 0.45, 0.026);
    if (bolt.position.z <= initial + 0.01) throw Error("Bolt did not cycle");
    v.play(t.sim, 0, 0.56, 0.11);
    if (Math.abs(bolt.position.z - initial) > 0.0001)
      throw Error("Bolt did not settle");
  });
  await p.reload();
  await p.evaluate(() => {
    document.getElementById("skipLoad").click();
    solo.click();
  });
  assert.equal(await p.evaluate(() => testGame.sim.players[0].k.barrel), 1);
  console.log("PASS action cycle and saved build after reload");
  assert.deepEqual(errors, []);
  console.log("PASS live preview, configured barrel, reserve slot");
} finally {
  await b.close();
}
