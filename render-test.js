import { chromium } from "playwright";
import { strict as assert } from "node:assert";
let b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
    "--disable-dev-shm-usage",
  ],
});
try {
  let p = await b.newPage({ viewport: { width: 854, height: 480 } });
  let errors = [];
  p.on("pageerror", (e) => {
    console.log(e);
    errors.push(e);
  });
  p.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  await p.addInitScript(() => {
    window.requestAnimationFrame = (f) => (window.nextFrame = f);
  });
  await p.goto("http://localhost:8090/", { timeout: 90000 });
  await p.evaluate(() =>
    Promise.all([document.fonts.ready, testGame.view.assets.ready]),
  );
  const stats = await p.evaluate(() => {
    const t = testGame,
      v = t.view,
      gl = v.r.getContext(),
      px = new Uint8Array(4);
    let res = [];
    const selector = document.getElementById("match");
    selector.value = "tdm";
    selector.onchange();
    for (let i of [0, 1, 2, 3, 4]) {
      t.begin(i, { ...t.kit(), w: 3, gren: 1 });
      let sim = t.sim,
        a = sim.players[0],
        calls = [];
      if (i === 2) Object.assign(a, { x: 0, z: 28, pitch: -0.2, yaw: 0 });
      function draw() {
        t.advance(1 / 60);
        v.play(sim, 0, sim.t, 1 / 60);
        calls.push(v.r.info.render.calls);
      }
      draw();
      draw();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let start = performance.now();
      for (let j = 0; j < 24; j++) draw();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      // A prop may share one draw call with several players. Check every
      // visible piece made it into a batch, independent of the mesh layout.
      const expected = v.crowd.actors
        .filter((a) => a?.g.visible)
        .flatMap((a) => [...a.pieces, ...a.rigid]);
      const batches = [...v.crowd.batches.values()];
      const complete =
        batches.reduce((n, b) => n + b.count, 0) === expected.length &&
        expected.every((o) =>
          batches.some(
            (b) =>
              b.geometry === o.geometry &&
              b.material === o.material &&
              b.count > 0,
          ),
        );
      let benchmark = {
        complete,
        i,
        actors: v.shadows.count,
        visible: v.crowd.count,
        batches: v.crowd.batches.size,
        triangles: v.r.info.render.triangles,
        fps: (24000 / (performance.now() - start)).toFixed(2),
        calls: [Math.min(...calls.slice(2)), Math.max(...calls.slice(2))],
      };
      if (i === 2) {
        let bytes = new Uint8Array(384 * 216 * 4);
        v.r.readRenderTargetPixels(v.world.rt, 0, 0, 384, 216, bytes);
        benchmark.reflectionRange = new Set(
          bytes.filter((_, j) => j % 4 === 1),
        ).size;
        let before = bytes.slice();
        a.yaw += 0.49;
        draw();
        draw();
        draw();
        v.r.readRenderTargetPixels(v.world.rt, 0, 0, 384, 216, bytes);
        benchmark.changedPixels = bytes.reduce(
          (n, b, j) => n + (j % 4 === 1 && Math.abs(before[j] - b) > 5 ? 1 : 0),
          0,
        );
      }
      a.k.gren = 1;
      sim.grenade(a);
      sim.strike(a, false);
      for (let j = 0; j < 21; j++) {
        t.advance(0.1);
        if (j % 7 === 0) draw();
        if (!j) benchmark.jets = v.flights.length;
      }
      res.push(benchmark);
      console.log(JSON.stringify(benchmark));
    }
    return res;
  });
  console.log(stats);
  assert(
    stats.every(
      (m) =>
        m.actors === 11 &&
        m.jets === 2 &&
        m.visible > 0 &&
        m.complete &&
        m.batches > 0,
    ),
  );
  assert(stats[2].reflectionRange > 5 && stats[2].changedPixels > 100);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
