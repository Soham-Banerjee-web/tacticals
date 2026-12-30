import { build } from "esbuild";
import express from "express";
import { chromium } from "playwright";
import assert from "node:assert/strict";

const server = express().use("/tacticals", express.static("docs")).listen(8133);
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
      import * as T from "three";
      import { streamSurfaces } from "./src/stream.js";
      window.exercise = async () => {
        const r = new T.WebGLRenderer(), config = { quality: 3 };
        const view = { r, config };
        const names = ["brick","ground","asphalt"];
        function prepare(){
          const s = new T.Scene();
          for (const name of names) {
            const map = new T.Texture();
            map.userData.surfaceName = name;
            s.add(new T.Mesh(new T.PlaneGeometry(), new T.MeshStandardMaterial({map})));
          }
          const world = view.world = { s };
          streamSurfaces(view);
          return world;
        }
        const abandoned = prepare(), active = prepare();
        await Promise.all([abandoned.stream, active.stream]);
        const check = world => world.s.children.map(obj => {
          const tex = obj.material.map;
          if (tex.isCompressedTexture) r.initTexture(tex);
          const stats = [tex.image?.width || 0, tex.image?.height || 0, tex.mipmaps.length];
          tex.dispose();
          obj.material.dispose();
          obj.geometry.dispose();
          return stats;
        });
        const first = check(active);
        check(abandoned);
        const repeated = prepare();
        await repeated.stream;
        const second = check(repeated);
        config.quality = 0;
        const low = prepare();
        check(low);
        const result = { first, second, skipped: abandoned.upgrades.size + low.upgrades.size,
          cached: view.surfaceData.size, error: r.getContext().getError() };
        view.tiles.dispose();
        r.dispose();
        return result;
      };`,
  },
  bundle: true,
  write: false,
});
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME,
    args: [
      "--no-sandbox",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--disable-dev-shm-usage",
    ],
  });
  const page = await browser.newPage();
  await page.route("**/test.html", (r) =>
    r.fulfill({ contentType: "text/html", body: "<body></body>" }),
  );
  let requests = 0;
  page.on("request", (req) => {
    if (req.url().endsWith(".ktx2")) requests++;
  });
  await page.goto("http://localhost:8133/tacticals/test.html");
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const report = await page.evaluate(() => window.exercise());
  console.log(report);
  assert.equal(report.error, 0);
  assert.equal(report.cached, 3);
  assert.equal(requests, 3);
  assert.equal(report.skipped, 0);
  assert.deepEqual(report.first, report.second);
  for (const dimensions of report.first)
    assert.deepEqual(dimensions, [2048, 2048, 12]);
  console.log(
    "PASS three KTX2 decodes, GPU uploads, reuse after disposal, abandoned map and Low fallback",
  );
} finally {
  await browser?.close();
  server.close();
}
