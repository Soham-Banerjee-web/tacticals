import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
const $ = (id) => document.getElementById(id);
export function graphics(view) {
  const r = view.r;
  let cfg = {
    quality: view.lite ? 0 : 1,
    res: 0,
    scale: 100,
    rate: 60,
    auto: true,
    stats: false,
    blur: false,
    announcer: false,
    fov: 76,
    bob: 100,
    assist: false,
    shake: 100,
    motion: 100,
  };
  try {
    Object.assign(cfg, JSON.parse(localStorage.fieldGraphics));
  } catch {}
  const panel = document.createElement("dialog");
  panel.id = "qualityPanel";
  const speeds = {
    look: "Camera",
    ads: "ADS",
    iron: "Iron sights",
    dot: "Mini Red Dot",
    pso: "PSO-1",
    bull: "Bullseye",
    gyro: "Gyroscope",
  };
  const range = (label, name, min = 0, max = 100, step = 1) =>
    `<label>${label}<span><input type="range" name="${name}" min="${min}" max="${max}" step="${step}"><output></output></span></label>`;
  const check = (label, name) =>
    `<label>${label}<input type="checkbox" name="${name}"></label>`;
  const select = (label, name, list) =>
    `<label>${label}<select name="${name}">${list.map(([value, title]) => '<option value="' + value + '">' + title + "</option>").join("")}</select></label>`;
  panel.innerHTML = `<form method="dialog"><div class="titleRow"><h2>Settings</h2><button type="button" class="menuIcon" aria-label="Cancel settings" id="dismissSettings"><svg viewBox="0 0 24 24"><path d="m5 5 14 14M5 19 19 5"/></svg></button></div>
  <div class="settingBody"><div class="settingTabs">
  <button type="button" data-tab="video">Graphics</button><button type="button" data-tab="camera">Camera</button>
  <button type="button" data-tab="sensitivity">Sensitivity</button><button type="button" data-tab="controls">Controls</button></div>
  <div class="preferencePages">
  <section data-page="video">
  ${select(
    "Quality",
    "quality",
    ["Low", "Medium", "High", "Ultra", "Cinematic"].map((s, i) => [i, s]),
  )}
  ${select("Render size", "res", [
    [0, "Native"],
    [720, "720p"],
    [1080, "1080p"],
    [1440, "1440p"],
    [2160, "4K"],
  ])}
  ${range("Resolution scale", "scale", 40, 125, 5)}
  ${select("Frame limit", "rate", [
    [60, "60 FPS"],
    [90, "90 FPS"],
    [120, "120 FPS"],
  ])}
  ${check("Dynamic resolution", "auto")}${check("Motion blur · High and above", "blur")}${check("Performance monitor", "stats")}
  <p>Medium adds ambient occlusion. High adds 2K surface streaming and bloom. Ultra uses temporal antialiasing up to 4 MP. Dynamic resolution prioritises the weapon view.</p></section>
  <section data-page="camera" hidden>${range("Vertical FOV", "fov", 62, 100)}${range("Head bob", "bob")}${range("Camera shake", "shake")}${range("Weapon motion", "motion")}${check("Touch ADS slowdown", "assist")}</section>
  <section data-page="sensitivity" hidden>${Object.entries(speeds)
    .map(([key, label]) => range(label, "sens" + key, 20, 250, 5))
    .join("")}
  <p>Optic sensitivity multiplies your ADS setting. Enable the gyroscope in the HUD editor.</p></section>
  <section data-page="controls" hidden>
  <button type="button" class="alt" id="settingsHud">Customize HUD</button><button type="button" class="alt" id="settingsHelp">Control guide</button>
  ${check("Local announcer", "announcer")}<p>Announcements require an English voice installed on this device.</p></section>
  </div></div><div class="titleRow"><small id="preferencesNote"></small><button class="gold">Apply</button></div></form>`;
  document.body.append(panel);
  const form = panel.firstChild;
  const tabs = panel.querySelectorAll("[data-tab]");
  for (const tab of tabs)
    tab.onclick = () => {
      for (const item of tabs) item.setAttribute("aria-pressed", item === tab);
      for (const item of panel.querySelectorAll("[data-page]"))
        item.hidden = item.dataset.page !== tab.dataset.tab;
      panel.querySelector(".preferencePages").scrollTop = 0;
    };
  $("dismissSettings").onclick = () => panel.close();
  $("graphics").onclick = () => {
    for (const [key, val] of Object.entries(cfg)) {
      const el = form.elements.namedItem(key);
      if (el) el[typeof val === "boolean" ? "checked" : "value"] = val;
    }
    const current = view.controls.values();
    for (const key in speeds) form.elements["sens" + key].value = current[key];
    form.oninput = () => {
      for (const el of form.querySelectorAll('input[type="range"]'))
        el.parentElement.querySelector("output").value =
          el.value + (el.name === "fov" ? "°" : "%");
      $("preferencesNote").textContent = needsRestart()
        ? "Apply reloads the game"
        : "";
    };
    tabs[0].click();
    form.oninput();
    panel.showModal();
  };
  const needsRestart = () =>
    [
      "quality",
      "res",
      "scale",
      "rate",
      "auto",
      "blur",
      "stats",
      "fov",
      "bob",
      "shake",
      "motion",
      "assist",
      "announcer",
    ].some((key) => {
      const el = form.elements.namedItem(key);
      return typeof cfg[key] === "boolean"
        ? cfg[key] !== el.checked
        : cfg[key] !== +el.value;
    });
  function apply() {
    const next = Object.fromEntries(
      Object.keys(speeds).map((key) => [
        key,
        +form.elements["sens" + key].value,
      ]),
    );
    try {
      view.controls.setValues(next);
      const updated = { ...cfg };
      for (const [key, val] of Object.entries(cfg)) {
        const el = form.elements.namedItem(key);
        if (el)
          updated[key] = typeof val === "boolean" ? el.checked : +el.value;
      }
      localStorage.fieldGraphics = JSON.stringify(updated);
    } catch {
      $("preferencesNote").textContent = "Allow site storage to save settings";
      return false;
    }
    panel.close();
    if (needsRestart()) {
      location.reload();
      return false;
    }
    return true;
  }
  $("settingsHud").onclick = () => {
    panel.close();
    view.controls.open();
  };
  $("settingsHelp").onclick = () => {
    panel.close();
    $("help").click();
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    apply();
  };

  const high = cfg.quality >= 2;
  view.lite = cfg.quality === 0;
  view.config = cfg;
  $("fps").hidden = !cfg.stats;
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.12;
  r.shadowMap.type = view.lite ? T.BasicShadowMap : T.PCFSoftShadowMap;
  let target, history, quad, previous, lastScene;
  let samples = 0;
  const vp = new T.Matrix4(),
    lastVP = new T.Matrix4(),
    inverse = new T.Matrix4();
  const taps = cfg.quality === 4 ? 16 : cfg.quality === 3 ? 12 : high ? 6 : 4;
  const hdr = r.extensions.has("EXT_color_buffer_float");
  view.present = {};
  view.resetWorldPass = () => {
    lastScene = null;
    previous = null;
    samples = 0;
  };
  view.drawWorld = (s, c) => {
    view.daylight?.draw();
    if (view.lite) {
      r.render(s, c);
      return;
    }
    const { width, height } = r.domElement;
    const w = Math.max(2, Math.round(width * view.scale)),
      h = Math.max(2, Math.round(height * view.scale));
    const temporal = cfg.quality >= 3 && w * h <= 4194304;
    const makeTarget = () =>
      new T.WebGLRenderTarget(w, h, {
        type: high && hdr ? T.HalfFloatType : T.UnsignedByteType,
        depthTexture: new T.DepthTexture(w, h),
      });
    if (!target) {
      target = makeTarget();
      quad = new FullScreenQuad(
        new T.ShaderMaterial({
          depthWrite: false,
          depthTest: false,
          uniforms: {
            source: { value: target.texture },
            oldColor: { value: null },
            oldDepth: { value: null },
            reproject: { value: new T.Matrix4() },
            reuse: { value: 0 },
            zbuf: { value: target.depthTexture },
            unit: { value: new T.Vector2() },
            sunUV: { value: new T.Vector3() },
            grade: { value: new T.Vector3() },
            velocity: { value: new T.Vector2() },
            cameraParams: { value: new T.Vector3() },
          },
          vertexShader:
            "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }",
          fragmentShader: `
 varying vec2 v;
 uniform sampler2D source,zbuf;
 uniform vec2 unit,velocity;
 uniform vec3 cameraParams;
 uniform sampler2D oldColor,oldDepth;
 uniform mat4 reproject;
 uniform float reuse;
 // Unproject the visible point into the previous camera. Reject disocclusions,
 // and restrict history to today's local colour range on moving silhouettes.
 vec3 historySample(vec3 current){
   if(reuse<.5)return current;
   vec4 clip=reproject*vec4(vec3(v,texture2D(zbuf,v).r)*2.-1.,1.);
   if(clip.w<=0.)return current;
   vec3 prior=clip.xyz/clip.w*.5+.5;
   if(any(lessThan(prior,vec3(0.)))||any(greaterThan(prior,vec3(1.))))return current;
   float discontinuity=abs(texture2D(oldDepth,prior.xy).r-prior.z);
   if(discontinuity>max(.000003,(1.-prior.z)*.012))return current;
   vec3 a=texture2D(source,v+vec2(unit.x,0.)).rgb;
   vec3 b=texture2D(source,v-vec2(unit.x,0.)).rgb;
   vec3 d=texture2D(source,v+vec2(0.,unit.y)).rgb;
   vec3 e=texture2D(source,v-vec2(0.,unit.y)).rgb;
   vec3 hi=max(current,max(max(a,b),max(d,e)));
   vec3 lo=min(current,min(min(a,b),min(d,e)));
   vec3 sampleOld=clamp(texture2D(oldColor,prior.xy).rgb,lo,hi);
   float weight=.45*(1.-smoothstep(.007,.075,length(prior.xy-v)));
   return mix(current,sampleOld,weight);
 }
 uniform vec3 sunUV,grade;
 float y709(vec3 color){return dot(color,vec3(.2126,.7152,.0722));}
 // Edge-directed subpixel antialiasing in linear colour.
 vec3 resolveEdge(vec3 raw){
    vec3 left=texture2D(source,v-vec2(unit.x,0.)).rgb;
    vec3 right=texture2D(source,v+vec2(unit.x,0.)).rgb;
    vec3 top=texture2D(source,v+vec2(0.,unit.y)).rgb;
    vec3 bottom=texture2D(source,v-vec2(0.,unit.y)).rgb;
    vec2 along=vec2(y709(top-bottom),y709(left-right));
    float weight=smoothstep(.08,.32,length(along)/(y709(raw)+.15));
    vec2 off=along*unit*.68/max(length(along),.001);
    vec3 filtered=.5*(texture2D(source,v-off).rgb+texture2D(source,v+off).rgb);
    return mix(raw,filtered,.52*weight);
 }
 float depth(vec2 p){float d=texture2D(zbuf,clamp(p,vec2(0.),vec2(1.))).r;return cameraParams.x*cameraParams.y/max(.000001,cameraParams.y-d*(cameraParams.y-cameraParams.x));}
 void main(){
 float z=depth(v),ao=0.;
 vec3 raw=texture2D(source,v).rgb,glow=vec3(0.);
 // Metric radius with perspective projection; reject flat inclined surfaces
 // instead of treating every depth gradient as overlapping geometry.
 float radius=clamp(cameraParams.z/max(z,.1),2.,18.);
 vec2 slope=vec2(dFdx(z),dFdy(z));
 if(length(slope)>.045) slope=vec2(0.);
 
 for(int i=0;i<${taps};i++){
 float f=float(i)+1.;
 vec2 d=vec2(cos(f*2.4),sin(f*2.4))*unit;
 vec2 stepPx=vec2(cos(f*2.4),sin(f*2.4))*radius*(.3+.7*fract(f*.47));
 vec2 sampleUV=v+stepPx*unit;
 float delta=z+dot(slope,stepPx)-depth(sampleUV);
 float inside=step(0.,sampleUV.x)*step(sampleUV.x,1.)*step(0.,sampleUV.y)*step(sampleUV.y,1.);
 ao+=inside*smoothstep(.018,.13,delta)*(1.-smoothstep(.19,.62,delta))*(1.-smoothstep(25.,70.,z));
 ${high ? "glow+=max(texture2D(source,v+d*f*1.5).rgb-1.15,vec3(0.));" : ""}
 }
 float n=${taps}.;
 vec3 rgb=historySample(mix(resolveEdge(raw),raw,.28));
 if(dot(velocity,velocity)>0.) rgb=mix(rgb,.5*(texture2D(source,v+velocity).rgb+texture2D(source,v-velocity).rgb),.42);
 rgb=rgb*(1.-.64*ao/n)+.10*glow/n;
 rgb*=grade*(1.055-.24*dot(v-.5,v-.5));
 rgb=mix(vec3(y709(rgb)),rgb,1.065);
 // Integrate distant sky visibility along the direction of the sun.
 if (sunUV.z>0.){
   vec2 ray=sunUV.xy-v;
   float visibility=0.;
   for(int j=0;j<8;j++){
     vec2 uv=v+ray*(float(j)+.5)*.055;
     visibility+=smoothstep(45.,100.,depth(uv));
   }
   rgb+=vec3(1.,.84,.56)*visibility*.016*sunUV.z*exp(-dot(ray,ray)*3.4);
 }
 gl_FragColor=vec4(rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
        }),
      );
    }
    const reuse =
      temporal &&
      !!history &&
      history.width === w &&
      history.height === h &&
      lastScene === s;
    target.setSize(w, h);
    if (!temporal && history) {
      history.dispose();
      history = undefined;
    }
    const u = quad.material.uniforms;
    u.source.value = target.texture;
    u.zbuf.value = target.depthTexture;
    u.oldColor.value = reuse ? history.texture : null;
    u.oldDepth.value = reuse ? history.depthTexture : null;
    u.reuse.value = +reuse;
    Object.assign(view.present, { w, h, width, height, temporal, reuse, taps });

    u.unit.value.set(1 / w, 1 / h);
    u.cameraParams.value.set(
      c.near,
      c.far,
      h * c.projectionMatrix.elements[5] * 0.18,
    );
    const id = view.world.m.id;
    u.grade.value.fromArray(
      [
        [1.03, 1.01, 0.975],
        [1.035, 1.01, 0.99],
        [0.96, 1, 1.09],
        [0.98, 1.035, 1.02],
        [1.04, 0.98, 1.09],
        [1.085, 1, 0.925],
      ][id - 3] || [1, 1, 1],
    );
    const light = view.world.sun;
    const uv = u.sunUV.value;
    uv.set(0, 0, 0);
    if (light && id !== 7) {
      c.updateMatrixWorld();
      uv.copy(light.position)
        .normalize()
        .transformDirection(c.matrixWorldInverse);
      if (uv.z < -0.2) {
        const fade = Math.min(1, (-uv.z - 0.2) * 3);
        uv.applyMatrix4(c.projectionMatrix);
        uv.set(0.5 + 0.5 * uv.x, 0.5 + 0.5 * uv.y, fade);
      } else uv.z = 0;
    }
    const dir = c.getWorldDirection(new T.Vector3()),
      v = u.velocity.value;
    v.set(0, 0);
    if (previous && cfg.blur)
      v.set(dir.x * previous.z - dir.z * previous.x, dir.y - previous.y)
        .multiplyScalar(0.08)
        .clampLength(0, 0.009);
    previous = dir;
    // Jitter is confined to the world. UI and first-person attachments use the
    // unmodified projection. Both depth and colour history belong to one map.
    if (temporal) {
      const j = samples++ % 2 ? 0.5 : -0.5;
      c.projectionMatrix.elements[8] = j / w;
      c.projectionMatrix.elements[9] = -j / h;
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      c.updateMatrixWorld();
      vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
      inverse.copy(vp).invert();
      u.reproject.value.multiplyMatrices(lastVP, inverse);
      lastVP.copy(vp);
    }
    r.setRenderTarget(target);
    r.clear();
    r.render(s, c);
    r.setRenderTarget(null);
    quad.render(r);
    if (temporal) {
      c.updateProjectionMatrix();
      const written = target;
      target = history || makeTarget();
      history = written;
    }
    lastScene = s;
  };
}
export function tune(s, r, q) {
  q = Math.min(q, 3);
  const an = Math.min(r.capabilities.getMaxAnisotropy(), [1, 4, 8, 16][q]);
  s.traverse((o) => {
    if (o.isDirectionalLight && o.castShadow)
      o.shadow.mapSize.setScalar(
        [768, 1536, 2048, Math.min(4096, r.capabilities.maxTextureSize)][q],
      );
    const map = o.material?.map;
    if (map && map.anisotropy < an) {
      map.anisotropy = an;
      map.needsUpdate = true;
    }
  });
}
