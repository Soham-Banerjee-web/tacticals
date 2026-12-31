import { chromium } from "playwright";
import express from "express";
import assert from "node:assert/strict";
const server = express()
  .use("/tacticals/assets", express.static("docs/assets"))
  .use("/tacticals/surfaces", express.static("docs/surfaces"))
  .use("/tacticals", express.static("dist"))
  .listen(8178);
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--disable-dev-shm-usage",
  ],
});
try {
  const p = await browser.newPage({
    viewport: { width: 720, height: 405 },
    hasTouch: true,
  });
  p.setDefaultTimeout(180000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error(m.text().slice(-800));
    }
  });
  await p.addInitScript(() => {
    window.requestAnimationFrame = (f) => (window.tick = f);
    localStorage.fieldGraphics = JSON.stringify({
      quality: 1,
      scale: 70,
      auto: false,
      rate: 60,
    });
  });
  await p.goto("http://localhost:8178/tacticals/Tacticals.html?map=4", {
    waitUntil: "domcontentloaded",
  });
  await p.evaluate(async () => {
    await testGame.view.assets.ready;
  });
  console.log("assets ready");
  for (const [i, id] of [4, 3, 5, 6, 7, 8].entries()) {
    const stats = await p.evaluate(
      async ({ i, id }) => {
        const { begin, kit, view } = testGame;
        const k = kit();
        k.operator = i % 3;
        k.w = i % 4;
        k.optic = 1;
        if (i === 4) k.variant = 1;
        begin(id, k, null, 0, [], { mode: "tdm", size: 6, difficulty: 1 });
        await view.world.stream;
        const { sim } = testGame,
          q = sim.players[0],
          gl = view.r.getContext();
        function frame() {
          testGame.advance(1 / 60);
          view.play(sim, 0, sim.t, 1 / 60);
          gl.readPixels(
            0,
            0,
            1,
            1,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            new Uint8Array(4),
          );
        }
        frame();
        frame();
        const t = performance.now();
        frame();
        frame();
        const ms = (performance.now() - t) / 2;
        return {
          id,
          ms: Math.round(ms),
          err: gl.getError(),
          draws: view.r.info.render.calls,
          memory: view.r.info.memory,
          renderer: gl.getParameter(
            gl.getExtension("WEBGL_debug_renderer_info")
              .UNMASKED_RENDERER_WEBGL,
          ),
          detail: view.world.s.getObjectByName("Weathered surface fragments")
            ?.count,
        };
      },
      { i, id },
    );
    console.log(JSON.stringify(stats));
    assert.equal(stats.err, 0);
    assert(stats.detail > 100);
    await p.screenshot({ path: `results/polish-${id}.jpg`, quality: 91 });
    assert.deepEqual(errors, []);
  }
  console.log("PASS all six active maps rendered, native assets, no GL errors");
} finally {
  await browser.close();
  server.close();
}
