import { chromium } from "playwright";
import fs from "node:fs";
import { build } from "esbuild";
// Run directly with CHROME=/path/to/chromium node weight-test.js.
// This exercises the real GLB skins and animation mixers without a server.
const out = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
  import * as T from "three";
  import {loadAndNormalizeModel,equipped} from "./src/assets.js";
  import {attachmentPack} from "./src/fittings.js";
  import {kit} from "./src/sim.js";
  import {anatomy,restore,animateBody} from "./src/motion.js";
  import {restoreLegs,stride} from "./src/stride.js";
  import {locomotion,upperMotion} from "./src/layers.js";
  import {sampleGait,sampleIdle} from "./src/capture.js";
  import {carry} from "./src/grips.js";
  window.lib={T,manifest:ASSET_MANIFEST,loadAndNormalizeModel,equipped,attachmentPack,kit,anatomy,restore,animateBody,restoreLegs,stride,carry,locomotion,upperMotion,sampleGait,sampleIdle};
 `,
  },
  banner: { js: fs.readFileSync("src/manifest.js", "utf8") },
  bundle: true,
  write: false,
});
const b = await chromium.launch({
  executablePath: process.env.CHROME,
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
    "--disable-dev-shm-usage",
  ],
});
try {
  const p = await b.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.route("**/lab.html", (r) =>
    r.fulfill({ contentType: "text/html", body: "<body></body>" }),
  );
  await p.route("**/assets/*", (r) => {
    const file = new URL(r.request().url()).pathname.split("/").pop();
    return r.fulfill({ path: "docs/assets/" + file });
  });
  await p.goto("http://localhost/lab.html");
  await p.addScriptTag({ content: out.outputFiles[0].text });
  const report = await p.evaluate(async function () {
    const {
      T,
      manifest,
      loadAndNormalizeModel,
      equipped,
      attachmentPack,
      kit,
      anatomy,
      restore,
      animateBody,
      restoreLegs,
      stride,
      carry,
      locomotion,
      upperMotion,
      sampleGait,
      sampleIdle,
    } = window.lib;
    const names = [
      "soldier",
      "nikto",
      "velikan",
      "ar",
      "sak",
      "smg",
      "sniper",
      "lmg",
      "minimi",
    ];
    const all = await Promise.all(
      names.map((key, i) =>
        loadAndNormalizeModel(
          "./assets/" + key + ".glb",
          manifest[key].target,
          "auto",
          i < 3 ? "actor" : "weapon",
        ),
      ),
    );
    const parts = await attachmentPack(
      await (await fetch("./assets/attachments.glb")).arrayBuffer(),
    );
    const report = {
      frames: 0,
      combinations: 0,
      contacts: 0,
      maxSlip: 0,
      ankle: 0,
      wrist: 0,
      impact: 0,
      settled: 0,
      brake: 0,
      turn: 0,
      peaks: {},
      lift: 0,
    };
    const V = () => new T.Vector3();
    const map = { id: 4, boxes: [] };
    for (const [profile, speed] of [
      ["idle", 0],
      ["walk", 1.65],
      ["jog", 4.5],
      ["run", 7.45],
      ["crouch", 1.9],
    ]) {
      const peak = (report.peaks[profile] = {
        pelvis: 0,
        spine: 0,
        head: 0,
        lift: 0,
      });
      for (let f = 0; f < 120; f++) {
        const sample =
          profile === "idle"
            ? sampleIdle((4.1 * f) / 120)
            : sampleGait(f / 120, profile, speed);
        peak.pelvis = Math.max(
          peak.pelvis,
          Math.hypot(sample.x, sample.y, sample.z),
        );
        peak.spine = Math.max(
          peak.spine,
          Math.hypot(sample.spinePitch, sample.spineRoll, sample.spineYaw),
        );
        peak.head = Math.max(
          peak.head,
          Math.hypot(sample.headPitch, sample.headRoll, sample.headYaw),
        );
        peak.lift = Math.max(peak.lift, sample.leftLift, sample.rightLift);
      }
      if (
        !(
          peak.pelvis > 0.005 &&
          peak.spine > 0.008 &&
          peak.head > 0.005 &&
          (profile === "idle" || peak.lift > 0.075)
        )
      )
        throw Error("Missing motion " + profile);
    }
    for (let j = 0; j < 3; j++) {
      const { root, clips } = all[j];
      const mix = new T.AnimationMixer(root),
        rig = anatomy(root);
      for (let i = 0; i < 6; i++) {
        const k = {
          ...kit(),
          w: [0, 0, 1, 2, 3, 3][i],
          sak: +(i === 1),
          minimi: +(i === 5),
          operator: j,
        };
        k.mods[1] = i % 2 === 1;
        const gun = equipped(all[i + 3], k, false, parts);
        const actor = {
          body: root,
          g: root,
          rig,
          held: gun,
          asset: all[j],
          mixer: mix,
        };
        const p = {
          id: i,
          k,
          x: 0,
          y: 0,
          z: 0,
          h: 1.8,
          pose: 0,
          grounded: true,
          pitch: 0,
          yaw: 0,
          ads: 0,
          action: 0,
          sprint: 0,
        };

        const dt = 1 / [30, 60, 90][j];
        const steps = Math.round(4.9 / dt);
        const direction = ((i % 3) * Math.PI) / 4;
        let prevPos = [];
        let airY = 0;
        for (let frame = 0; frame < steps; frame++) {
          const t = frame * dt;
          const speed =
            t < 0.24
              ? 0
              : t < 0.66
                ? 1.65
                : t < 1.12
                  ? 4.5
                  : t < 1.7
                    ? 7.45
                    : t < 2.29
                      ? 0
                      : t < 2.81
                        ? -2.4
                        : t < 3.18
                          ? 1.9
                          : 0;
          const yaw = t < 1.85 ? 0 : t < 2.31 ? (t - 1.85) * 3.5 : 0.46 * 3.5;
          const airborne = t >= 3.31 && t < 4.11;
          p.yaw = yaw;
          p.pose = t >= 2.29 && t < 3.18 ? 1 : 0;
          p.sprint = +(speed > 5);
          p.ads = +(t > 0.38 && t < 0.89);
          p.grounded = !airborne;
          const u = Math.min(0.8, Math.max(0, t - 3.31));
          const y = 4.91 * u * (0.8 - u);
          p.vy = (y - airY) / dt;
          p.y = y;
          airY = y;
          const dx = Math.sin(direction + yaw) * speed * dt,
            dz = -Math.cos(direction + yaw) * speed * dt;
          p.motion = +(speed !== 0);
          p.seq = t * 10;
          restoreLegs(actor);
          restore(rig);
          const moving = locomotion(actor, p, t, dt, 0, dx, dz);
          mix.update(dt);
          animateBody(rig, p, null, t, dt, moving);
          upperMotion(actor, p);
          p.x += dx;
          p.z += dz;
          root.position.copy(p);
          root.rotation.y = -yaw;
          root.updateMatrixWorld(true);
          stride(actor, p, map, dt, dx, dz);
          carry(root, gun, p);
          if (gun.fitError > report.wrist)
            report.handWorst = {
              i,
              j,
              t,
              speed,
              p: speed,
              phase: actor.gait.phase,
              lean: rig.lean,
              being: actor.gait.transfer.toArray(),
              height: actor.gait.hips.position.y,
              pose: actor.gait.hips.quaternion.toArray(),
              seat: gun.seating,
            };
          report.wrist = Math.max(report.wrist, gun.fitError);
          report.frames++;
          if (!p.grounded) continue;
          const gait = actor.gait;
          report.brake = Math.max(report.brake, gait.transfer.length());
          report.turn = Math.max(report.turn, Math.abs(gait.yawVelocity));
          report.impact = Math.max(report.impact, gait.compression);
          if (frame === steps - 1)
            report.settled = Math.max(report.settled, gait.compression);
          for (let h = 0; h < 2; h++) {
            const leg = gait.legs[h],
              last = prevPos[h];
            const foot = leg.hand.getWorldPosition(V());
            const anchored = leg.planted && !!speed;
            const error = leg.error;
            report.lift = Math.max(report.lift, foot.y - p.y - 0.096);
            if (!Number.isFinite(error + gun.fitError + foot.y))
              throw Error("Invalid transform");
            if (error > report.ankle)
              report.footWorst = {
                i,
                j,
                t,
                speed,
                phase: leg.phase,
                hip: leg.upper.getWorldPosition(V()).toArray(),
                foot: leg.foot.toArray(),
                settle: gait.settle,
              };
            report.ankle = Math.max(report.ankle, error);
            if (anchored && last?.anchored && last.phase < leg.phase) {
              report.contacts++;
              report.maxSlip = Math.max(
                report.maxSlip,
                Math.hypot(foot.x - last.foot.x, foot.z - last.foot.z),
              );
            }
            prevPos[h] = { foot, anchored, phase: leg.phase };
          }
        }
        restoreLegs(actor);
        restore(rig);
        mix.stopAllAction();
        gun.removeFromParent();
        report.combinations++;
      }
    }
    if (report.ankle <= 0.001) delete report.footWorst;
    if (report.wrist <= 0.001) delete report.handWorst;
    return report;
  });
  console.log(JSON.stringify(report));
  if (errors.length) throw Error(errors.join("\n"));
  if (
    report.wrist > 0.001 ||
    report.ankle > 0.001 ||
    report.maxSlip > 0.001 ||
    report.combinations !== 18 ||
    report.contacts < 120 ||
    report.impact < 0.04 ||
    report.settled > 0.005 ||
    report.brake < 0.5 ||
    report.turn < 0.5
  )
    throw Error("Weight transfer checks failed");
} finally {
  await b.close();
}
