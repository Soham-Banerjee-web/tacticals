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
import {operator} from "./src/operative.js"
import {modularGun} from "./src/armory.js"
import {propModel} from "./src/props.js"
window.make=async w=>{
 const {g,clips}=w<0?operator():{g:w<4?modularGun(w):propModel(w-4),clips:[]}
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
  for (let [i, name] of [
    "soldier",
    "ar",
    "smg",
    "sniper",
    "lmg",
    "crate",
    "barrel",
    "barrier",
    "vehicle",
  ].entries()) {
    const data = await p.evaluate((i) => window.make(i - 1), i);
    fs.writeFileSync(dir + "/" + name + ".glb", Buffer.from(data, "base64"));
  }
} finally {
  await b.close();
}
