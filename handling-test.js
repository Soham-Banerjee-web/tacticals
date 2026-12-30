// Validate both real animation paths from the same input state. No game
// scene or bot simulation is required for this controlled rig test.
import { build } from "esbuild";
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import * as T from "three";
import {View} from "./src/render.js";
import {Crowd,loadAndNormalizeModel,gunKey} from "./src/assets.js";
import {FieldLivery} from "./src/finish.js";
import {attachmentPack} from "./src/fittings.js";
import {kit,tuneWeapon} from "./src/sim.js";
import {alignmentError} from "./src/alignment.js";
window.api={T,View,Crowd,loadAndNormalizeModel,gunKey,FieldLivery,attachmentPack,kit,tuneWeapon,alignmentError,manifest:ASSET_MANIFEST};
`,
  },
  banner: { js: readFileSync("src/manifest.js", "utf8") },
  loader: { ".webp": "dataurl" },
  bundle: true,
  write: false,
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
const frames = mkdtempSync(join(tmpdir(), "take15-"));
let n = 0;
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.route("**/test.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<body><div id="scope"></div></body>',
    }),
  );
  await p.route("**/assets/*", (r) =>
    r.fulfill({
      path:
        "docs/assets/" + new URL(r.request().url()).pathname.split("/").pop(),
    }),
  );
  await p.goto("http://localhost/test.html");
  await p.addScriptTag({ content: bundle.outputFiles[0].text });
  await p.exposeFunction("saveMotion", (jpeg, name, record) => {
    const data = Buffer.from(jpeg.split(",")[1], "base64");
    if (name) writeFileSync(join(frames, name + ".jpg"), data);
    if (record)
      writeFileSync(join(frames, String(n++).padStart(4, "0") + ".jpg"), data);
  });
  const result = await p.evaluate(
    async ({ reel, shots }) => {
      const {
        T,
        View,
        Crowd,
        loadAndNormalizeModel,
        gunKey,
        FieldLivery,
        attachmentPack,
        kit,
        tuneWeapon,
        alignmentError,
        manifest,
      } = window.api;
      const stage = new T.Scene(),
        scene = new T.Scene(),
        models = {};
      const outfits = ["soldier", "nikto", "velikan"],
        guns = ["ar", "sak", "smg", "sniper", "lmg", "minimi"];
      await Promise.all(
        [...outfits, ...guns].map(async (k) => {
          const a = manifest[k];
          models[k] = await loadAndNormalizeModel(
            a.local,
            a.target,
            "auto",
            a.kind,
          );
        }),
      );
      models.attachments = await attachmentPack(
        await (await fetch("./assets/attachments.glb")).arrayBuffer(),
      );
      const render =
        reel || shots
          ? new T.WebGLRenderer({
              preserveDrawingBuffer: true,
              antialias: true,
            })
          : null;
      if (render) {
        render.setSize(840, 270);
        render.toneMapping = T.ACESFilmicToneMapping;
        render.toneMappingExposure = 1.28;
        render.setScissorTest(true);
        for (const s of [stage, scene]) {
          s.background = new T.Color(0x6f808b);
          const sun = new T.DirectionalLight(0xffefde, 3.35);
          sun.position.set(-3, 4, -1.2);
          const back = new T.DirectionalLight(0xc6e2ff, 3.5);
          back.position.set(2.6, 1.64, 2.2);
          s.add(sun, back, new T.HemisphereLight(0xf9faff, 0xcaad98, 1.2));
        }
      }
      const hcam = new T.PerspectiveCamera(58, 16 / 9, 0.008, 10);
      const cam = new T.PerspectiveCamera(38, 4 / 3, 0.01, 40);
      const map = { id: 4, boxes: [] },
        livery = new FieldLivery(false, { m: map });
      const fx = new Crowd(scene);
      fx.sim = { players: [], m: map };
      fx.pack = models.attachments;
      const noop = () => {},
        first = Object.assign(Object.create(View.prototype), {
          cam: hcam.clone(),
          handcam: hcam,
          stage,
          world: { update: noop },
          effects: noop,
          drawWorld: noop,
          shotLight: noop,
          assets: { models },
          units: [],
          crowd: { actors: [], start: noop, finish: noop },
          objectives: [],
          instances: [],
          knife: new T.Object3D(),
          flame: new T.Sprite(),
          shadows: { instanceMatrix: {} },
          kick: 0,
          shake: 0,
          config: { bob: 100, shake: 100, motion: 100, fov: 76 },
          r: {
            info: { reset: noop },
            clear: noop,
            clearDepth: noop,
            render: (s) => s.updateMatrixWorld(true),
          },
        });
      const report = {
        pairs: 0,
        frames: 0,
        worstFit: 0,
        worstAim: 0,
        changes: 0,
        captured: 0,
        poses: {},
        worst: null,
      };
      const make = (i, j) => ({
        ...kit(),
        operator: j,
        w: [0, 0, 1, 2, 3, 3][i],
        sak: +(i === 1),
        minimi: +(i === 5),
        optic: 1,
        mods: [false, j === 1, false, false],
      });
      const check = (v, t) => {
        if (!v) throw Error(t);
      };
      const dt = 1 / 30,
        smooth = T.MathUtils.smoothstep;
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 3; j++) {
          const k = make(i, j);
          const p = {
            id: 0,
            k,
            slot: 0,
            motion: 0,
            x: 0,
            y: 0,
            z: 0,
            h: 1.8,
            hp: 125,
            action: 0,
            roll: 0,
            sprint: 0,
            legYaw: 0,
            yaw: 0,
            pitch: 0,
            dip: 0,
            slash: 0,
            grounded: true,
            pose: 0,
            ads: 0,
            seq: 0,
            ammo: i % 2 ? 0 : 4,
            reload: 0,
          };
          const total = tuneWeapon(k).reload;
          const swapAt = Math.ceil((2.05 + total) * 30);
          first.exchange = {};
          first.handMotion = null;
          first.cycle = 1;
          first.kick = 0;
          const ref = fx.actors[0];
          if (ref) {
            ref.exchange = {};
            ref.lastX = ref.lastZ = 0;
          }
          let until = 0;
          const sim = { m: map, t: 0, players: [p] };
          const show = j === [0, 1, 1, 2, 2, 0][i];
          const record = show && reel && [0, 2, 3].includes(i);
          for (let f = 0; f < swapAt + 15; f++) {
            const t = (sim.t = f * dt);
            p.sprint = smooth(t, 0, 0.24) * (1 - smooth(t, 0.6, 0.84));
            p.sprinting = p.sprint > 0.35;
            p.motion = p.sprint;
            p.z -= dt * p.sprint * 6.9;
            p.seq += p.sprint * 0.41;
            p.ads = smooth(t, 0.84, 1.11) * (1 - smooth(t, 1.44, 1.72));
            if (f === 36 || (f === 41 && i !== 3)) {
              first.kick = 1;
              first.cycle = 0;
              until = t + 0.22;
            }
            p.action = Math.max(0, until - t - 0.13);
            p.reload = t > 1.82 ? Math.max(0, total - (t - 1.82)) : 0;
            if (f === swapAt) {
              p.k = make((i + 1) % 6, j);
              p.slot = 1;
            }
            first.play(sim, 0, t, dt);
            cam.position.set(-1.19, 1.29, p.z - 1.38);
            cam.lookAt(0, 1.26, p.z - 0.175);
            cam.updateMatrixWorld();
            fx.start(cam, map);
            fx.draw(
              p,
              models[outfits[j]],
              models[gunKey(p.k)],
              dt,
              t,
              0,
              until,
            );
            fx.finish();
            const actor = fx.actors[0];
            livery.outfit(actor, true);
            const a = first.held,
              b = actor.held;
            const label = [guns[i], j, f].join("/");
            const expect = f < swapAt + 4 ? guns[i] : guns[(i + 1) % 6];
            check(
              a.grips.key === expect && b.grips.key === expect,
              "Swap " + label + " " + a.grips.key + " " + b.grips.key,
            );
            if (f === swapAt + 4) report.changes++;
            if (f === 12)
              report.poses[guns[i]] = a.rotation
                .toArray()
                .slice(0, 3)
                .map((x) => +x.toFixed(3));
            for (const v of [a.grips.performance, b.grips.performance]) {
              check(
                Number.isFinite(v.pitch + v.elbowR + v.elbowL + v.head + v.yaw),
                "Invalid " + label,
              );
              if (v.v.some((x) => x !== 0)) report.captured++;
            }
            if (p.ads === 1)
              report.worstAim = Math.max(
                report.worstAim,
                alignmentError(a, hcam),
              );
            if (b.fitError > report.worstFit) {
              report.worst = label;
              report.worstFit = b.fitError;
            }
            check(Number.isFinite(b.fitError), "Nonfinite wrist " + label);
            report.frames++;
            const tag =
              f === 12
                ? "run"
                : f === 36
                  ? "aim"
                  : f === Math.round(30 * (1.82 + total * 0.466))
                    ? "reload"
                    : null;
            if ((record && f % 2 === 0) || (show && shots && tag)) {
              render.setScissor(0, 0, 360, 270);
              render.setViewport(0, 0, 360, 270);
              render.render(scene, cam);
              render.setScissor(360, 0, 480, 270);
              render.setViewport(360, 0, 480, 270);
              render.render(stage, hcam);
              await window.saveMotion(
                render.domElement.toDataURL("image/jpeg", 0.93),
                tag ? i + "-" + tag : null,
                record && f % 2 === 0,
              );
            }
          }
          report.pairs++;
        }
      fx.dispose();
      livery.dispose();
      render?.dispose();
      check(
        report.changes === 18 && report.pairs === 18 && report.captured > 1400,
        "Missing coverage",
      );
      check(
        new Set(Object.values(report.poses).map((a) => a.join())).size === 6,
        "Duplicate sprint poses",
      );
      return report;
    },
    { reel: !!process.env.REEL, shots: !!process.env.SHOTS },
  );
  console.log(JSON.stringify(result));
  if (process.env.SHOTS) {
    const paths = [0, 1, 2, 3, 4, 5].flatMap((i) =>
      ["run", "aim", "reload"].map((k) => join(frames, i + "-" + k + ".jpg")),
    );
    execFileSync("montage", [
      ...paths,
      "-tile",
      "3x6",
      "-geometry",
      "660x212+2+2",
      "-background",
      "#121920",
      process.env.SHOTS,
    ]);
  }
  if (process.env.REEL)
    execFileSync("ffmpeg", [
      "-y",
      "-loglevel",
      "error",
      "-framerate",
      "15",
      "-i",
      join(frames, "%04d.jpg"),
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "19",
      "-movflags",
      "+faststart",
      process.env.REEL,
    ]);
  if (errors.length || result.worstFit > 0.005 || result.worstAim > 0.0001)
    throw Error("Handling validation failed: " + errors.join(" "));
} finally {
  rmSync(frames, { recursive: true, force: true });
  await browser.close();
}
