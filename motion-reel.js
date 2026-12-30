// Fixed-step rig study using the real GLBs, material pass and match renderer's
// Crowd. Keep the floor grid stationary so slipping and poor contact are visible.
import { chromium } from "playwright";
import { build } from "esbuild";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
 import * as T from "three";
 import {Crowd,loadAndNormalizeModel,gunKey} from "./src/assets.js";
 import {FieldLivery} from "./src/finish.js";
 import {attachmentPack} from "./src/fittings.js";
 import {kit,tuneWeapon} from "./src/sim.js";
 window.lib={T,Crowd,loadAndNormalizeModel,gunKey,FieldLivery,attachmentPack,kit,tuneWeapon,manifest:ASSET_MANIFEST};
 `,
  },
  banner: { js: readFileSync("src/manifest.js", "utf8") },
  bundle: true,
  write: false,
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--disable-dev-shm-usage",
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
  ],
});
const dir = mkdtempSync(join(tmpdir(), "tacticals-motion-"));
let frames = 0;
try {
  const page = await browser.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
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
  await page.exposeFunction("saveFrame", (jpeg) => {
    writeFileSync(
      join(dir, String(frames++).padStart(4, "0") + ".jpg"),
      Buffer.from(jpeg, "base64"),
    );
    if (frames % 80 === 0) console.log("Frames", frames);
  });
  await page.evaluate(async () => {
    const {
      T,
      Crowd,
      loadAndNormalizeModel,
      FieldLivery,
      attachmentPack,
      kit,
      tuneWeapon,
      gunKey,
      manifest,
    } = window.lib;
    const keys = ["soldier", "nikto", "velikan", "ar", "smg", "lmg"];
    const models = {};
    await Promise.all(
      keys.map(async (key) => {
        const spec = manifest[key];
        models[key] = await loadAndNormalizeModel(
          spec.local,
          spec.target,
          "auto",
          spec.kind,
        );
      }),
    );
    const pack = await attachmentPack(
      await (await fetch("./assets/attachments.glb")).arrayBuffer(),
    );
    const r = new T.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
    });
    r.setSize(768, 432);
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.18;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene(),
      m = { id: 4, boxes: [] };
    scene.background = new T.Color(0x81929d);
    scene.fog = new T.Fog(0x81929d, 4.2, 10.7);
    const camera = new T.PerspectiveCamera(32, 16 / 9, 0.03, 40);
    const floor = new T.Mesh(
      new T.PlaneGeometry(120, 120),
      new T.MeshStandardMaterial({ color: 0x4d5b65, roughness: 0.85 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const grid = new T.GridHelper(100, 100, 0x65747b, 0x627078);
    grid.position.y = 0.001;
    const sun = new T.DirectionalLight(0xffe2b9, 3.5);
    sun.position.set(2.4, 4, -3);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, {
      top: 2,
      bottom: -2,
      left: -2,
      right: 2,
      near: 0.2,
      far: 12,
    });
    sun.shadow.mapSize.set(768, 768);
    sun.shadow.normalBias = 0.009;
    const rim = new T.DirectionalLight(0xabcaff, 3.7);
    rim.position.set(-1, 2, 3);
    scene.add(
      floor,
      grid,
      sun,
      sun.target,
      rim,
      new T.HemisphereLight(0xe7f2ff, 0xbbaca2, 1.53),
    );
    const mats = new FieldLivery(true, { m, sun }),
      crowd = new Crowd(scene);
    crowd.pack = pack;
    crowd.sim = { m, players: [] };
    const smooth = T.MathUtils.smoothstep,
      dt = 1 / 60;
    for (const operator of [0, 1, 2]) {
      const k = {
        ...kit(),
        operator,
        w: [0, 1, 3][operator],
        mods: [true, true, false, false],
      };
      const q = {
        id: 0,
        k,
        motion: 0,
        hp: 125,
        yaw: 0,
        pitch: 0,
        x: 0,
        y: 0,
        z: 0,
        seq: 0,
        grounded: true,
        pose: 0,
        slide: 0,
        sprint: 0,
        legYaw: 0,
        ads: 0,
        action: 0,
        reload: 0,
      };
      const gun = models[gunKey(k)],
        model = models[keys[operator]];
      if (!gun || !model) throw Error("Missing kit");
      let until = 0;
      for (let i = -24; i < 240; i++) {
        const t = i * dt,
          time = (operator + 1) * 6 + t;
        const walk = smooth(t, 0.18, 0.53) * (1 - smooth(t, 2.55, 2.96));
        let speed = 0;
        if (operator === 0) {
          speed = walk * 1.65;
          q.ads = smooth(t, 0.84, 1.25) * (1 - smooth(t, 2.02, 2.31));
          if (i === 84 || i === 94 || i === 104) until = time + 0.22;
          if (i >= 117)
            q.reload = Math.max(0, tuneWeapon(k).reload - (i - 117) * dt);
        } else if (operator === 1) {
          q.sprint = smooth(t, 0.77, 1.27) * (1 - smooth(t, 2.12, 2.72));
          q.sprinting = q.sprint > 0.35;
          speed = walk * (3.8 + 3.2 * q.sprint);
          q.yaw = 0.95 * smooth(t, 2.94, 3.47);
        } else {
          speed = walk * 1.26;
          q.pose = i >= 9 && i < 180 ? 1 : 0;
          q.ads = smooth(t, 1.02, 1.63) * (1 - smooth(t, 2.87, 3.4));
        }
        q.z -= speed * dt;
        q.seq += speed * dt * 2.17;
        q.motion = walk;
        const angle = [0.62, 1.63, -1.04][operator] + 0.32 * Math.sin(0.86 * t);
        camera.position.set(
          -3.9 * Math.sin(angle),
          1.17,
          q.z - 3.9 * Math.cos(angle),
        );
        camera.lookAt(0, 0.94, q.z - 0.14);
        camera.updateMatrixWorld();
        sun.position.z = q.z - 3;
        sun.target.position.z = q.z;
        sun.target.updateMatrixWorld();
        crowd.start(camera, m);
        crowd.draw(q, model, gun, dt, time, 0, until);
        crowd.finish();
        mats.outfit(crowd.actors[0], operator !== 1);
        if (i >= 0 && i % 3 === 0) {
          r.render(scene, camera);
          await window.saveFrame(
            r.domElement.toDataURL("image/jpeg", 0.94).split(",")[1],
          );
        }
      }
    }
    crowd.dispose();
    mats.dispose();
    r.dispose();
  });
  if (frames !== 240) throw Error("Incomplete reel");
  execFileSync("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-framerate",
    "20",
    "-i",
    join(dir, "%04d.jpg"),
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "18",
    "-movflags",
    "+faststart",
    "results/weight14.mp4",
  ]);
} finally {
  await browser.close();
  rmSync(dir, { recursive: true, force: true });
}
