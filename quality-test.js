import { chromium } from "playwright";
import express from "express";
import assert from "node:assert/strict";
const server = express()
  .use("/tacticals/assets", express.static("docs/assets"))
  .use("/tacticals/surfaces", express.static("docs/surfaces"))
  .use("/tacticals", express.static("dist"))
  .listen(8123);
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
  ],
});
try {
  const quality = +(process.env.PRESET ?? 3),
    errors = [];
  const p = await b.newPage({
    viewport: { width: 800, height: 450 },
    hasTouch: true,
  });
  p.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error" || m.text().includes("Keeping built-in")) {
      console.warn(m.text().slice(-1200));
      errors.push(m.text().slice(-600));
    }
  });
  p.setDefaultTimeout(150000);
  await p.addInitScript((q) => {
    window.requestAnimationFrame = (f) => (window.tick = f);
    localStorage.fieldGraphics = JSON.stringify({
      quality: q,
      scale: 100,
      auto: false,
      rate: 60,
    });
  }, quality);
  await p.goto("http://localhost:8123/tacticals/Tacticals.html?map=4");
  const local = await p.evaluate(async () => {
    const { view, begin, kit } = testGame;
    await view.assets.ready;
    const k = kit();
    k.w = 0;
    k.operator = 0;
    k.optic = 1;
    begin(4, k, null, 0, [], { mode: "tdm", size: 6, difficulty: 1 });
    await view.world.stream;
    const gl = view.r.getContext();
    return [
      view.assets.sources,
      gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      ),
      [...view.world.upgrades],
    ];
  });
  console.log("Loaded", local);
  assert.equal(Object.values(local[0]).filter((a) => a === "local").length, 15);
  if (quality >= 2) assert.ok(local[2].includes("asphalt"));
  const check = async (step) => {
    const stats = await p.evaluate(async (step) => {
      const { sim, view: v } = testGame,
        a = sim.players[0],
        r = v.r;
      if (step === 2) {
        v.scale = 0.68;
        v.resize();
      }
      if (step === 3) {
        a.k.optic = 2;
        a.ads = 1;
      }
      testGame.advance(0.015);
      if (step === 3) a.ads = 1;
      if (step === 4) {
        a.ads = 0;
        a.k.optic = 1;
        a.reload = 1.2;
      }
      const t = performance.now();
      testGame.playFrame(0.016);
      const gl = r.getContext();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      return {
        ms: Math.round(performance.now() - t),
        present: { ...v.present },
        draws: r.info.render.calls,
        memory: r.info.memory,
        heap: performance.memory?.usedJSHeapSize,
        err: gl.getError(),
        scope: !document.getElementById("scope").hidden,
        phase: step,
      };
    }, step);
    console.log(JSON.stringify(stats));
    assert.equal(stats.err, 0);
    assert.deepEqual(errors, []);
    if (quality >= 3 && step === 1) assert.equal(stats.present.reuse, true);
    if (quality >= 1 && step === 2) assert.equal(stats.present.w, 544);
    if (step === 3) assert.equal(stats.scope, true);
    return stats.ms;
  };
  for (let i = 0; i < 5; i++) {
    await check(i);
    if (i === 1 && process.env.SAMPLES) {
      const samples = [];
      for (let j = 0; j < +process.env.SAMPLES; j++) samples.push(await check(-1));
      const mean = samples.reduce((a, b) => a + b) / samples.length;
      console.log("Warmed mean frame + sync (ms)", mean, "frames/s", 1000 / mean);
    }
    if (i === 1 || i > 2)
      await p.screenshot({
        path: "results/mill13-" + quality + "-" + i + ".jpg",
        quality: 94,
      });
  }
  console.log("PASS weapon and world resolutions, sight and reload");
} finally {
  await b.close();
  server.close();
}
