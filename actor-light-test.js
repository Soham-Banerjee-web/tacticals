import * as T from "three";
import assert from "node:assert/strict";
import { FieldLivery } from "./src/finish.js";
import { layout, maps } from "./src/sim.js";

const actor = (material) => {
  const mesh = new T.SkinnedMesh(new T.BoxGeometry(), material);
  const body = new T.Group();
  body.add(mesh);
  return { body, mesh };
};
const shader = (material) => {
  const s = { ...T.ShaderLib.standard, uniforms: {} };
  material.onBeforeCompile(s, {});
  return s;
};
for (const id of [4, 3, 5, 6, 7, 8]) {
  const sun = new T.DirectionalLight(0xffebcf, 3);
  sun.position.set(44, 52, -38);
  const m = layout(id),
    rooms = m.boxes.filter((b) => b.kind === "roof");
  const livery = new FieldLivery(id === 5, { m, sun });
  const original = new T.MeshStandardMaterial({ color: 0x232323 });
  const a = actor(original),
    b = actor(original);
  livery.outfit(a, true);
  livery.outfit(b, false);
  assert.notEqual(a.mesh.material, original);
  assert.equal(
    a.mesh.material,
    b.mesh.material,
    "generic material shared across teams",
  );
  const s = shader(a.mesh.material);
  assert.ok(s.vertexShader.includes("incidentKey=localKey("));
  assert.ok(s.fragmentShader.includes("outgoingLight=fieldResponse("));
  assert.ok(!s.fragmentShader.includes("groupTape"));
  assert.equal(s.uniforms.actorSun.value.length().toFixed(5), "1.00000");
  for (const [i, room] of rooms.entries()) {
    const v = s.uniforms[i ? "actorB" : "actorA"].value;
    assert.deepEqual(v.toArray(), [room.x, room.z, room.w / 2, room.d / 2]);
    assert.equal(s.uniforms.actorCeilings.value.getComponent(i), room.base);
  }
  assert.equal(a.mesh.material.depthTest, true);
  assert.equal(a.mesh.material.depthWrite, true);
  assert.equal(a.mesh.castShadow, id === 5);
  assert.equal(a.mesh.material.transparent, false);
  assert.equal(
    original.customProgramCacheKey(),
    new T.MeshStandardMaterial().customProgramCacheKey(),
  );
  const custom = actor([original, new T.MeshBasicMaterial()]);
  const source = custom.mesh.material;
  livery.outfit(custom, true);
  assert.notEqual(custom.mesh.material, source);
  assert.equal(source[0], original);
  assert.equal(custom.mesh.material[0], a.mesh.material);
  assert.equal(custom.mesh.material[1], source[1]);
  let disposed = 0;
  a.mesh.material.addEventListener("dispose", () => disposed++);
  livery.dispose();
  assert.equal(disposed, 1);
  assert.equal(livery.palette.size, 0);
  console.log(
    "PASS",
    maps[id],
    "indoor lamps, imported materials, depth and cleanup",
  );
}

// Optional integration check. Bundle sources in memory and serve the real
// shipped GLBs via a temporary browser route, without rebuilding the site.
if (process.env.CHROME) {
  const { build } = await import("esbuild");
  const { chromium } = await import("playwright");
  const { readFileSync, writeFileSync } = await import("node:fs");
  const r = await build({
    stdin: {
      contents: `
 import {View} from './src/render.js'
 import {Match,kit,floor} from './src/sim.js'
 localStorage.fieldGraphics=JSON.stringify({quality:Number(location.search.slice(1)),fov:70,auto:false})
 const view=new View();
 window.checkLights=async(id)=>{
    await view.assets.ready;
    view.load(id);
    await view.world.stream;
    const game=new Match(id,kit(),null,{mode:"tdm"});
    const p=game.players[0],m=game.m,inside=id===4;
    const room=m.boxes.find(b=>b.kind==='roof'&&b.z>0);
    Object.assign(p,{x:inside?room.x:0,z:inside?room.z+room.d*.34:m.Z-4,y:0,pitch:-.11,yaw:0});
    p.y=floor(m,p.x,p.z);
    for(const [i,q] of game.players.entries()){
      if(i===0)continue;
      if(i>3){q.hp=0;continue}
      q.team=i===1?p.team:1-p.team;
      q.k.operator=i-1;
      q.x=p.x+[0,-1.52,.17,1.64][i];
      q.z=p.z-(inside?3:[0,2,3,2.6][i]);
      q.y=floor(m,q.x,q.z);
      q.yaw=[0,.24,3.35,4.45][i];q.pitch=-.18;q.grounded=true;
    }
    view.play(game,0,.099,.02);
    const state=game.players.slice(1,4).map(q=>{
      const a=view.crowd.actors[q.id],f=a.uniforms.find(x=>x.packed);
      if(!f||!a.g.visible)throw Error("Missing operator "+q.k.operator);
      const mat=f.mesh.material;
      view.livery.outfit(a,!game.allies(p,q));
      const switched=mat!==f.mesh.material;
      view.livery.outfit(a,game.allies(p,q));
      return {side:mat.name,depth:mat.depthTest&&mat.depthWrite&&!mat.transparent,switched,
       restored:f.mesh.material===mat,original:f.original!==mat};
    });
    return {state,error:view.r.getContext().getError(),calls:view.r.info.render.calls,
      data:view.r.domElement.toDataURL('image/jpeg',.95)};
 }
 `,
      resolveDir: process.cwd(),
    },
    bundle: true,
    minify: true,
    write: false,
    loader: { ".webp": "dataurl" },
    define: { DEBUG: "true" },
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
      viewport: { width: 852, height: 480 },
    });
    const issues = [];
    page.on("console", (c) => {
      if (c.type() === "error") issues.push(c.text());
    });
    page.on("pageerror", (e) => issues.push(e.message));
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (
        url.pathname.startsWith("/assets/") ||
        url.pathname.startsWith("/surfaces/")
      )
        return route.fulfill({ path: "docs" + url.pathname });
      return route.fulfill({
        body: `<canvas id=screen></canvas><div id=tags></div><div id=scope></div><div id=fps></div><button id=graphics></button><script>${readFileSync("src/manifest.js", "utf8")}\n${r.outputFiles[0].text.replaceAll("</script", "<\\/script")}</script>`,
        contentType: "text/html",
      });
    });
    const quality = Number(process.env.ACTOR_QUALITY ?? 1);
    await page.goto("http://localhost/view?" + quality, { timeout: 120000 });
    for (const id of (process.env.ACTOR_MAPS || "4,7,5,3,6,8")
      .split(",")
      .map(Number)) {
      const result = await page.evaluate((id) => window.checkLights(id), id);
      assert.equal(result.error, 0);
      assert.deepEqual(issues, []);
      assert.deepEqual(
        result.state.map((a) => a.side),
        ["Blue detail", "Red detail", "Red detail"],
      );
      for (const a of result.state)
        assert.ok(a.depth && a.switched && a.restored && a.original);
      if (process.env.ACTOR_SHOTS)
        writeFileSync(
          process.env.ACTOR_SHOTS + id + ".jpg",
          Buffer.from(result.data.split(",")[1], "base64"),
        );
      console.log(
        "PASS",
        maps[id],
        "team colours, reassignment, depth, shader compilation",
        result.calls,
        "calls",
      );
    }
  } finally {
    await browser.close();
  }
}
