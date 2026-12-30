// Compare two copies of every bundled operator, with and without weapon actions.
// Compare the authored mixer pose in isolation, then repeat with foot IK active.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { build } from "esbuild";
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import * as T from "three";
import {Crowd,loadAndNormalizeModel,gunKey} from "./src/assets.js";
import {attachmentPack} from "./src/fittings.js";
import {kit,tuneWeapon} from "./src/sim.js";
window.runLayers=async()=>{
  const operators=["soldier","nikto","velikan"];
  const names=[...operators,"ar","sak","smg","sniper","lmg","minimi"];
  const all={};
  await Promise.all(names.map(async key=>{
    const item=ASSET_MANIFEST[key];
    all[key]=await loadAndNormalizeModel(item.local,item.target,"auto",item.kind);
  }));
  const pack=await attachmentPack(await (await fetch("./assets/attachments.glb")).arrayBuffer());
  const camera=new T.PerspectiveCamera(65,1,0.05,20);
  camera.position.set(0,1,6);
  camera.updateMatrixWorld();
  const dt=1/60, arena={id:4,boxes:[]};
  const results=[];
  for(const terrain of [false,true]){
  let samples=0, pairs=0, worstGrip=0, drift=0, phase=0, smallestResponse=Infinity;
  let planted=0, worstPlant=0;
  const check=(ok,text)=>{if (!ok) throw Error(text)};
  for(const [operator,label] of operators.entries()) {
    const asset=all[label];
    for(const [w,variant] of [[0,{}],[0,{sak:1}],[1,{}],[2,{}],[3,{}],[3,{minimi:1}]]){
      const crowd=new Crowd(new T.Scene());
      crowd.pack=pack;
      if(terrain) crowd.sim={m:arena,players:[]};
      const k={...kit(),operator,w,...variant,mods:[true,true,false,false]};
      const gun=all[gunKey(k)];
      const q={id:0,k,motion:1,hp:125,yaw:0,pitch:0,x:0,y:0,z:0,seq:0,grounded:true,pose:0,slide:0,sprint:0,legYaw:0,ads:0,action:0,reload:0};
      const total=tuneWeapon(k).reload;
      let t=0, until=0, reaction=0;
      function tick(){
        t+=dt;
        q.seq+=0.12;
        crowd.start(camera,arena);
        crowd.draw(q,asset,gun,dt,t,0,until);
        crowd.draw({...q,id:1,action:0,reload:0},asset,gun,dt,t,0,0);
        crowd.finish();
        const [a,b]=crowd.actors;
        check(a.baseClip===b.baseClip,"base changed");
        phase=Math.max(phase,Math.abs(a.action.time-b.action.time));
        if(terrain){
          // Independently timed resting shifts are valid after the solver.
          // Footfall phase and actual plant contact must still be preserved.
          phase=Math.max(phase, Math.abs(a.gait.phase - b.gait.phase));
          for(const leg of a.gait.legs) if(leg.planted && a.gait.moving && q.grounded && !q.slide && q.pose!==2){
            planted++;
            worstPlant=Math.max(worstPlant,leg.error);
          }
        } else for(const node of ["Hips","LeftThigh","RightKnee","LeftBoot"]){
          const x=a.body.getObjectByName(node), y=b.body.getObjectByName(node);
          drift=Math.max(drift,x.position.distanceTo(y.position),1-Math.abs(x.quaternion.dot(y.quaternion)));
        }
        worstGrip=Math.max(worstGrip,a.held.fitError);
        const spine=a.rig.spine.quaternion;
        check(Number.isFinite(spine.w),"invalid spine");
        if (q.reload>0) reaction=Math.max(reaction,spine.angleTo(b.rig.spine.quaternion));
        samples++;
        return a;
      }
      for(let n=0;n<32;n++){
        q.z-=.045;
        tick();
      }
      const gait=crowd.actors[0].action;
      for(let n=0;n<48;n++){
        q.x+=.032;
        if(n%8===0)until=t+0.22;
        const a=tick();
        check(a.action===gait && a.upperClip===asset.clips.shoot,"shoot layer");
        check(!a.firing.action.getClip().tracks.some(x=>/hip|thigh|boot|knee/i.test(x.name)), "leg track in fire layer");
      }
      until=0;
      for(let n=0;n<=40;n++){
        q.x-=.03;
        q.reload=total*(1-n/41);
        const a=tick();
        check(a.action===gait && a.upperClip===asset.clips.reload,"reload layer");
        check(Math.abs(a.reloading.action.time / asset.clips.reload.duration-n/41)<1e-5, "reload out of phase");
      }
      smallestResponse=Math.min(smallestResponse,reaction);
      q.reload=0;
      for(let n=0;n<20;n++)tick();
      check(!crowd.actors[0].reloading.weight && !crowd.actors[0].firing.weight,"layer didn't release");
      q.z+=0.07;
      check(tick().action.timeScale<0,"backpedal direction");
      for(const [pose,grounded,slide,key] of [[1,true,0,"crouch"],[2,true,0,"crawl"],[1,true,.43,"slide"],[0,false,0,"jump"]]) {
        Object.assign(q,{pose,grounded,slide});
        until=t+.22;
        for(let n=0;n<9;n++) check(tick().baseClip===asset.clips[key],"stance dropped");
      }
      q.yaw=Math.PI-.001;tick();
      q.yaw=-Math.PI+.001;
      const previous=crowd.actors[0].turn;
      check(Math.abs(tick().turn-previous)<.07,"turn wrapped the long way");
      crowd.dispose();
      pairs++;
    }
  }
  results.push({terrain,pairs,samples,worstGrip,drift:terrain?null:drift,phase,smallestResponse, planted, worstPlant});
  }
  return results;
};`,
  },
  banner: { js: readFileSync("src/manifest.js", "utf8") },
  bundle: true,
  write: false,
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
try {
  const page = await browser.newPage();
  await page.route("**/lab.html", (r) =>
    r.fulfill({ contentType: "text/html", body: "<body></body>" }),
  );
  await page.route("**/assets/*", (r) =>
    r.fulfill({
      path:
        "docs/assets/" + new URL(r.request().url()).pathname.split("/").pop(),
    }),
  );
  await page.goto("http://localhost/lab.html");
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const results = await page.evaluate(() => runLayers());
  for (const result of results) {
    console.log(result);
    assert.equal(result.pairs, 18);
    assert(result.worstGrip < 0.005);
    if (result.terrain) {
      assert(result.planted > 100);
      assert(result.worstPlant < 0.005);
    } else assert(result.drift < 1e-5);
    assert(result.phase < 1e-6);
    assert(result.smallestResponse > 0.045);
  }
  console.log(
    "PASS continuous lower body, firing and reload overlays, directional travel, turns, grip and stance retention",
  );
} finally {
  await browser.close();
}
