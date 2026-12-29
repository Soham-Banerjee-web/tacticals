// Optional art tool. Never overwrite a player's overrides.
import { build } from "esbuild";
import { chromium } from "playwright";
import fs from "node:fs";
const dir = "generated";
fs.mkdirSync(dir, { recursive: true });
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import * as T from "three"
import {mergeVertices} from "three/addons/utils/BufferGeometryUtils.js"
import {GLTFExporter} from "three/addons/exporters/GLTFExporter.js"
import {weapon,soldier} from "./src/models.js"
const socket=(o,name,x,y,z)=>{const n=new T.Object3D();n.name=name;n.position.set(x,y,z);o.add(n)}
window.make=async w=>{
 const clips=[]
 let g
 if(w<0){
   const body=soldier()
   g=body.g
   body.joints.forEach((j,i)=>j.name="joint"+i)
   socket(body.joints[7],"RightHand",-.158,.116,-.318)
   g.userData.forwardAxis="-Z"
   for(const [name,time,swing,kick] of [["Idle",3,0,.013],["Walk",1,.41,.07],["Run",.66,.68,.09],["Sprint",.46,.8,.11],["Shoot",.18,0,.11],["Reload",1.65,0,-.48]]){
    const tracks=[]
    for(let i=0;i<10;i++){
     const angle=i<2?kick*.35:i<4?kick*.25:i<6?swing:kick
     const values=Array.from({length:9},(_,j)=>{
       const s=Math.sin(j*Math.PI/4)*(i%2?-1:1)
       const a=i>=8?Math.min(s,0)*swing:i>=6?Math.abs(s)*angle:i<2?angle*s:angle*s
       return new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),a).toArray()
     }).flat()
     tracks.push(new T.QuaternionKeyframeTrack("joint"+i+".quaternion",Array.from({length:9},(_,j)=>j*time/8),values))
    }
    clips.push(new T.AnimationClip(name,time,tracks))
   }
 }else{
   g=weapon({w,optic:-1,skin:0,mods:[]})
   g.userData.forwardAxis="-Z"
   g.children[0].name="Finish"
   g.children[1].name="Hardware"
   for(const child of g.children){child.material=child.material.clone();child.material.map=null;child.material.roughnessMap=null}
   socket(g,"Grip",0,-.112,.096)
   socket(g,"Muzzle",0,.014,-.237-[.39,.25,.54,.53][w])
   socket(g,"Rail",0,w===3?.108:.07,0)
 }
 g.traverse(o=>{if(o.isMesh)o.geometry=mergeVertices(o.geometry)})
 const out=await new GLTFExporter().parseAsync(g,{binary:true,animations:clips,onlyVisible:true})
 const bytes=new Uint8Array(out)
 let str=""
 for(let i=0;i<bytes.length;i+=27000)str+=btoa(String.fromCharCode(...bytes.subarray(i,i+27000)))
 return str
}
`,
  },
  write: false,
  bundle: true,
});
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--no-sandbox"],
});
try {
  const p = await b.newPage();
  await p.addScriptTag({ content: outputFiles[0].text });
  for (let [i, name] of ["soldier", "ar", "smg", "sniper", "lmg"].entries()) {
    const data = await p.evaluate((i) => window.make(i - 1), i);
    fs.writeFileSync(dir + "/" + name + ".glb", Buffer.from(data, "base64"));
  }
} finally {
  await b.close();
}
