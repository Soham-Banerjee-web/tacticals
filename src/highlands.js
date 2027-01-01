import { horizon, ridgeShape, understory } from "./horizon.js";
import { surfaceDetail } from "./surface-detail.js";
import { streets } from "./streets.js";
import { groundLight, wetSurface } from "./bounce.js";
import { foliageLight, paneMaterial, weatherLayer } from "./weather.js";
import { premises, avenues, finishTexture, districtMarks } from "./premises.js";
import { field } from "./fields.js";
import * as T from "three";
import { Batch, mesh, tex, V, PI } from "./models.js";

import { inlet, inletGLSL } from "./surface.js";
import { floor } from "./sim.js";
import skyImg from "./terrain/clouds.webp";
import roadImg from "./terrain/asphalt_02.webp";
import dirtImg from "./terrain/forest_ground_04.webp";
import greenImg from "./terrain/rocky_terrain_02.webp";
import barkImg from "./terrain/bark_brown_02.webp";
import stoneImg from "./terrain/stone.webp";
import brickImg from "./terrain/brown_brick_02.webp";
import grassImg from "./terrain/tuft.webp";
import mossImg from "./terrain/mossy_rock.webp";

const decoded = new Map();
const tau = 2 * PI;
const color = (n) => new T.Color(n);
function clump(scene, name, geo, mat, list, cast = true) {
  if (!list.length) return;
  const batch = new T.InstancedMesh(geo, mat, list.length),
    dummy = new T.Object3D();
  batch.name = name;
  list.forEach(([x, y, z, rx, ry, rz, w, h, d, c], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz, "YXZ");
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    batch.setMatrixAt(i, dummy.matrix);
    if (c) batch.setColorAt(i, color(c));
  });
  batch.castShadow = cast;
  batch.receiveShadow = true;
  scene.add(batch);
  return batch;
}
// These two alpha textures are precomputed by bake-trees.js.
import tipImg from "./terrain/crown.webp";
import boughImg from "./terrain/bough.webp";
export function highlands(m, lite, populate) {
  const { X, Z, id } = m,
    forest = id === 3 || id === 6,
    s = new T.Scene();
  let seed = 889 + id;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const sun = new T.DirectionalLight(
    id === 8 ? 0xffd097 : forest ? 0xffe6bf : 0xffeacf,
    forest ? 3.29 : 3.52,
  );
  sun.position.set(44, id === 4 ? 38 : id === 8 ? 31 : 52, -38);
  sun.castShadow = true;
  const span = forest ? 55 : 44;
  Object.assign(sun.shadow.camera, {
    left: -span,
    right: span,
    top: span,
    bottom: -span,
    near: 0.1,
    far: 170,
  });
  sun.shadow.mapSize.setScalar(lite ? 1024 : 2048);
  sun.shadow.bias = lite ? -0.00038 : -0.00015;
  sun.shadow.normalBias = lite ? 0.085 : 0.039;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  s.add(
    sun,
    new T.HemisphereLight(0xd0dff4, forest ? 0x938468 : 0x958579, 1.55),
  );
  s.fog = new T.FogExp2(forest ? 0xa4b0b3 : 0xc2c5bd, forest ? 0.014 : 0.012);
  const loader = new T.TextureLoader(),
    images = new Set();
  function image(src) {
    const cached = decoded.get(src);
    const t = cached
      ? new T.Texture(cached)
      : loader.load(src, (texture) => {
          decoded.set(src, texture.image);
          sun.shadow.needsUpdate = true;
        });
    if (!cached) {
      const tile = document.createElement("canvas");
      tile.width = tile.height = 2;
      const ctx = tile.getContext("2d");
      ctx.fillStyle =
        src === skyImg
          ? "#b2c3cd"
          : src === grassImg || src === tipImg
            ? "#00000000"
            : "#88837c";
      ctx.fillRect(0, 0, 2, 2);
      t.image = tile;
    }
    t.needsUpdate = true;
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = lite ? 2 : 8;
    images.add(t);
    t.userData.surfaceName =
      src === roadImg
        ? "asphalt"
        : src === dirtImg
          ? "ground"
          : src === brickImg
            ? "brick"
            : "";
    return t;
  }
  const dome = mesh(
    s,
    new T.SphereGeometry(160, 48, 32),
    new T.MeshBasicMaterial({
      side: T.BackSide,
      map: image(skyImg),
      fog: false,
      color: 0xffffff,
    }),
  );
  const glass = new Batch(
    paneMaterial(dome.material.map, s.fog.color, id === 7),
  );
  const breeze = { value: 0 };
  dome.rotation.y = 1.95;
  dome.renderOrder = 4;
  const hard = new Batch(new T.MeshLambertMaterial({ vertexColors: true })),
    stone = image(stoneImg),
    bark = image(barkImg);
  function masonry(map, tile) {
    const b = new Batch(new T.MeshLambertMaterial({ vertexColors: true, map }));
    b.tile = tile;
    return b;
  }
  let noiseSeed = 71;
  const noise = () =>
    (noiseSeed = (Math.imul(noiseSeed, 1664525) + 1013904223) >>> 0) /
    4294967296;
  const lighting = groundLight(m, lite);
  images.add(lighting);
  const cement = finishTexture(noise, lite ? 256 : 512);
  const brick = masonry(image(brickImg), 1.82),
    concrete = masonry(cement, 3.4);
  // Cheap indoor irradiance, based on lamp positions and room dimensions.
  // No additional shadow passes or scene light uniforms.
  const rooms = m.boxes.filter((b) => b.kind === "roof");
  for (const { mat } of [hard, brick, concrete]) {
    mat.customProgramCacheKey = () => "walls" + id + "/" + lite;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.occlusionAtlas = { value: lighting };
      shader.uniforms.plaster = { value: cement };
      shader.vertexShader =
        "varying vec3 localWorld;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nlocalWorld=position;",
        );
      const lights = rooms
        .map(
          (b) => `
      {
        vec3 delta=localWorld-vec3(${b.x.toFixed(3)},${b.base.toFixed(3)},${b.z.toFixed(3)});
        float amount=(1.0-smoothstep(-.12,.035,delta.y))*(1.0-smoothstep(.86,1.0,max(abs(delta.x)/${(b.w * 0.5).toFixed(3)},abs(delta.z)/${(b.d * 0.5).toFixed(3)})));
        float r=abs(abs(delta.z)-1.81);
        float a=dot(delta.xy,delta.xy)+r*r;
        float upFace=step(.75,inverseTransformDirection(normal,viewMatrix).y);
        vec2 seam=abs(fract(localWorld.xz)-.5);
        float tileEdge=smoothstep(.477,.495,max(seam.x,seam.y));
        float tileTone=fract(sin(dot(floor(localWorld.xz),vec2(13.17,71.83)))*43758.5);
        outgoingLight*=mix(1.,(.91+tileTone*.14)*(1.-.13*tileEdge),amount*upFace);
        outgoingLight+=vec3(${id === 7 ? ".48,1.2,1.9" : "1.19,1.03,.89"})*diffuseColor.rgb*amount*(.13+3.35/(1.25+a));
      }`,
        )
        .join("");
      shader.fragmentShader =
        "varying vec3 localWorld;uniform sampler2D plaster,occlusionAtlas;\n" +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
        #include <map_fragment>
        // Continuous streaks across masonry joints; moisture near the footing.
        vec2 wallUV=vec2(localWorld.x+localWorld.z,localWorld.y);
        vec3 detail=texture2D(plaster,wallUV*vec2(.49,.084)).rgb;
        float moisture=1.-smoothstep(.07,.71,localWorld.y+detail.g*.31);
        vec3 dust=vec3(.63,.55,.48)*moisture;
        vec3 chips=texture2D(plaster,wallUV*vec2(2.4,2.1)).rgb;
        float weathering=smoothstep(.32,.68,chips.r);
        diffuseColor.rgb*=mix(.85,1.10,weathering);
        diffuseColor.rgb*=clamp(1.0+(detail-.595)*.65-dust*.68,vec3(.35),vec3(1.44));
        `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
        #include <normal_fragment_maps>
        ${
          lite
            ? ""
            : `
        float relief=dot(diffuseColor.rgb,vec3(.23,.66,.11));
        vec2 slope=vec2(dFdx(relief),dFdy(relief));
        normal=normalize(normal-vec3(clamp(slope,-.085,.085),0.)*.66);
        `
        }`,
          )
          .replace(
            "#include <opaque_fragment>",
            lights +
              `
            vec2 coords=localWorld.xz/vec2(${2 * X + 2}.,${2 * Z + 2}.)+.5;
            vec4 field=texture2D(occlusionAtlas,coords);
            float groundFactor=1.-smoothstep(.14,1.15,localWorld.y${id === 3 ? "-.55" : ""});
            float onGround=groundFactor*step(.45,inverseTransformDirection(normal,viewMatrix).y);
            outgoingLight*=1.-.26*field.b;
            outgoingLight+=diffuseColor.rgb*field.g*${id === 7 ? "vec3(.5,1.24,1.92)" : "vec3(1.21,.83,.41)"}*(.28+.28*groundFactor);
            outgoingLight*=mix(1.,field.r,.79*onGround);
            outgoingLight*=mix(.72,1.,smoothstep(.01,.46,localWorld.y+detail.r*.17)+onGround*.37);
            #include <opaque_fragment>`,
          );
    };
  }
  // The same relief used by player movement, projectile contacts and bot routing.
  const plane = new T.PlaneGeometry(
    X * 2 + 2,
    Z * 2 + 2,
    (lite ? 1 : 2) * (2 * X + 2),
    (lite ? 1 : 2) * (2 * Z + 2),
  ).rotateX(-PI / 2);
  const p = plane.attributes.position,
    vc = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    p.setY(i, floor(m, x, z));
    let occlusion = 1;
    for (const b of m.boxes) {
      if (b.kind === "roof" || b.kind === "edge" || b.base > p.getY(i) + 1.8)
        continue;
      const dx = Math.abs(b.x - x) - b.w * 0.5;
      if (dx > 1.7) continue;
      const dz = Math.abs(b.z - z) - b.d * 0.5;
      if (dz > 1.7) continue;
      const distance = Math.hypot(Math.max(0, dx), Math.max(0, dz));
      occlusion = Math.min(
        occlusion,
        0.68 + 0.32 * (1 - Math.exp(-1.24 * distance)),
      );
    }
    vc.push(occlusion, occlusion, occlusion);
  }
  plane.setAttribute("color", new T.Float32BufferAttribute(vc, 3));
  plane.computeVertexNormals();
  const groundMat = new T.MeshLambertMaterial({
    map: image(forest ? dirtImg : roadImg),
    color: id === 7 ? 0xa5c0dc : 0xffffff,
    vertexColors: true,
  });
  const grass = image(greenImg),
    dirt = image(dirtImg);
  groundMat.customProgramCacheKey = () => "terrain" + id + "/" + lite;
  groundMat.onBeforeCompile = (shader) => {
    shader.uniforms.occlusionAtlas = { value: lighting };
    shader.uniforms.moss = { value: grass };
    shader.uniforms.dirt = { value: dirt };
    shader.fragmentShader =
      (id === 6 ? inletGLSL : "") +
      "uniform sampler2D moss,dirt,occlusionAtlas;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
 vec2 p=(vMapUv-.5)*vec2(${2 * X + 2}.,${2 * Z + 2}.);
 vec4 field=texture2D(occlusionAtlas,vec2(vMapUv.x,1.-vMapUv.y));
 vec3 a=texture2D(map,p*.197).rgb;
 vec3 gravel=texture2D(map,vec2(p.y,-p.x)*.078+.13).rgb;
 a=mix(a,gravel,.30*smoothstep(.08,.37,gravel.g));
 vec3 g=texture2D(moss,p*.167).rgb;
 float v=texture2D(dirt,p*.057).g;
 float path=abs(p.x+1.4*sin(.21*p.y));
 float variation=smoothstep(.03,.17,v+g.g*.24);
 vec3 mixGround=${
   id === 5
     ? "vec3(.75,.83,.94)*(.71+v+g.g)"
     : forest
       ? `mix(a*1.6,g*1.45,smoothstep(1.7,4.7,path+v*5.)*(.25+.75*variation))*
 (1.-.46*(1.-smoothstep(.06,.32,abs(path-.89))))`
       : `mix(a*.89,texture2D(dirt,p*.26).rgb*1.04,smoothstep(5.35,7.22,abs(p.x)+v*3.)*smoothstep(2.,4.,abs(p.y)))`
 };
 diffuseColor.rgb*=mixGround*(.77+.42*variation);
 diffuseColor.rgb*=mix(vec3(1.),vec3(.39,.32,.25),field.a*smoothstep(.032,.126,g.r+v*.48));
 diffuseColor.rgb*=mix(1.,field.r,.82);
 diffuseColor.rgb*=1.+field.g*${id === 7 ? "vec3(.51,1.4,2.1)" : "vec3(.96,.48,.14)"};
 diffuseColor.rgb*=1.-.38*field.b;

 ${
   id === 6
     ? `
 float bank=slipway(vec2(p.x,-p.y));
 if(bank<1.)discard;
 diffuseColor.rgb*=.48+.52*smoothstep(1.,1.135,bank);
 `
     : ""
 }
 ${
   id === 4 || id === 8 || id === 7
     ? `
 // Swept tyre lines through the central junction.
 float wheel=abs(abs(abs(p.x+sin(p.y*.215)*.21)-2.33)-.785);
 float traffic=(1.-smoothstep(.046,.39,wheel))*(1.-smoothstep(.11,.25,g.g));
 diffuseColor.rgb*=1.-.33*traffic;
 // Crumbled double lines, patch repairs, tar joints and a resprayed edge.
 float lane=abs(p.x),roadLength=abs(p.y);
 float edge=1.-smoothstep(.056,.065,abs(lane-4.81));
 float dash=1.-smoothstep(.059,.066,abs(lane-.127));
 float chip=smoothstep(.02,.139,a.g+.45*g.r);
 float roadDust=1.-smoothstep(.016,.136,abs(lane-4.71));
 float central=step(5.6,roadLength);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.75,.63),edge*chip*.74);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.41,.043),central*dash*chip*.91);
 float sealant=abs(lane-3.43+.18*g.g+.035*sin(p.y*2.)+.19*cos(.49*p.y));
 float patchLine=abs(roadLength-12.82+.22*g.g+.15*sin(.58*p.x));
 diffuseColor.rgb*=1.-.45*(1.-smoothstep(.012,.039,min(sealant,patchLine)))*step(lane,4.82);
 diffuseColor.rgb*=1.-.18*roadDust;
 ${
   id === 4
     ? `
 vec2 pad=abs(vec2(p.x,-p.y)*sign(-p.y)-vec2(-11.71,13.7));
 float slab=1.-smoothstep(0.,.08,max(pad.x-5.43,pad.y-3.05));
 vec2 joint=abs(fract((p+vec2(.27,.44))/2.8)-.5);
 float seam=1.-smoothstep(.001,.006,min(joint.x,joint.y));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.191,.162)*(1.-seam*.63)*(1.-field.a*.65)*(.57+gravel.r*2.1)*field.r,slab);
 `
     : ""
 }
 `
     : ""
 }
 ${
   id === 7
     ? `
 // Wet pavement picks up coloured bands below the four lit tower facades.
 float water=smoothstep(.025,.135,g.r)*smoothstep(.012,.084,v);
 float pos=p.x+g.g*.7;
 vec3 strips=vec3(1.,.06,.69)*exp(-abs(pos+3.2)*1.1)+vec3(.04,.69,1.95)*exp(-abs(pos-2.4)*.84);
 float glint=pow(max(0.,1.-abs(dot(normalize(vViewPosition),normalize(vNormal)))),2.);
 diffuseColor.rgb+=strips*water*glint*.64;
 `
     : id === 5
       ? `
 float furrow=abs(p.x+sin(p.y*.16)*1.6);
 diffuseColor.rgb*=1.-.2*(1.-smoothstep(.07,.33,abs(furrow-.85)));
 `
       : ""
 }`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
        #include <normal_fragment_maps>
        ${
          lite
            ? ""
            : `
          float groundHeight=dot(mixGround,vec3(.21,.72,.07));
          vec2 slope=clamp(vec2(dFdx(groundHeight),dFdy(groundHeight)),-.105,.105);
          normal=normalize(normal-vec3(slope,0.)*1.14);
        `
        }`,
        );
  };
  const terrain = mesh(s, plane, groundMat);
  terrain.receiveShadow = true;
  terrain.name = "Terrain";
  if (id === 4 || id === 7)
    wetSurface(terrain, dome.material.map, false, lite, id === 7, breeze);
  // Layered foothills beyond the perimeter fence.
  const hills = new Batch(
    new T.MeshLambertMaterial({
      map: stone,
      vertexColors: true,
      side: T.DoubleSide,
    }),
  );
  horizon(dome, hills, sun, m, breeze);
  for (let i = 0; i < 3; i++) {
    const geo = new T.PlaneGeometry(1, 1, 132, 9),
      pos = geo.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      let theta = ((j % 133) * tau) / 132,
        u = Math.floor(j / 133) / 9;
      let r = Math.max(X, Z) + 4 + i * 24 + u * 30;
      const height = ridgeShape(theta, i, u, id);
      pos.setXYZ(
        j,
        r * Math.cos(theta),
        -5.4 + height * u + u * rand() * 4.5,
        r * Math.sin(theta),
      );
      geo.attributes.uv.setXY(j, (r * theta) / 12, u * 4);
    }
    geo.computeVertexNormals();
    hills.put(geo, [0x51634a, 0x49555d, 0xafbcc3][i], 0, 0, 0);
  }
  hills.finish(s, false);
  const trees = [],
    foliage = [],
    tufts = [],
    rocks = [],
    crowns = [];
  function pine(x, z, w, h, y, far) {
    trees.push([
      x,
      y - 0.35,
      z,
      0,
      rand() * tau,
      0,
      w,
      h + 0.35,
      w,
      rand() > 0.5 ? 0xaea49c : 0xdbccba,
    ]);
    const branches = far ? 0 : lite ? 30 : 42;
    const start = far ? 0.035 : 0.18 + 0.19 * rand();
    const top = h * (1 - start),
      width = (0.53 + 0.22 * rand()) * top;
    for (let a = 0; a < 2; a++)
      crowns.push([
        x,
        y + h - top * 0.5,
        z,
        0,
        a * PI * 0.5 + rand() * 0.15,
        0,
        width,
        top,
        1,
        rand() > 0.5 ? 0x899581 : 0xbac39b,
      ]);
    if (!far)
      for (let k = 0; k < 8; k++) {
        const angle = k * 2.39 + h;
        hard.cyl(
          0x433d2e,
          x + 0.34 * Math.cos(angle),
          y + 1.6 + rand() * 3.5,
          z + 0.34 * Math.sin(angle),
          0.019,
          0.83,
          Math.sin(angle),
          -Math.cos(angle),
          0.075,
          5,
        );
      }
    for (let j = 0; j < branches; j++) {
      const u = (j + rand()) / branches,
        a = j * 2.39 + z;
      const length = (0.82 - 0.65 * u) * h * (0.13 + 0.117 * rand()),
        dy = (1 - u) * 0.58 - 0.22;
      const offset = length * 0.44;
      foliage.push([
        x + Math.sin(a) * offset,
        y + h * (start + (1 - start) * u) - dy * offset,
        z + Math.cos(a) * offset,
        PI * 0.5 + dy,
        a,
        (rand() - 0.5) * 2.65,
        length * 1.06,
        length * 1.25,
        1,
        [0x75875b, 0x9ca482, 0xa7ba86, 0xb0c398][Math.floor(rand() * 4)],
      ]);
    }
  }
  for (const b of m.boxes) {
    const { kind, x, z, w, d, h, base: y } = b;
    if (kind === "pine") pine(x, z, w, h, y, false);
    if (kind === "stone") {
      rocks.push([
        x,
        y + 0.33 * h,
        z,
        0.13,
        0.22,
        0.07,
        w * 0.59,
        h * 0.79,
        d * 0.62,
        0xa49d90,
      ]);
      for (let i = 0; i < 5; i++) {
        const a = x + (rand() - 0.5) * w * 1.3,
          b = z + (rand() - 0.5) * d * 1.4,
          k = 0.17 + rand() * 0.44;
        rocks.push([
          a,
          floor(m, a, b),
          b,
          rand(),
          rand() * 3,
          0,
          k,
          k * 0.73,
          k,
          0xa59c90,
        ]);
      }
    }
  }
  for (let sign of [-1, 1]) {
    for (let j = 0; j < (id === 7 ? 3 : id === 8 ? 11 : 29); j++) {
      const x = sign * (X + 2 + rand() * 13),
        z = (rand() - 0.5) * Z * 2.55;
      pine(x, z, 0.36 + rand() * 0.65, 7 + rand() * 17, -1, true);
      if (Math.abs(z) < X - 1 && (!forest || Math.abs(z) > 14))
        pine(z, sign * (Z + 3 + rand() * 9), 0.51, 8 + rand() * 11, -0.5, true);
    }
  }
  const tips = image(tipImg);
  tips.anisotropy = 1;
  const canopy = clump(
    s,
    "Crowns",
    new T.PlaneGeometry(1, 1),
    new T.MeshLambertMaterial({
      map: tips,
      side: T.DoubleSide,
      alphaTest: 0.2,
      alphaToCoverage: true,
      emissive: 0x1c291b,
    }),
    crowns,
    false,
  );
  if (canopy) foliageLight(canopy.material, breeze, "crown", id === 5);
  const trunk = new T.CylinderGeometry(0.053, 0.52, 1, 9, 3).translate(
    0,
    0.5,
    0,
  );
  for (let i = 0; i < trunk.attributes.uv.count; i++)
    trunk.attributes.uv.setY(i, trunk.attributes.uv.getY(i) * 6);
  clump(s, "Pines", trunk, new T.MeshLambertMaterial({ map: bark }), trees);
  const needles = clump(
    s,
    "Needles",
    new T.PlaneGeometry(1, 1),
    new T.MeshLambertMaterial({
      map: image(boughImg),
      alphaTest: 0.22,
      alphaToCoverage: true,
      side: T.DoubleSide,
      emissive: 0x1c2814,
    }),
    foliage,
  );
  if (needles) {
    needles.material.map.anisotropy = 1;
    foliageLight(needles.material, breeze, "branch", id === 5);
  }
  const rock = new T.DodecahedronGeometry(1, 1);
  for (let i = 0; i < rock.attributes.position.count; i++) {
    const p = rock.attributes.position,
      x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    p.setY(i, y + 0.13 * Math.sin(6 * x + 4 * z));
  }
  rock.computeVertexNormals();
  clump(
    s,
    "Boulders",
    rock,
    new T.MeshLambertMaterial({ map: image(mossImg) }),
    rocks,
  );
  for (
    let i = 0;
    i < (id === 5 || id === 7 ? 0 : forest ? (lite ? 1220 : 1850) : 310);
    i++
  ) {
    let cx = (rand() - 0.5) * 2 * X,
      cz = (rand() - 0.5) * 2 * Z;
    if (Math.abs(cx) < (forest ? 2.45 : 6)) continue;
    if (
      m.boxes.some(
        (b) =>
          (b.kind === "roof" ||
            b.kind === "shop" ||
            b.kind === "hut" ||
            b.kind === "shed" ||
            b.kind === "awning") &&
          Math.abs(cx + 0.75 - b.x) < b.w * 0.5 + 0.88 &&
          Math.abs(cz + 0.65 - b.z) < b.d * 0.5 + 0.78,
      )
    )
      continue;
    for (let j = 0; j < 4; j++) {
      const x = cx + rand() * 1.5,
        z = cz + rand() * 1.3,
        h = 0.27 + 0.42 * rand();
      if (id === 6 && inlet(x, z) < 1.06) continue;
      if (
        id === 4 &&
        Math.abs(x + Math.sign(z) * 11.71) < 5.68 &&
        Math.abs(Math.abs(z) - 13.7) < 3.12
      )
        continue;
      tufts.push([
        x,
        floor(m, x, z) + h * 0.46,
        z,
        0,
        rand() * PI,
        0,
        h * 1.44,
        h,
        1,
        rand() < 0.4 ? 0xb5b052 : 0x879a50,
      ]);
    }
  }
  const meadow = clump(
    s,
    "Meadow",
    new T.PlaneGeometry(1, 1),
    new T.MeshLambertMaterial({
      map: image(grassImg),
      alphaTest: 0.2,
      alphaToCoverage: true,
      emissive: 0x202008,
      side: T.DoubleSide,
    }),
    tufts,
    false,
  );
  if (meadow) foliageLight(meadow.material, breeze, "grass", false);
  const tin = 0x5c6564,
    dark = 0x212624,
    trim = 0xbcb8a9,
    red = 0x8b3223,
    wood = 0x64513d;
  function signboard(str, x, y, z, w, h, sign, bg = "#243e40") {
    const map = tex(512, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 512, 512);
      c.strokeStyle = "#e3ddbd";
      c.lineWidth = 7;
      c.strokeRect(7, 15, 498, 482);
      c.fillStyle = "#ede5cf";
      c.font = "900 270px sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(str, 256, 280, 443);
    });
    const plate = mesh(
      s,
      new T.PlaneGeometry(w, h),
      new T.MeshLambertMaterial({ map }),
      x,
      y,
      z,
    );
    if (sign < 0) plate.rotation.y = PI;
    plate.receiveShadow = true;
  }
  function building(x, z, w, d, h, sign, type, y = 0) {
    const timber = type === "hut" || type === "shed",
      store = type === "store";
    const front = z + (sign * d) / 2;
    const box = (c, a, b, e, W, H, D) =>
      hard.box(c, x + a, y + b, front + e * sign, W, H, D);
    if (timber) {
      concrete.box(0x806950, x, y + h / 2 - 0.2, z, w, h + 0.4, d);
      for (let i = 0; i < Math.floor(h / 0.24); i++)
        box(i % 2 ? 0x4d4938 : 0x544c38, 0, i * 0.24, 0.01, w, 0.215, 0.045);
      for (let side of [-1, 1])
        hard.box(
          0x383c3b,
          x,
          y + h + 0.49,
          z + side * d * 0.275,
          w + 0.72,
          0.17,
          d * 0.59,
          0.31 * side,
        );
    } else {
      brick.box(store ? 0xad8a74 : 0xab9f91, x, y + h * 0.5, z, w, h, d);
      box(trim, 0, h - 0.3, 0, w + 0.26, 0.36, 0.33);
      hard.box(tin, x, y + h, z, w + 0.45, 0.2, d + 0.42);
      hard.box(tin, x + w * 0.17, y + h + 0.54, z, 1.9, 1.15, 1.78);
      for (let i = 0; i < 6; i++)
        hard.box(
          dark,
          x + w * 0.17,
          y + h + 0.31 + i * 0.11,
          z + sign * 0.9,
          1.54,
          0.06,
          0.045,
        );
    }
    concrete.box(0x827d72, x, y + 0.18, z, w + 0.15, 1.06, d + 0.18);
    box(dark, 0, 1.14, 0.074, 1.39, 2.4, 0.15);
    box(0x39504b, 0, 1.06, 0.16, 1.15, 2.13, 0.052);
    box(0xadb898, 0.4, 1.02, 0.205, 0.09, 0.16, 0.08);
    for (let side of [-1, 1]) {
      for (let row = 0; row < (h > 6 ? 2 : 1); row++) {
        const a = w * 0.27 * side,
          b = 1.67 + row * 2.83,
          W = w * 0.279;
        box(0x1c2322, a, b, 0.065, W + 0.22, 1.66, 0.15);
        glass.box(0x43575c, x + a, y + b, front + 0.155 * sign, W, 1.46, 0.036);
        box(dark, a, b, 0.21, 0.062, 1.49, 0.045);
        box(dark, a, b + 0.32, 0.21, W, 0.07, 0.045);
        box(trim, a, b - 0.81, 0.21, W + 0.36, 0.13, 0.29);
      }
      for (let r = 0; r < 3; r++) {
        const cx = x + side * (w * 0.5 + 0.02),
          cz = z + (r - 1) * d * 0.245;
        for (let row = 0; row < (h > 6 ? 2 : 1); row++) {
          const cy = y + 1.57 + row * 2.8;
          hard.box(0x192322, cx, cy, cz, 0.13, 1.53, d * 0.19);
          glass.box(0x354752, cx, cy, cz, 0.16, 1.32, d * 0.164);
          hard.box(dark, cx, cy, cz, 0.18, 1.46, 0.06);
          hard.box(tin, cx, cy + 0.24, cz, 0.19, 0.075, d * 0.17);
          hard.box(trim, cx, cy - 0.81, cz, 0.35, 0.13, d * 0.204);
        }
      }
      hard.box(
        tin,
        x + side * (w * 0.5 + 0.08),
        y + h - 0.22,
        z,
        0.23,
        0.22,
        d + 0.22,
      );
      hard.box(
        0x9b9d91,
        x + side * (w * 0.5 + 0.24),
        y + 2.85,
        z - d * 0.32,
        0.61,
        0.72,
        0.92,
      );
      for (let r = 0; r < 6; r++)
        hard.box(
          dark,
          x + side * (w * 0.5 + 0.55),
          y + 2.65 + r * 0.08,
          z - d * 0.32,
          0.04,
          0.04,
          0.73,
        );
      hard.cyl(
        tin,
        x + side * (w * 0.5 - 0.13),
        y + h * 0.5,
        front + sign * 0.16,
        0.079,
        h,
      );
    }
    if (store) {
      box(0x344442, 0, 3.2, 1.3, w + 0.35, 0.25, 3.4);
      box(red, 0, 3.36, 3, w + 0.46, 0.43, 0.22);
      for (let i of [-5, 5]) box(trim, i, 1.6, 2.75, 0.14, 3.15, 0.14);
    }
    signboard(
      timber
        ? "RANGER  /  04"
        : store
          ? "MILL CREEK    •    FUEL"
          : sign > 0
            ? "GARAGE"
            : "MOTEL",
      x,
      y + (store ? 3.41 : timber ? 2.96 : 3.26),
      front + (store ? 3.14 : 0.27) * sign,
      w * 0.53,
      0.72,
      sign,
      store ? "#932e1c" : "#293c38",
    );
  }
  const cables = [];
  for (const b of m.boxes) {
    const { kind, x, z, w, d, h, base: y, sign } = b;
    if (["hut", "store", "shop", "shed"].includes(kind))
      building(x, z, w, d, h, sign, kind, y);
    if (kind === "logpile") {
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3 - i; j++) {
          hard.cyl(
            wood,
            x,
            y + 0.23 + i * 0.42,
            z + (j - 1 + i * 0.5) * 0.49,
            0.246,
            w,
            0,
            PI / 2,
          );
          for (let k of [-1, 1])
            hard.cyl(
              0xa7885e,
              x + k * (w / 2 + 0.01),
              y + 0.23 + i * 0.42,
              z + (j - 1 + i * 0.5) * 0.49,
              0.198,
              0.04,
              0,
              PI / 2,
            );
        }
    }
    if (kind === "barrierLine") {
      concrete.box(0xb7b8ac, x, y + h / 2, z, w, h, d);
      hard.box(0xbd8b24, x, y + 0.78, z, w, 0.29, d + 0.015);
      for (let u = -w * 0.5 + 0.23; u < w * 0.5 - 0.1; u += 0.4)
        hard.box(dark, x + u, y + 0.78, z, 0.19, 0.32, d + 0.03, 0, 0, -0.55);
    }
    if (kind === "power") {
      hard.cyl(wood, x, 4.45, z, 0.1, 9, 0, 0, 0.17);
      hard.box(wood, x, 8.4, z, 2.7, 0.12, 0.19);
      for (let a of [-1.17, 0, 1.17])
        hard.cyl(dark, x + a, 8.55, z, 0.065, 0.31);
      cables.push(b);
    }
    if (kind === "pump") {
      hard.box(red, x, 0.72, z, 0.78, 1.46, 0.79);
      hard.box(trim, x, 1.29, z, 0.84, 0.83, 0.88);
      hard.box(dark, x, 1.32, z, 0.61, 0.44, 0.903);
      hard.box(0xb4ddac, x, 1.34, z, 0.4, 0.16, 0.91);
      for (let i of [-1, 1]) hard.cyl(dark, x + i * 0.42, 0.87, z, 0.034, 1.21);
    }
    if (kind === "truck") {
      hard.box(dark, x, 0.61, z, w, 0.42, d);
      hard.box(0x9ca493, x, 2.04, z + sign * 1.12, w, 2.61, d - 2.27);
      for (let j = 0; j < 15; j++)
        hard.box(
          tin,
          x,
          2.05,
          z + sign * (j * 0.31 - 1.11),
          w + 0.08,
          2.55,
          0.057,
        );
      hard.box(0x445752, x, 1.15, z - sign * 2.37, w, 1.17, 2.2);
      glass.box(0x1d3039, x, 2.11, z - sign * 2.39, w - 0.12, 0.87, 2.08);
      hard.box(0x445752, x, 2.6, z - sign * 2.39, w, 0.18, 2.21);
      for (let k of [-1, 1]) {
        hard.box(trim, x + 0.91 * k, 1.22, z - sign * 3.48, 0.46, 0.25, 0.1);
        for (let j of [-2.32, 1.36, 2.51])
          hard.cyl(
            0x1b1b19,
            x + k * 1.13,
            0.48,
            z + sign * j,
            0.51,
            0.5,
            0,
            PI / 2,
          );
      }
    }
  }
  // Subpixel tubes and their projected shadows break into dots on low-res
  // mobile framebuffers. Keep the lines continuous in a single unshadowed draw.
  const wires = [];
  cables.sort((a, b) => a.z - b.z);
  for (let i = 1; i < cables.length; i++) {
    const a = cables[i - 1],
      b = cables[i];
    for (let x of [-1.17, 0, 1.17]) {
      const curve = new T.QuadraticBezierCurve3(
        V(a.x + x, 8.64, a.z),
        V((a.x + b.x) / 2 + x, 6, (a.z + b.z) / 2),
        V(b.x + x, 8.64, b.z),
      );
      const span = curve.getPoints(20);
      for (let j = 1; j < span.length; j++) wires.push(span[j - 1], span[j]);
    }
  }
  if (wires.length) {
    const geometry = new T.BufferGeometry().setFromPoints(wires);
    const material = new T.LineBasicMaterial({
      color: 0x24282b,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    });
    s.add(new T.LineSegments(geometry, material));
  }
  for (const sign of [-1, 1]) {
    for (let axis = 0; axis < 2; axis++) {
      const len = axis ? Z : X;
      for (let i = -len; i <= len; i += 3.5)
        hard.cyl(
          tin,
          axis ? sign * X : i,
          1.43,
          axis ? i : sign * Z,
          0.065,
          2.96,
        );
      for (const y of [0.39, 1.62, 2.48, 2.71, 2.91])
        hard.box(
          tin,
          axis ? sign * X : 0,
          y,
          axis ? 0 : sign * Z,
          axis ? 0.043 : 2 * X,
          0.04,
          axis ? 2 * Z : 0.043,
        );
    }
    if (forest) {
      // Glazed control cab and radio aerial at the end of each access road.
      const x = sign * 9,
        z = -sign * (Z + 9);
      concrete.box(0xb4aca0, x, 8, z, 4.1, 16, 4.1);
      for (let j = 0; j < 5; j++)
        hard.box(dark, x, 2 + j * 2.65, z, 2.61, 0.91, 4.13);
      hard.cyl(trim, x, 15, z, 4.62, 2, 0, 0, 2.9, 8);
      glass.cyl(0x354956, x, 16.98, z, 4.75, 2.5, 0, 0, 4.12, 8);
      for (let i = 0; i < 8; i++)
        hard.cyl(
          dark,
          x + Math.sin((i * PI) / 4) * 4.41,
          16.97,
          z + Math.cos((i * PI) / 4) * 4.41,
          0.108,
          2.6,
        );
      hard.cyl(0x544f47, x, 18.42, z, 5.1, 0.42, 0, 0, 5.1, 8);
      hard.cyl(tin, x, 21, z, 0.077, 5.3);
      hard.ball(0xc03c27, x, 23.72, z, 0.19, 0.19, 0.19);
      const hx = -sign * 10;
      hard.box(tin, hx, 3.5, z, 16, 7, 9);
      for (let i = -7; i <= 7; i++)
        hard.box(i === 0 ? dark : 0x747d79, hx + i, 3, z, 0.96, 6, 9.12);
      hard.box(red, hx, 6.42, z, 16.1, 0.47, 9.28);
      signboard("HANGAR     05", hx, 6.34, z + 4.7 * sign, 6, 1, sign);
    } else {
      if (id >= 5) continue;
      building(-sign * 4, -sign * 39, 11, 7, 6.9, sign, "shop");
      building(sign * 11, -sign * 38, 12, 8, 4.5, sign, "store");
    }
  }
  if (id === 4 || id === 7 || id === 8) {
    for (let sign of [-1, 1]) {
      for (let z = -Z; z < Z; z += 0.54)
        concrete.box(0xa49d94, sign * 5.59, 0.055, z, 1.27, 0.13, 0.525);
    }
  }
  const stockLabels = premises(
    s,
    m,
    hard,
    brick,
    concrete,
    signboard,
    rand,
    lite,
    floor,
    glass,
  );
  avenues(s, m, hard, concrete, brick, signboard, rand, lite);
  districtMarks(s, m, hard, noise, lite);
  const weather = field(
    s,
    m,
    hard,
    brick,
    concrete,
    sun,
    dome,
    rand,
    signboard,
    glass,
    lite,
  );
  streets(s, m, hard, concrete, brick, lite, noise, stockLabels);
  surfaceDetail(s, m, lite);
  understory(s, m, floor, noise, lite, breeze);
  weatherLayer(s, m, noise, lite, breeze);
  const glazing = glass.finish(s);
  if (glazing) {
    // Position of each window, constant across all of its triangles.
    const pos = glazing.geometry.attributes.position;
    const lamp = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i += 36) {
      const value = noise();
      lamp.fill(value, i, i + 36);
    }
    glazing.geometry.setAttribute("panelSeed", new T.BufferAttribute(lamp, 1));
  }
  hard.finish(s);
  brick.finish(s);
  concrete.finish(s);
  return {
    s,
    m,
    sun,
    install: populate(m, s, sun),
    update(cam, time = 0) {
      breeze.value = time % 8192;
      weather(time);
      dome.rotation.y = 1.95 + time * 0.001;
      dome.position.copy(cam.position);
    },
    dispose() {
      s.traverse((o) => {
        if (o.geometry?.userData.shared) return;
        if (o.isInstancedMesh) o.dispose();
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      for (const image of images) image.dispose();
      sun.shadow.dispose();
    },
  };
}
