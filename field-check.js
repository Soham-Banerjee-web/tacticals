import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const p = await b.newPage({ viewport: { width: 868, height: 526 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (e) => {
  if (e.type() === "error") errors.push(e.text().slice(0, 160));
});
p.setDefaultTimeout(150000);
try {
  await p.addInitScript(() => {
    window.requestAnimationFrame = (f) => (window.nextFrame = f);
    localStorage.fieldGraphics = JSON.stringify({
      quality: 2,
      res: 0,
      scale: 100,
      auto: false,
      rate: 60,
      blur: false,
    });
  });
  await p.goto("http://127.0.0.1:8320/Tacticals.html?map=3");
  await p.evaluate(async () => {
    const t = testGame;
    await t.view.assets.ready;
    await document.fonts.ready;
    const select = document.querySelector("#match");
    select.value = "tdm";
    select.onchange();
    await new Promise((r) => setTimeout(r, 500));
    t.begin(3, t.kit());
    await new Promise((r) => setTimeout(r, 800));
    const a = t.sim.players[0];
    a.pitch = -0.085;
    t.advance(0.05);
    t.view.play(t.sim, 0, 0.1, 0.016);
  });
  await p.screenshot({ path: "results/forest-high.jpg", quality: 90 });
  console.log("High preset rendered", errors);
  if (process.env.SCREEN_ONLY) {
    assert.deepEqual(errors, []);
    await b.close();
    process.exit(0);
  }
  await p.setViewportSize({ width: 640, height: 360 });
  const bench = await p.evaluate(() => {
    const { view: v, sim: s } = testGame,
      r = v.r,
      gl = r.getContext(),
      out = [];
    v.resize();
    for (let i = 0; i < 10; i++) {
      const start = performance.now();
      testGame.advance(0.02);
      v.play(s, 0, 0.2 + i * 0.02, 0.02);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      if (i >= 2) out.push(performance.now() - start);
    }
    return {
      frameMs: out,
      meanFps: 8000 / out.reduce((a, b) => a + b),
      buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      calls: r.info.render.calls,
      memory: r.info.memory,
      jsHeap: performance.memory?.usedJSHeapSize,
    };
  });
  console.log(JSON.stringify(bench));
  mkdirSync("frames", { recursive: true });
  for (let i = 0; i < 25; i++) {
    const data = await p.evaluate((i) => {
      const t = testGame,
        a = t.sim.players[0];
      if (!i) {
        a.ammo = 0;
        a.reload = 1.75;
      }
      t.advance(0.075);
      t.view.play(t.sim, 0, 0.5 + i * 0.075, 0.075);
      return t.view.r.domElement.toDataURL("image/jpeg", 0.84);
    }, i);
    writeFileSync(
      "frames/" + String(i).padStart(2, "0") + ".jpg",
      Buffer.from(data.split(",")[1], "base64"),
    );
  }
  assert.deepEqual(errors, []);
  console.log("PASS captured 25 simulation frames of gameplay");
} finally {
  await b.close();
}
