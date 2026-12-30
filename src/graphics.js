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
  <p>High and above enable ambient occlusion and bloom. Use dynamic resolution to limit frame drops.</p></section>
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
  let target, quad, previous;
  view.drawWorld = (s, c) => {
    view.daylight?.draw();
    if (!high) {
      r.render(s, c);
      return;
    }
    const { width: w, height: h } = r.domElement;
    if (!target) {
      target = new T.WebGLRenderTarget(w, h, {
        type: r.extensions.has("EXT_color_buffer_float")
          ? T.HalfFloatType
          : T.UnsignedByteType,
        depthTexture: new T.DepthTexture(w, h),
        samples:
          cfg.quality >= 3 &&
          w * h <= 3900000 &&
          r.extensions.has("EXT_color_buffer_float")
            ? Math.min(4, r.capabilities.maxSamples)
            : 0,
      });
      quad = new FullScreenQuad(
        new T.ShaderMaterial({
          depthWrite: false,
          depthTest: false,
          uniforms: {
            source: { value: target.texture },
            zbuf: { value: target.depthTexture },
            unit: { value: new T.Vector2() },
            sunUV: { value: new T.Vector3() },
            grade: { value: new T.Vector3() },
            velocity: { value: new T.Vector2() },
          },
          vertexShader:
            "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }",
          fragmentShader: `
 varying vec2 v;
 uniform sampler2D source,zbuf;
 uniform vec2 unit,velocity;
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
 float depth(vec2 p){return .042/(1.-.999825*texture2D(zbuf,p).r);}
 void main(){
 float z=depth(v),ao=0.;
 vec3 raw=texture2D(source,v).rgb,glow=vec3(0.);
 float radius=clamp(75./z,2.,18.);
 for(int i=0;i<${cfg.quality === 4 ? 20 : cfg.quality === 3 ? 12 : 6};i++){
 float f=float(i)+1.;
 vec2 d=vec2(cos(f*2.4),sin(f*2.4))*unit;
 float delta=z-depth(v+d*radius*(.3+.7*fract(f*.47)));
 ao+=smoothstep(.025,.16,delta)*(1.-smoothstep(.18,.75,delta));
 glow+=max(texture2D(source,v+d*f*1.5).rgb-1.15,vec3(0.));
 }
 float n=${cfg.quality === 4 ? "20." : cfg.quality === 3 ? "12." : "6."};
 vec3 rgb=mix(resolveEdge(raw),.5*(texture2D(source,v+velocity).rgb+texture2D(source,v-velocity).rgb),.46);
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
    target.setSize(w, h);
    const u = quad.material.uniforms;
    u.unit.value.set(1 / w, 1 / h);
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
    r.setRenderTarget(target);
    r.clear();
    r.render(s, c);
    r.setRenderTarget(null);
    quad.render(r);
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
