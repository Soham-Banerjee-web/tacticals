// Exercises two complete throws in the actual Mill Creek sim and renderer.
// Set CAPTURE to an output filename prefix to retain the WebGL frames.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { build } from "esbuild";
const out = await build({
  banner: { js: fs.readFileSync("src/manifest.js", "utf8") },
  stdin: {
    contents: `
import {View} from "./src/render.js";
import {Match,kit} from "./src/sim.js";
import {unlock,combatAudio} from "./src/audio.js";
window.start=async(quick)=>{
  const view = new View();
  unlock();
  await view.assets.ready;
  view.load(4);
  const dt=1/90;
  const counts={};
  const frames=[];
  const pose=[];
  let total=0;
  for(const hot of [0,1]){
    const sim=new Match(4,{...kit(),gren:hot},kit());
    const p=sim.players[0];
    Object.assign(p,{x:1.6,z:21,yaw:0,pitch:-.30});
    const release=hot?80:270;
    const stop=hot?750:690;
    const marks={
      23:"safety",
      57:hot?"canister":"frag",
      [release+7]:hot?"throw":"release",
      [release+18]:"flight",
      [hot?165:325]:hot?"thermite":"blast",
      [hot?213:359]:hot?"sparks":"dust",
    };
    for(let i=0;i<stop;i++) {
      sim.step([{pin:i===0,hold:i<release}],dt);
      for(const e of sim.events){
        counts[e.type]=(counts[e.type]||0)+1;
        view.event(e,sim,0);
        combatAudio(e,sim,0);
      }
      sim.events.length=0;
      if(marks[i]&&!(hot && [23,release+18].includes(i))&&(!quick || ["frag","thermite","blast","throw","canister"].includes(marks[i]))){
        view.play(sim,0,sim.t,dt);
        frames.push(marks[i]);
        if (window.save) await window.save(marks[i], view.r.domElement.toDataURL("image/jpeg",.96).split(",")[1]);
        const arm=view.held.getObjectByName("SupportArm");
        if(arm){
          const palm=arm.skeleton.bones[0].matrixWorld.elements;
          pose.push([marks[i],...palm.slice(12,15)]);
        }
      }else view.ordnance.update(sim.bombs,dt,view.cam);
      total++;
    }
  }
  const o=view.ordnance;
  return {total,counts,frames,pose,remaining:o.objects.size+[o.sparks,o.burn,o.plumes,o.wave].reduce((n,p)=>n+p.m.count,0),ar:view.assets.sources.ar};
};`,
    resolveDir: process.cwd(),
  },
  loader: { ".webp": "dataurl" },
  bundle: true,
  write: false,
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
    "--disable-dev-shm-usage",
    "--autoplay-policy=no-user-gesture-required",
  ],
});
try {
  const p = await browser.newPage({
    viewport: process.env.QUICK
      ? { width: 528, height: 297 }
      : { width: 768, height: 432 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.route("**/range.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<body><canvas id="screen"></canvas><button id="graphics"></button><div id="fps"></div><div id="scope"></div><div id="tags"></div></body>',
    }),
  );
  await p.route("**/assets/*", (r) =>
    r.fulfill({
      path:
        "docs/assets/" + new URL(r.request().url()).pathname.split("/").pop(),
    }),
  );
  await p.goto("http://localhost/range.html");
  await p.addScriptTag({ content: out.outputFiles[0].text });
  if (process.env.CAPTURE)
    await p.exposeFunction("save", (name, data) =>
      fs.writeFileSync(
        process.env.CAPTURE + name + ".jpg",
        Buffer.from(data, "base64"),
      ),
    );
  const { frames, ...report } = await p.evaluate(
    (quick) => start(quick),
    !!process.env.QUICK,
  );
  console.log(report);
  assert.deepEqual(errors, []);
  assert.equal(report.ar, "local");
  assert.equal(report.counts.pin, 2);
  assert.equal(report.counts.throw, 2);
  assert.equal(report.counts.boom, 1);
  assert.equal(report.counts.ignite, 1);
  assert.ok(report.counts.burn >= 14 && report.counts.bounce >= 1);
  assert.equal(report.remaining, 0);
  assert.equal(report.pose.length, frames.length);
  assert.ok(report.pose.every(([, x, y, z]) => Number.isFinite(x + y + z)));
} finally {
  await browser.close();
}
