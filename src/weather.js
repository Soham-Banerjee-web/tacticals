import * as T from "three";
import { inletGLSL } from "./surface.js";

// Perturb the reflected HDR environment in view space. The wave phase is
// attached to world coordinates and does not follow the player's camera.
export function lakeWaves(material) {
  const time = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lakeTime = time;
    shader.vertexShader =
      "varying vec2 lakePoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n lakePoint=(modelMatrix*vec4(position,1.)).xz;",
      );
    shader.fragmentShader =
      inletGLSL +
      "uniform float lakeTime; varying vec2 lakePoint;\n" +
      shader.fragmentShader
        .replace(
          "#include <normal_fragment_maps>",
          `
    #include <normal_fragment_maps>
    vec2 wave=vec2(sin(dot(lakePoint,vec2(2.7,1.1))+lakeTime*1.3), cos(lakePoint.y*4.9-lakeTime*2.2));
    wave+=.43*vec2(cos(lakePoint.y*12.6+lakeTime*2.),sin(lakePoint.x*10.2-lakeTime*3.));
    normal=normalize(normal+mat3(viewMatrix)*vec3(wave.x,0.,wave.y)*.074);
   `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        float shelf=slipway(lakePoint);
        vec2 slip=lakePoint*sign(lakePoint.y)-vec2(5.,17.);
        float shallow=smoothstep(.83,.997,shelf);
        float hull=1.-smoothstep(.46,1.15,length(slip/vec2(2.66,1.04)));
        float planks=1.-smoothstep(.0,.36,length(max(abs(slip-vec2(0.,1.92))-vec2(3.73,.93),0.)));
        float foam=smoothstep(.957,1.,shelf+wave.x*.024)*(1.-smoothstep(1.0,1.05,shelf));
        outgoingLight=mix(outgoingLight,vec3(.05,.042,.018),shallow*.48);
        outgoingLight+=vec3(.065,.09,.083)*foam;
        outgoingLight*=1.-.76*max(hull,planks);
        #include <opaque_fragment>
      `,
        );
  };
  return (t) => (time.value = t);
}

// Draw all of the smouldering wrecks with one buffer and one shader.
export function wreckPlumes(scene, boxes) {
  const emitters = boxes.filter((b) => b.kind === "wreck"),
    verts = [],
    seeds = [];
  for (const b of emitters) {
    for (let i = 0; i < 32; i++) {
      verts.push(b.x + b.w * 0.23, b.base + b.h * 0.62, b.z);
      seeds.push(i / 32, i * 2.39996, i % 4 === 0 ? 1 : 0);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setAttribute("phase", new T.Float32BufferAttribute(seeds, 3));
  g.computeBoundingSphere();
  g.boundingSphere.radius += 6;
  const clock = { value: 0 },
    pixels = { value: 0 };
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock, pixels },
    vertexShader: `
   attribute vec3 phase;
   uniform float clock,pixels;
   varying vec2 state;
   void main(){
     float ember=phase.z;
     float age=fract(phase.x+clock*mix(.22,.96,ember));
     state=vec2(age,ember);
     vec3 p=position;
     p.xz+=vec2(.34*sin(phase.y+age*4.),.25*cos(phase.y));
     p.x+=age*age*1.6;
     p.y+=age*mix(4.7,1.5,ember);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     gl_PointSize=clamp(pixels*mix(.55+age*1.82,.045,ember)/max(.2,gl_Position.w),1.,190.);
   }`,
    fragmentShader: `
   varying vec2 state;
   void main(){
     vec2 p=gl_PointCoord*2.-1.;
     float a=state.x,hot=1.-smoothstep(.03,.34,a);
     vec3 color=mix(vec3(.056,.052,.048),vec3(3.2,.48,.015),max(state.y,hot));
     float alpha=(1.-smoothstep(.08,1.,dot(p,p)))*(1.-a)*max(state.y,.17+.65*hot);
     gl_FragColor=vec4(color,alpha);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`,
  });
  const fire = new T.Points(g, m);
  fire.onBeforeRender = (renderer, s, c) => {
    pixels.value =
      renderer.domElement.height * c.projectionMatrix.elements[5] * 0.5;
  };
  scene.add(fire);
  return (t) => (clock.value = t);
}

// Keep facade glass opaque for correct depth, matching the collision surface.
// The source panorama and the current viewing angle determine the reflected
// colour, without another scene render or any planar reflection textures.
export function paneMaterial(sky, haze, night) {
  const mat = new T.MeshLambertMaterial({
    vertexColors: true,
    emissive: night ? 0x061532 : 0x101519,
  });
  mat.customProgramCacheKey = () => "panes/" + night;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.skyline = { value: sky };
    shader.uniforms.hazeTint = { value: haze };
    shader.vertexShader =
      "attribute float panelSeed;varying vec2 paneUV;varying float panelTone;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n paneUV=uv;panelTone=panelSeed;",
      );
    shader.fragmentShader =
      "uniform sampler2D skyline;uniform vec3 hazeTint;varying vec2 paneUV;varying float panelTone;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 eyeRay=normalize(vViewPosition);
      vec3 reflDir=inverseTransformDirection(reflect(-eyeRay,normal),viewMatrix);
      vec2 skyCoord=vec2(atan(reflDir.z, reflDir.x)*.15915494+.54,
                          .491+reflDir.y*.29);
      vec3 skyPatch=texture2D(skyline,skyCoord,1.35).rgb;
      float skyAmount = smoothstep(-.23,.32,reflDir.y+.11*paneUV.y);
      float fresnel = 1.-clamp(dot(eyeRay,normal),0.,1.);
      float blind=1.-smoothstep(.37,.5,abs(fract(paneUV.y*16.)-.5));
      float stripes=blind*smoothstep(.37,.41,paneUV.y)*(1.-smoothstep(.035,.14,fwidth(paneUV.y)));
      vec3 glazing=mix(hazeTint*.16,skyPatch,skyAmount)*(${night ? ".094" : ".36"}+fresnel*fresnel*.41);
      vec2 edgeDist=min(paneUV,1.-paneUV);
      float edgeShade=.42+.58*smoothstep(.0,.071,min(edgeDist.x,edgeDist.y));
      // Thin slat shadows fall across a second room plane behind the glass.
      // Project the view ray into the facade's own tangent space. This
      // keeps the room depth correct on opposite faces of the same building.
      vec3 planePos=-vViewPosition;
      vec3 tangent=normalize(dFdx(planePos)*dFdy(paneUV.y)-dFdy(planePos)*dFdx(paneUV.y)+vec3(1e-8));
      vec3 vertical=normalize(dFdy(planePos)*dFdx(paneUV.x)-dFdx(planePos)*dFdy(paneUV.x)+vec3(1e-8));
      vec2 parallax=vec2(dot(eyeRay,tangent),dot(eyeRay,vertical))/max(.38,dot(eyeRay,normal));
      vec2 roomUV=paneUV+clamp(parallax,vec2(-1.),vec2(1.))*.19;
      float lampPower=smoothstep(.55,.68,panelTone);
      vec3 lampLight=${night ? "mix(vec3(.62,.12,.47),vec3(.09,.42,.72),step(.73,panelTone))" : "mix(vec3(.51,.215,.065),vec3(.81,.47,.16),step(.71,panelTone))"};
      float blinds=(1.-smoothstep(.015,.069,abs(roomUV.y-.74)))*smoothstep(.1,.19,roomUV.x)*(1.-smoothstep(.8,.9,roomUV.x));
      float curtain=1.-smoothstep(.33,.43,abs(roomUV.x-.5));
      float roomBorder=smoothstep(0.,.09,min(min(roomUV.x,roomUV.y),min(1.-roomUV.x,1.-roomUV.y)));
      float roomLight=(.29+.29*curtain+.68*blinds)*(.51+.49*stripes)*roomBorder;
      vec3 glow=lampLight*lampPower*roomLight;
      outgoingLight=(outgoingLight*(.30+.19*stripes)+glazing+vec3(.007,.009,.010)*stripes+glow)*edgeShade;
      #include <opaque_fragment>`,
      );
  };
  return mat;
}

// Broad colour in the shade is especially important for cards in the forest.
// Tint the cutouts with transmitted light rather than treating their silhouettes
// as solid black. The root stays anchored while branch tips move in the breeze.
export function foliageLight(mat, moment, kind, snow) {
  const grass = kind === "grass",
    pine = kind === "crown";
  mat.customProgramCacheKey = () => "needles/" + kind + "/" + snow;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = moment;
    shader.vertexShader =
      "uniform float breeze;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      vec2 treeSeed=instanceMatrix[3].xz;
      float gust=sin(dot(treeSeed,vec2(.23,.17))+breeze*1.5);
      transformed.x+=gust*vMapUv.y*vMapUv.y*${grass ? ".092" : pine ? ".008" : ".022"};
    `,
      );
    const leafTint = grass
      ? "vec3(.084,.102,.021)"
      : pine
        ? "vec3(.036,.071,.045)"
        : "vec3(.052,.092,.041)";
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <map_fragment>",
        `
      #include <map_fragment>
      float sunTip=smoothstep(.02,.96,vMapUv.y);
      vec3 blade=${leafTint}*(.44+sunTip*1.68);
      diffuseColor.rgb=diffuseColor.rgb*1.64+blade;
      ${snow ? "diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.77,.84),sunTip*.65);" : ""}
    `,
      )
      .replace(
        "#include <opaque_fragment>",
        `
      outgoingLight+=blade*.21;
      #include <opaque_fragment>
    `,
      );
  };
}

// Camera-relative wrapping retains the same world trajectory while moving;
// the particle coordinates remain on the GPU. Reject drops under both indoor
// roofs and pump shelters before rasterisation.
export function weatherLayer(scene, m, random, lite, clock) {
  const { id } = m,
    rain = id === 7 || id === 4,
    snow = id === 5,
    ash = id === 8;
  const density = rain ? 2600 : snow ? 2550 : ash ? 820 : 470;
  const count = lite ? Math.floor(density * 0.34) : density;
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < seed.length; i++) seed[i] = random();
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(seed, 3));
  const rooms = m.boxes
    .filter((b) => b.kind === "roof" || (b.kind === "awning" && b.h < 1))
    .map((b) =>
      `
    if(p.y<${b.base.toFixed(2)}&&abs(p.x-${b.x.toFixed(2)} )<${(b.w * 0.5).toFixed(2)}&&abs(p.z-${b.z.toFixed(2)} )<${(b.d * 0.5).toFixed(2)})alpha=0.;
  `.replaceAll("--", "- -"),
    )
    .join("");
  const tint = snow
    ? "1.18,1.31,1.5"
    : ash
      ? "1.,.376,.136"
      : id === 7
        ? ".39,.76,1.36"
        : rain
          ? ".811,.875,.94"
          : "1.,.921,.47";
  const fall = rain ? 13.75 : snow ? 1.72 : ash ? -0.678 : 0.287;
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock, pixels: { value: 600 } },
    vertexShader: `
    uniform float clock,pixels;
    varying float alpha;
    void main(){
      float phase=position.z*100.;
      float velocity=.61+.51*position.x;
      vec3 span=vec3(31.,14.,31.);
      vec3 p=position*span;
      p.y-=${fall.toFixed(3)}*clock*velocity;
      p.x+=clock*${rain ? "1.72" : ".62"}+sin(phase+clock*velocity)*.76;
      p.z+=cos(phase*.76+clock*.47);
      p=mod(p-cameraPosition+span*.5,span)+cameraPosition-span*.5;
      float dist=distance(p,cameraPosition);
      alpha=smoothstep(.85,2.9,dist)*(1.-smoothstep(9.,15.,dist))*smoothstep(-.12,.19,p.y);
      ${rooms}
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      gl_PointSize=clamp(pixels*velocity*${rain ? ".184" : snow ? ".075" : ".037"}/max(1.,gl_Position.w),1.12,${rain ? "20." : "8."});
    }`,
    fragmentShader: `
    varying float alpha;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      ${rain ? `p.x=(p.x+p.y*.154)*4.96;` : ""}
      float width=1.-smoothstep(.06,1.,dot(p,p));
      gl_FragColor=vec4(${tint},width*alpha*${rain ? (id === 7 ? ".49" : ".23") : snow ? ".91" : ".63"});
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const points = new T.Points(g, mat);
  points.name = rain
    ? "Rain streaks"
    : snow
      ? "Windblown snow"
      : ash
        ? "Airborne embers"
        : "Pollen";
  points.frustumCulled = false;
  points.onBeforeRender = (r, s, c) => {
    mat.uniforms.pixels.value =
      r.domElement.height * c.projectionMatrix.elements[5] * 0.5;
  };
  scene.add(points);
}
