// Pose tests sample lobby motion independently from the frame rate.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright";
import { sampleGait, sampleIdle } from "./src/capture.js";

for (const [profile, speed] of [
  ["walk", 1.5],
  ["walk", 4.5],
  ["run", 6],
  ["run", 7.6],
  ["crouch", 1],
]) {
  const a = sampleGait(0, profile, speed),
    b = sampleGait(0.999999, profile, speed);
  for (const key of Object.keys(a)) assert(Math.abs(a[key] - b[key]) < 0.00001);
  const frames = Array.from({ length: 120 }, (_, i) =>
    sampleGait(i / 120, profile, speed),
  );
  assert(Math.max(...frames.map((f) => f.leftLift)) > 0.1);
  assert(Math.max(...frames.map((f) => f.rightLift)) > 0.1);
  assert(Math.abs(frames.reduce((s, f) => s + f.y, 0) / 120) < 0.001);
}
assert.deepEqual(sampleIdle(0), sampleIdle(4.1));
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import * as T from 'three';
import {loadAndNormalizeModel,equipped} from './src/assets.js';
import {kit} from './src/sim.js';
import {anatomy,restore,animateBody} from './src/motion.js';
import {readyPose} from './src/readiness.js';
import {carry} from './src/grips.js';
import {attachmentPack} from './src/fittings.js';
window.checkPose=async()=>{
 const operators=['soldier','nikto','velikan'],guns=['ar','sak','smg','sniper','lmg','minimi'];
 const all={};
 await Promise.all([...operators,...guns].map(async key=>{
   const m=ASSET_MANIFEST[key];
   all[key]=await loadAndNormalizeModel(m.local,m.target,'auto',m.kind);all[key].local=true;
 }));
 const parts=await attachmentPack(await(await fetch('./assets/attachments.glb')).arrayBuffer());
 let grip=0,shoe=0,slide=0,cases=0,frames=0,worst='',minTransfer=1;
 const v=()=>new T.Vector3();
 const stats={sole:0,grip:0,maxAngleStep:0,minLift:1,minClearance:2,maxWristBend:0,minFreeGap:2};
 for(const [operator,name] of operators.entries()){
   const {root,clips}=all[name], rig=anatomy(root);
   const mixer=new T.AnimationMixer(root); mixer.clipAction(clips.idle).play();
   const ankle=['Left','Right'].map(side=>root.getObjectByName(side+'Boot'));
   const hip=root.getObjectByName('Hips');
   const palms=['Left','Right'].map(side=>root.getObjectByName(side+'Palm'));
   const wrist=root.getObjectByName('RightHand'), elbow=root.getObjectByName('RightElbow');
   const local=node=>root.worldToLocal(node.getWorldPosition(v()));
   // Independently sample the two lowest sole vertices in the animated skin.
   const soles=[];
   root.traverse(mesh=>{
     if(!mesh.isSkinnedMesh)return;
     const {skinIndex,position}=mesh.geometry.attributes;
     for(const foot of ankle){
       const id=mesh.skeleton.bones.indexOf(foot);
       if(id===-1)continue;
       let lowest=Infinity,vertex;
       for(let i=0;i<position.count;i++){
         if(skinIndex.getX(i)!==id)continue;
         const y=v().fromBufferAttribute(position,i).y;
         if(y<lowest){lowest=y;vertex=i}
       }
       soles.push(()=>root.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(vertex,v()))).y);
     }
   });
   if(soles.length!==2)throw Error('Missing boots');
   for(const [i,key] of guns.entries()){
     const k={...kit(),operator,w:[0,0,1,2,3,3][i],sak:+(i===1),minimi:+(i===5)};
     k.mods[1]=i%2===1;
     const gun=equipped(all[key],k,false,parts);
     let anchor, previous, min=10,max=-10;
     for(let j=0;j<400;j++){
       const t=j/16;
       restore(rig); mixer.setTime(t);
       animateBody(rig,null,null,t,1/16,false);
       root.rotation.y=t*.33;
       root.scale.setScalar(j<200?.32:1.1);
       root.position.set(.06,-.28,0);
       root.updateMatrixWorld(true);
       const {posture,check}=readyPose(root,rig,gun,t,operator);
       if(!carry(root,gun,posture,check))throw Error(name+' '+key);
       if(grip<gun.fitError)worst=[name,key,t].join('/');
       grip=Math.max(grip,gun.fitError);
       shoe=Math.max(shoe,rig.bootError);
       const current=ankle.map(b=>root.worldToLocal(b.getWorldPosition(v())));
       anchor??=current;
       for(let x=0;x<2;x++)slide=Math.max(slide,current[x].distanceTo(anchor[x]));
       const lateral=root.worldToLocal(hip.getWorldPosition(v())).x;
       min=Math.min(min,lateral);max=Math.max(max,lateral);
       const n=gun.grips.nodes;
       stats.sole=Math.max(stats.sole,...soles.map(read=>Math.abs(read())));
       stats.grip=Math.max(stats.grip,local(palms[1]).distanceTo(local(n.RightHandGrip)));
       const rotation=root.getWorldQuaternion(new T.Quaternion()).invert()
         .multiply(gun.getWorldQuaternion(new T.Quaternion()));
       if(previous)stats.maxAngleStep=Math.max(stats.maxAngleStep,previous.angleTo(rotation));
       previous=rotation;
       if(operator===0){
         const direction=v().set(0,0,-1).applyQuaternion(rotation);
         const stock=local(n.ShoulderStock),muzzle=local(n.MuzzleSocket);
         const face=local(rig.head);face.y+=.095;
         const line=new T.Line3(stock,muzzle);
         stats.minClearance=Math.min(stats.minClearance,line.closestPointToPoint(face,true,v()).distanceTo(face));
         stats.minLift=Math.min(stats.minLift,direction.y);
         stats.minFreeGap=Math.min(stats.minFreeGap,local(palms[1]).y-local(palms[0]).y);
         const reach=local(wrist).sub(local(elbow)).normalize();
         stats.maxWristBend=Math.max(stats.maxWristBend,reach.angleTo(local(palms[1]).sub(local(wrist))));
       }
       frames++;
     }
     gun.removeFromParent();
     minTransfer=Math.min(minTransfer,max-min);cases++;
   }
 }
 return {cases,frames,grip,shoe,slide,minTransfer,worst,stats};
}`,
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
  const p = await browser.newPage();
  await p.route("**/lab.html", (r) =>
    r.fulfill({ contentType: "text/html", body: "<body></body>" }),
  );
  await p.route("**/assets/*", (r) =>
    r.fulfill({
      path:
        "docs/assets/" + new URL(r.request().url()).pathname.split("/").pop(),
    }),
  );
  await p.goto("http://localhost/lab.html");
  await p.addScriptTag({ content: bundle.outputFiles[0].text });
  const report = await p.evaluate(() => checkPose());
  console.log(report);
  assert.equal(report.cases, 18);
  assert(report.grip < 0.002 && report.shoe < 0.002 && report.slide < 0.002);
  assert(report.minTransfer > 0.025);
  const s = report.stats;
  assert(s.sole < 0.002 && s.grip < 0.002, "sole or palm disconnected");
  assert(s.maxWristBend < 0.83, "wrist over-flexed");
  assert(s.maxAngleStep < 0.15, "abrupt orientation change");
  assert(
    s.minLift > 0.72 && s.minClearance > 0.2 && s.minFreeGap > 0.28,
    "guard pose obstructed",
  );
  console.log(
    "PASS idle weight transfer, fixed boot contacts, grip targets and phase wrap",
  );
} finally {
  await browser.close();
}
