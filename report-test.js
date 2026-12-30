// Render the actual mixer into PCM and inspect the first-person particle pools
// in a browser. No autoplay policy, speakers, or remote assets are needed.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { build } from "esbuild";
const bundled = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
    import { Match, kit, eye } from './src/sim.js';
    import { sound, combatAudio, unlock } from './src/audio.js';
    import { Traces } from './src/debris.js';
    import { alertHit, damageArc, clearEffects } from './src/combat-hud.js';
    import * as T from 'three';
    window.check = async() => {
      document.body.innerHTML = '<div id="direction"></div><div id="mark"></div><div id="medal"></div>';
      let seed=789; Math.random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
      const s=new Match(4,kit(),kit()),p=s.players[0];
      Object.assign(p,{x:0,y:0,z:0,yaw:0,pitch:0});
      const traces=new Traces(new T.Scene(),s.m,new T.MeshBasicMaterial());
      const camera=new T.PerspectiveCamera(60,1,.05,50);
      const rate=44100;
      const ctx=new OfflineAudioContext(2,8*rate,rate);
      ctx.resume=async()=>{};
      window.AudioContext=function(){return ctx};
      unlock();
      const o=eye(p);
      combatAudio({type:'shot',o,id:0,pos:{x:0,y:o.y,z:-18}},s,0);
      // Give the dynamics compressor and room buses time to settle after
      // the initial live combat event before comparing scheduled reports.
      const samples=[];
      for (let i=0;i<7;i++) {
        p.k.w = [0,1,2,3,3,0,0][i];
        p.k.minimi = +(i===4);
        p.k.sak = +(i===5);
        p.k.brake = i===6?2:0;
        sound('shot',i===6?.44:1,0,i===6?0:i,i===6?'suppressed':null,i===6?2100:20000,i+1);
        traces.muzzle(o,p);
        traces.eject(p,o);
        traces.tick(.016,camera);
        samples.push({count:traces.smoke.m.count,density:traces.opacity.getX(0),length:traces.brass.entries[0].o.scale.y,z:traces.brass.entries[0].o.position.z});
        traces.tick(4,camera);
      }
      for(let i=0;i<7;i++) alertHit(p,{id:i+1,x:i-3,z:-1});
      damageArc(0,.7);
      const arcs=document.querySelectorAll("#direction i").length;
      damageArc(Math.PI,0);
      const expired=document.querySelectorAll("#direction i").length;
      alertHit(null,null,true);
      const critical=document.getElementById('mark').classList.contains('critical');
      clearEffects();
      const pcm=(await ctx.startRendering()).getChannelData(0);
      const rms=(i,start,end) => {
        const section=pcm.subarray((i+start)*rate,(i+end)*rate);
        return Math.sqrt(section.reduce((sum,y)=>sum+y*y,0)/section.length);
      };
      samples.forEach((sample,i)=>Object.assign(sample,{
        transient: rms(i+1,0,.05),tail:rms(i+1,.06,.35)
      }));
      return {samples,arcs,expired,critical,first:rms(0,0,.05)};
    }`,
  },
  bundle: true,
  write: false,
});
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
try {
  const page = await b.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addScriptTag({ content: bundled.outputFiles[0].text });
  const { samples, arcs, expired, critical, first } = await page.evaluate(() =>
    window.check(),
  );
  console.table(samples);
  assert(first > 0.01);
  for (const [i, sample] of samples.entries()) {
    assert(sample.transient > 0.002 && sample.tail > 1e-6);
    assert.equal(sample.count, i === 6 ? 1 : 3);
    assert(sample.z < -0.25);
  }
  assert.equal(
    new Set(samples.slice(0, 6).map((s) => s.transient.toFixed(4))).size,
    6,
  );
  assert(
    samples[6].transient < samples[0].transient &&
      samples[6].density < samples[0].density,
  );
  assert(samples[2].length > samples[1].length);
  assert.equal(arcs, 4);
  assert.equal(expired, 0);
  assert(critical);
  assert.deepEqual(errors, []);
  console.log(
    "PASS six weapon transients and tails, suppressed profile, casing dimensions, gas density and multi-directional hit feedback",
  );
} finally {
  await b.close();
}
