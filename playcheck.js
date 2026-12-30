import { chromium } from "playwright";
import assert from "node:assert/strict";
const baseline = !!process.env.BEFORE,
  quality = +(process.env.QUALITY || 1),
  frames = +(process.env.FRAMES || 4);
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
  p.setDefaultTimeout(200000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      console.log(m.text().slice(0, 320));
      errors.push(m.text().slice(0, 100));
    }
  });
  await p.addInitScript((q) => {
    window.requestAnimationFrame = (f) => (window.stepFrame = f);
    localStorage.fieldGraphics = JSON.stringify({
      quality: q,
      auto: false,
      scale: +new URL(location.href).searchParams.get("scale") || 100,
    });
  }, quality);
  await p.goto(
    "http://localhost:" +
      (baseline ? 8097 : 8090) +
      "/Tacticals.html?local=1&map=4&scale=" +
      (process.env.SCALE || 100) +
      "",
    { timeout: 150000 },
  );
  await p.evaluate(async () => {
    await testGame.view.assets.ready;
    skipLoad.click();
  });
  for (const map of (process.env.MAPS || "4,3,5,6,7,8")
    .split(",")
    .map(Number)) {
    const report = await p.evaluate(
      async ({ map, frames }) => {
        const t = testGame;
        const el = document.getElementById("match");
        el.value = "hardpoint";
        el.onchange();
        const k = t.kit();
        if (map !== 4) {
          k.w = map % 4;
          k.skin = 4;
          k.optic = 1;
        }
        t.begin(map, k);
        const v = t.view,
          s = t.sim,
          gl = v.r.getContext(),
          a = s.players[0];
        a.pitch = -0.058;
        function frame() {
          t.advance(0.055);
          t.playFrame(0.055);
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
        await new Promise((r) => setTimeout(r, 220));
        frame();
        const start = performance.now();
        for (let i = 0; i < frames; i++) frame();
        return {
          map,
          frames,
          width: gl.drawingBufferWidth,
          height: gl.drawingBufferHeight,
          fps: Math.round((10000 * frames) / (performance.now() - start)) / 10,
          draws: v.r.info.render.calls,
          tris: v.r.info.render.triangles,
          ...v.r.info.memory,
          heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6),
          cascades: v.daylight ? 2 : 0,
          score: document.getElementById("score").innerText,
          gl: gl.getError(),
        };
      },
      { map, frames },
    );
    console.log(JSON.stringify(report));
    assert.equal(report.gl, 0);
    assert.ok(report.score);
    const file = process.env.PREFIX || (baseline ? "before" : "field11-");
    await p.screenshot({ path: "results/" + file + map + ".jpg", quality: 93 });
    if (!baseline && map === 4 && !process.env.SKIP_MEDAL) {
      await p.evaluate(() => {
        let t = testGame,
          s = t.sim;
        const q = s.players.find((a) => a.team !== s.players[0].team);
        q.inv = 0;
        s.damage(s.players[0], q, 1000, q, "head");
        for (const e of s.events) t.feedback(e);
        t.playFrame(0.08);
        document.getAnimations().forEach((a) => {
          a.pause();
          a.currentTime = 310;
        });
      });
      await p.screenshot({
        path: "results/" + file + "medal.jpg",
        quality: 91,
      });
    }
    assert.deepEqual(errors, []);
  }
} finally {
  await b.close();
}
