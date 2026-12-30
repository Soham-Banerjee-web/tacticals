import { build } from "esbuild";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { groundLight } from "./src/bounce.js";
import { layout } from "./src/sim.js";
for (let id = 3; id < 9; id++) {
  const m = layout(id);
  for (const lite of [true, false]) {
    const bake = groundLight(m, lite),
      w = bake.image.width;
    const sample = ({ x, z }) => {
      const i =
        4 *
        (Math.floor((x / (2 * m.X + 2) + 0.5) * w) +
          w * Math.floor((z / (2 * m.Z + 2) + 0.5) * w));
      return bake.image.data.slice(i, i + 4);
    };
    for (const b of m.boxes) {
      const [ao, lit, inside] = sample(b);
      if (b.kind === "roof")
        assert.ok(lit >= 190 && inside > 250, "Roof illumination");
      if (b.kind === "counter")
        assert.ok(ao < 60 && inside > 250, "Counter grounding");
    }
    assert.equal(sample({ x: 0, z: 0 })[2], 0);
    bake.dispose();
  }
}
console.log(
  "PASS all six indoor light, contact and open-air maps on both texture sizes",
);
if (process.env.CHROME) {
  const { outputFiles } = await build({
    stdin: {
      contents: `
    import * as T from 'three'
    import {layout} from './src/sim.js'
    import {highlands} from './src/highlands.js'
    const renderer=new T.WebGLRenderer()
    renderer.setSize(448,252)
    const camera=new T.PerspectiveCamera(70,448/252,.042,240)
    const rt=new T.WebGLRenderTarget(448,252,{depthTexture:new T.DepthTexture(448,252)})
    window.renderMap=async(id,lite)=>{
      const map=layout(id)
      const w=highlands(map,lite,()=>()=>{})
      camera.position.set(id===6?5:0,1.68,id===6?23.8:map.Z-3)
      camera.rotation.x=id===6?-.28:-.04
      w.update(camera,2)
      await new Promise(done=>setTimeout(done,125))
      renderer.setRenderTarget(lite?null:rt)
      renderer.render(w.s,camera)
      let src=''
      if(!lite) {
        renderer.setRenderTarget(null)
        renderer.render(w.s,camera)
      }
      src=renderer.domElement.toDataURL('image/jpeg',.95)
      const errors=renderer.getContext().getError()
      const count=renderer.info.render.calls
      w.dispose()
      return {src,errors,count}
    }
    `,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    minify: true,
    loader: { ".webp": "dataurl" },
  });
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
    const page = await browser.newPage({
      viewport: { width: 448, height: 252 },
    });
    const issues = [];
    page.on("console", (e) => {
      if (e.type() === "error") {
        console.error(e.text());
        issues.push(e.text());
      }
    });
    page.on("pageerror", (e) => {
      console.error(e.message);
      issues.push(e.message);
    });
    await page.addScriptTag({ content: outputFiles[0].text });
    for (const id of [4, 6, 5, 7, 3, 8]) {
      const result = await page.evaluate(
        (id) => window.renderMap(id, id === 3 || id === 5 || id === 8),
        id,
      );
      assert.equal(result.errors, 0, "WebGL error " + id);
      assert.ok(result.count > 2);
      assert.deepEqual(issues, []);
      if (process.env.WORLD_SHOTS)
        writeFileSync(
          process.env.WORLD_SHOTS + id + ".jpg",
          Buffer.from(result.src.split(",")[1], "base64"),
        );
      console.log("PASS map", id);
    }
  } finally {
    await browser.close();
  }
}
