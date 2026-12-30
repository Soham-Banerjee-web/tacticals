import assert from "node:assert/strict";
import { chromium } from "playwright";
import { build } from "esbuild";
const source = (
  await build({
    stdin: {
      contents: `
  import * as T from 'three';
  import {Traces} from './src/debris.js';
  import {Match,kit} from './src/sim.js';
  import {unlock,combatAudio} from './src/audio.js';
  window.sample=async()=>{
    const s=new Match(4,kit(),kit()),[p,q]=s.players;
    const scene=new T.Scene(), traces=new Traces(scene,s.m,new T.MeshBasicMaterial());
    const camera=new T.PerspectiveCamera(72,1,.05,100);
    const renderer=new T.WebGLRenderer();
    renderer.setSize(160,160);
    camera.position.set(0,1,4);
    camera.lookAt(0,1,0);
    for(let i=0;i<240;i++){
      const material=["snow","water","grass","glass","wood","metal","concrete"][i%7];
      traces.surface({material,pos:{x:0,y:1,z:0},axis:"z",sign:1});
    }
    traces.tick(.015,camera);
    renderer.render(scene,camera);
    const count=traces.fragments.m.count,decals=traces.marks.m.count;
    const calls=renderer.info.render.calls;
    const glError=renderer.getContext().getError();
    const before=traces.fragments.entries.map(a=>a.o);
    traces.tick(14,camera);
    const expired=traces.fragments.m.count+traces.marks.m.count;
    traces.surface({material:"metal",pos:{x:0,y:1,z:0},axis:"z",sign:1});
    const reused=traces.fragments.entries.every(a=>before.includes(a.o));
    renderer.dispose();
    const offline=new OfflineAudioContext(2,48000,48000);
    // Render the actual mixer offline for deterministic channel measurements.
    offline.resume=async()=>{};
    window.AudioContext=function(){return offline;};
    unlock();
    Object.assign(p,{x:0,y:0,z:0,yaw:0});
    Object.assign(q,{x:3,y:0,z:0,yaw:0});
    combatAudio({id:1,type:"step",pos:{x:3,y:1.6,z:0}},s,0);
    const out=await offline.startRendering();
    const rms=[0,1].map(i=>Math.sqrt(out.getChannelData(i).reduce((sum,x)=>sum+x*x,0)/out.length));
    return {rms,expired,count,decals,calls,reused,glError};
  }`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
  })
).outputFiles[0].text;
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addScriptTag({ content: source });
  const sample = await page.evaluate(() => window.sample());
  console.log(sample);
  assert.equal(sample.count, 160);
  assert.equal(sample.decals, 110);
  assert.ok(sample.calls > 0 && sample.calls <= 3);
  assert.equal(sample.glError, 0);
  assert.ok(sample.reused);
  assert.equal(sample.expired, 0);
  assert.ok(sample.rms[1] > 0.0001 && sample.rms[1] > sample.rms[0] * 2);
  assert.deepEqual(errors, []);
  console.log(
    "PASS WebGL instancing, pool reuse, disposal and directional footstep PCM",
  );
} finally {
  await browser.close();
}
